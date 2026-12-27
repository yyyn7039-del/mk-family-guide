import { test, expect } from 'vitest'
import { createHmac } from 'node:crypto'
import { WhatsApp } from '../src/server/whatsapp'
test('cloud restart keeps basket, test format and replay protection without raw recipient or credentials', async () => {
  const sent: string[] = []
  function boot() {
    const bot = new WhatsApp(
      'fixture',
      'verify',
      async (_, init) => {
        sent.push(JSON.parse(String(init?.body)).to)
        return Response.json({ messages: [{ id: 'ok' }] })
      },
      Buffer.alloc(32, 1),
      createHmac('sha256', Buffer.alloc(32, 1)).update('format:70000000000').digest('hex')
    )
    bot.credentials = { secret: 'dummy-secret', token: 'dummy-token' }
    return bot
  }
  const ms = Date.parse('2026-12-27T13:00:00+05:00')
  const body = Buffer.from(
    JSON.stringify({
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              field: 'messages',
              value: {
                metadata: { phone_number_id: 'fixture' },
                messages: [
                  {
                    id: 'dummy-message',
                    from: '70000000000',
                    timestamp: String(ms / 1000),
                    type: 'text',
                    text: { body: 'Хочу донер на двоих до 8000' },
                  },
                ],
              },
            },
          ],
        },
      ],
    })
  )
  const sig = 'sha256=' + createHmac('sha256', 'dummy-secret').update(body).digest('hex')
  const bot = boot()
  expect(await bot.receive(body, sig, ms)).toBe(200)
  const state = bot.snapshot()
  expect(state.sessions[0][1].demo.state.basket.length).toBeGreaterThan(0)
  expect(JSON.stringify(state)).not.toMatch(/70000000000|780000000000|dummy-/)
  const next = boot()
  next.restore(structuredClone(state))
  expect(await next.receive(body, sig, ms + 1000)).toBe(200)
  expect(next.snapshot().sessions).toEqual(state.sessions)
  expect(sent).toEqual(['780000000000'])
  next.purge(ms + 86400001)
  expect(next.sessions.size).toBe(0)
})

import worker, { reserve } from '../src/server/wa-cloud'
test('public line spends at most 900 attempts per Aqtobe month', async () => {
  const data = new Map()
  const store = {
    get: async (k: string) => data.get(k),
    put: async (k: string, v: unknown) => {
      data.set(k, v)
    },
    delete: async (k: string) => data.delete(k),
    deleteAll: async () => {},
    setAlarm: async () => {},
  }
  const now = Date.parse('2026-12-31T23:59:59+05:00')
  for (let i = 0; i < 900; i++) expect(await reserve(store, now)).toBe(true)
  expect(await reserve(store, now)).toBe(false)
  expect(await reserve(store, now + 1000)).toBe(true)
})
test('signed webhook isolates both numbers and rejects forged public paths', async () => {
  const seen: string[] = []
  const env = {
    PHONE_ID: 'test-id',
    PUBLIC_PHONE_ID: 'pub-id',
    META_TOKEN: 'test',
    PUBLIC_META_TOKEN: 'pub',
    VERIFY_TOKEN: 'v',
    APP_SECRET: 'sig',
    SESSION_KEY: 's'.repeat(32),
    OPERATOR_KEY: 'o'.repeat(32),
    BOT: {
      getByName: (name: string) => ({
        fetch: async (req: Request) => {
          seen.push(name + new URL(req.url).pathname)
          return new Response()
        },
      }),
    },
  }
  async function send(ids: string[], key = 'sig', path = '/webhook') {
    const body = JSON.stringify({
      entry: [
        {
          changes: ids.map((phone_number_id) => ({
            field: 'messages',
            value: { metadata: { phone_number_id } },
          })),
        },
      ],
    })
    return (
      await worker.fetch(
        new Request('https://example.org' + path, {
          method: 'POST',
          body,
          headers: {
            'x-hub-signature-256': 'sha256=' + createHmac('sha256', key).update(body).digest('hex'),
          },
        }),
        env
      )
    ).status
  }
  expect(await send(['pub-id'], 'bad')).toBe(403)
  const dedicated = '/webhook/public'
  expect(await send(['pub-id'], 'bad', dedicated)).toBe(403)
  const challenge = async (token: string) =>
    worker.fetch(
      new Request(
        'https://example.org/webhook/public?hub.mode=subscribe&hub.challenge=123&hub.verify_token=' +
          token
      ),
      env
    )
  expect((await challenge(env.VERIFY_TOKEN)).status).toBe(403)
  expect(
    await (
      await challenge(createHmac('sha256', env.OPERATOR_KEY).update('public-webhook-v1').digest('hex'))
    ).text()
  ).toBe('123')
  expect(await send(['pub-id'], 'sig', dedicated)).toBe(200)
  expect(seen.pop()).toBe('public/public/webhook')
  expect(await send(['pub-id'], 'sig', '/public/webhook')).toBe(404)
  expect(await send(['test-id'])).toBe(200)
  expect(await send(['pub-id'])).toBe(200)
  expect(await send(['test-id', 'pub-id'])).toBe(200)
  expect(seen).toEqual([
    'test/webhook',
    'public/public/webhook',
    'public/public/webhook',
    'test/webhook',
  ])
})
