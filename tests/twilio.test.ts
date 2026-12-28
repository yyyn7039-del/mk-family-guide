import { test, expect, vi } from 'vitest'
import { createHmac } from 'node:crypto'
import worker, { TwilioInbox, twiml } from '../src/server/twilio'
test('Twilio sandbox validates signatures, separates sessions and ignores retries', async () => {
  vi.useFakeTimers()
  try {
    vi.setSystemTime(new Date('2026-12-27T13:00:00+05:00'))
    const db = new Map()
    const inbox = new TwilioInbox({
      blockConcurrencyWhile: async (work) => work(),
      storage: {
        list: async () => db,
        get: async (k) => db.get(k),
        put: async (k, v) => {
          db.set(k, v)
        },
        delete: async (keys) => keys.forEach((k) => db.delete(k)),
        setAlarm: async () => {},
      },
    })
    const env = {
      TWILIO_AUTH_TOKEN: 'dummy',
      TWILIO_ACCOUNT_SID: 'ACfixture',
      TWILIO_TO: 'whatsapp:+15550000000',
      SESSION_KEY: 's'.repeat(32),
      OPERATOR_KEY: 'o'.repeat(32),
      INBOX: { getByName: () => inbox },
    }
    const url = 'https://example.org/twilio'
    const send = (body: string, n: number, user = 1, tamper = false) => {
      const from = 'whatsapp:+7000000000' + user,
        sid = 'SM' + String(n).padStart(32, '0')
      const sig = createHmac('sha1', 'dummy')
        .update(
          url +
            'AccountSidACfixtureBody' +
            body +
            'From' +
            from +
            'MessageSid' +
            sid +
            'To' +
            env.TWILIO_TO
        )
        .digest('base64')
      return worker.fetch(
        new Request(url, {
          method: 'POST',
          headers: { 'X-Twilio-Signature': sig },
          body: new URLSearchParams({
            To: env.TWILIO_TO,
            From: from,
            Body: tamper ? 'other' : body,
            MessageSid: sid,
            AccountSid: 'ACfixture',
          }),
        }),
        env
      )
    }
    const input = 'Хочу донер на двоих до 8000'
    expect((await send(input, 1, 1, true)).status).toBe(403)
    expect(db.size).toBe(0)
    expect(await (await send(input, 1)).text()).toMatch(/донер/i)
    expect(await (await send(input, 1)).text()).toBe('<Response></Response>')
    expect(await (await send('А без острого?', 2)).text()).toContain('<Message>')
    await send('маган еки адамга тамак керек', 3, 2)
    expect(db.size).toBe(2)
    expect(JSON.stringify([...db])).not.toMatch(/7000000000|SM000000|ACfixture/)
    expect((await worker.fetch(new Request('https://example.org/operator'), env)).status).toBe(403)
    const stats = await worker.fetch(
      new Request('https://example.org/operator', {
        headers: { authorization: 'Bearer ' + env.OPERATOR_KEY },
      }),
      env
    )
    expect(await stats.json()).toMatchObject({ received: 3 })
    vi.advanceTimersByTime(86400001)
    await inbox.alarm()
    expect(db.size).toBe(0)
  } finally {
    vi.useRealTimers()
  }
})
test('TwiML escapes markup', async () => {
  expect(await twiml('A&B <x>').text()).toContain('A&amp;B &lt;x&gt;')
})
