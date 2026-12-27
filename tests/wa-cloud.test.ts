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
