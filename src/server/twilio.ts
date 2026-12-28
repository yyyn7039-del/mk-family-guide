import { createHmac, timingSafeEqual } from 'node:crypto'
import { newDemo, type Demo } from './db'
import { respond, move } from './runtime'
import { asText } from './whatsapp'

type Env = {
  TWILIO_AUTH_TOKEN: string
  TWILIO_ACCOUNT_SID: string
  TWILIO_TO: string
  SESSION_KEY: string
  OPERATOR_KEY: string
  INBOX: { getByName(name: string): { fetch(req: Request): Promise<Response> } }
}
type Session = { last: number; demo: Demo }
type Context = {
  storage: {
    list(): Promise<Map<string, Session>>
    get(key: string): Promise<Session | undefined>
    put(key: string, value: Session): Promise<void>
    delete(keys: string[]): Promise<unknown>
    setAlarm(ms: number): Promise<void>
  }
  blockConcurrencyWhile<T>(work: () => Promise<T>): Promise<T>
}
const empty = (status: number) => new Response(null, { status })
const equal = (a: string, b: string) =>
  Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const day = 86400000
export function twiml(text = '') {
  const body = Array.from(text)
    .slice(0, 1550)
    .join('')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
  return new Response('<Response>' + (body ? '<Message>' + body + '</Message>' : '') + '</Response>', {
    headers: { 'content-type': 'text/xml; charset=utf-8', 'cache-control': 'no-store' },
  })
}
export default {
  async fetch(req: Request, e: Env) {
    const url = new URL(req.url)
    if (
      !e.TWILIO_ACCOUNT_SID ||
      !e.TWILIO_TO ||
      !e.TWILIO_AUTH_TOKEN ||
      !(e.SESSION_KEY?.length >= 32) ||
      !(e.OPERATOR_KEY?.length >= 32)
    )
      return empty(503)
    const inbox = e.INBOX.getByName('sandbox')
    if (url.pathname === '/operator') {
      if (!equal(req.headers.get('authorization') || '', 'Bearer ' + e.OPERATOR_KEY)) return empty(403)
      return inbox.fetch(req)
    }
    if (url.pathname !== '/twilio' || url.search) return empty(404)
    if (req.method !== 'POST') return empty(405)
    if (!req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded'))
      return empty(415)
    const sig = req.headers.get('x-twilio-signature')
    if (!sig) return empty(403)
    if (Number(req.headers.get('content-length')) > 65536) return empty(413)
    const raw = await req.text()
    if (raw.length > 65536) return empty(413)
    const p = new URLSearchParams(raw)
    const keys = [...p.keys()].sort()
    if (new Set(keys).size !== keys.length) return empty(400)
    // Twilio Sandbox default signature for form POST requests.
    const expected = createHmac('sha1', e.TWILIO_AUTH_TOKEN)
      .update(req.url + keys.map((k) => k + p.get(k)).join(''))
      .digest('base64')
    if (
      !equal(sig, expected) ||
      p.get('AccountSid') !== e.TWILIO_ACCOUNT_SID ||
      p.get('To') !== e.TWILIO_TO
    )
      return empty(403)
    const from = p.get('From') || '',
      sid = p.get('MessageSid') || ''
    if (!/^whatsapp:\+\d{7,15}$/.test(from) || !/^SM[a-f0-9]{32}$/i.test(sid)) return empty(400)
    const hash = (v: string) => createHmac('sha256', e.SESSION_KEY).update(v).digest('hex')
    return inbox.fetch(
      new Request(url.origin + '/reply', {
        method: 'POST',
        body: JSON.stringify({
          key: hash('session:' + from),
          nonce: hash('message:' + sid),
          body: p.get('Body')?.trim() || '',
        }),
      })
    )
  },
}
export class TwilioInbox {
  constructor(private ctx: Context) {}
  async alarm() {
    const storage = this.ctx.storage
    const all = await storage.list()
    const expired = [...all].filter(([, s]) => Date.now() - s.last >= day).map(([k]) => k)
    if (expired.length) await storage.delete(expired)
    if (all.size > expired.length) await storage.setAlarm(Date.now() + 3600000)
  }
  fetch(req: Request) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const store = this.ctx.storage,
        now = Date.now()
      if (new URL(req.url).pathname === '/operator') {
        const sessions = [...(await store.list())].filter(([, s]) => now - s.last < day)
        if (req.method === 'GET')
          return Response.json(
            {
              received: sessions.reduce((sum, [, s]) => sum + s.demo.messages, 0),
              orders: sessions.flatMap(([, s]) => s.demo.orders),
              tickets: sessions.flatMap(([, s]) => s.demo.tickets),
            },
            { headers: { 'cache-control': 'no-store' } }
          )
        if (req.method !== 'POST') return empty(405)
        const data = await req.formData()
        for (const [key, s] of sessions)
          if (move(s.demo, String(data.get('id')), String(data.get('status')))) {
            await store.put(key, s)
            return empty(200)
          }
        return empty(409)
      }
      const { key, nonce, body } = (await req.json()) as { key: string; nonce: string; body: string }
      const prev = await store.get(key)
      const demo = prev && now - prev.last < day ? prev.demo : newDemo(now)
      if (demo.processed.some((x) => x.nonce === nonce)) return twiml()
      const index = body.match(/^\/([1-9])$/)
      const text = index ? demo.last?.choices[Number(index[1]) - 1] : body
      let reply = 'Напишите текст до 500 символов. / 500 таңбаға дейін мәтін жазыңыз.'
      if (text && text.length <= 500) {
        respond(demo, { text }, now, nonce)
        demo.revision++
        if (demo.last!.receipt) demo.last!.receipt.channel = 'whatsapp'
        reply = asText(demo.last!)
        if (demo.messages === 1)
          reply =
            (demo.state.lang === 'kk'
              ? 'Демо. Жеке деректерді жазбаңыз.'
              : 'Демо. Не вводите личные данные.') +
            '\n' +
            reply
      } else demo.processed = [{ nonce, revision: demo.revision }, ...demo.processed].slice(0, 80)
      await store.setAlarm(now + 3600000)
      await store.put(key, { demo, last: now })
      return twiml(reply)
    })
  }
}
