import { timingSafeEqual } from 'node:crypto'
import { signed, WhatsApp } from './whatsapp'
import { move } from './runtime'
type Snapshot = ReturnType<WhatsApp['snapshot']>
interface Context {
  storage: {
    get(key: string): Promise<Snapshot | undefined>
    put(key: string, data: Snapshot): Promise<void>
    setAlarm(time: number): Promise<void>
    deleteAll(): Promise<void>
  }
  blockConcurrencyWhile<T>(task: () => Promise<T>): Promise<T>
}
interface Env {
  BOT: { getByName(name: string): { fetch(request: Request): Promise<Response> } }
  PHONE_ID: string
  META_TOKEN: string
  APP_SECRET: string
  SESSION_KEY: string
  VERIFY_TOKEN: string
  OPERATOR_KEY: string
  FORMAT_HASH?: string
}
const result = (status: number) => new Response(null, { status })
function service(e: Env) {
  const bot = new WhatsApp(
    e.PHONE_ID,
    e.VERIFY_TOKEN,
    (...args) => fetch(...args),
    Buffer.from(e.SESSION_KEY),
    e.FORMAT_HASH
  )
  bot.credentials = { secret: e.APP_SECRET, token: e.META_TOKEN }
  return bot
}
export default {
  async fetch(req: Request, e: Env) {
    const url = new URL(req.url)
    if (
      !e.META_TOKEN ||
      !e.APP_SECRET ||
      !e.PHONE_ID ||
      !e.VERIFY_TOKEN ||
      !(e.SESSION_KEY?.length >= 32)
    )
      return result(503)
    if (url.pathname === '/webhook') {
      if (req.method === 'GET') {
        const challenge = service(e).verify(url.searchParams)
        return challenge ? new Response(challenge) : result(403)
      }
      if (req.method !== 'POST') return result(405)
      const sig = req.headers.get('x-hub-signature-256') || ''
      if (!/^sha256=[0-9a-f]{64}$/.test(sig)) return result(403)
      if (Number(req.headers.get('content-length')) > 524288) return result(413)
      const raw = Buffer.from(await req.arrayBuffer())
      if (raw.length > 524288) return result(413)
      if (!signed(raw, sig, e.APP_SECRET)) return result(403)
      req = new Request(url.origin + '/webhook', {
        method: 'POST',
        headers: { 'x-hub-signature-256': sig },
        body: raw,
      })
    } else if (url.pathname === '/operator') {
      const actual = Buffer.from(req.headers.get('authorization') || '')
      const expected = Buffer.from('Bearer ' + e.OPERATOR_KEY)
      if (
        !(e.OPERATOR_KEY?.length >= 32) ||
        actual.length !== expected.length ||
        !timingSafeEqual(actual, expected)
      )
        return result(403)
      if (!['GET', 'POST'].includes(req.method)) return result(405)
    } else return result(404)
    return e.BOT.getByName('test').fetch(req)
  },
}
// One serialized inbox for the small set of approved Meta test recipients.
export class WaBot {
  constructor(
    private ctx: Context,
    private env: Env
  ) {}
  async alarm() {
    const store = this.ctx.storage
    const bot = service(this.env)
    const data = await store.get('state')
    if (!data) return
    bot.restore(data)
    bot.purge(Date.now())
    if (!bot.sessions.size) return store.deleteAll()
    await store.setAlarm(Date.now() + 3600000)
    await store.put('state', bot.snapshot())
  }
  fetch(req: Request) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const store = this.ctx.storage
      const bot = service(this.env)
      const data = await store.get('state')
      if (data) bot.restore(data)
      bot.purge(Date.now())
      let status = 200
      if (new URL(req.url).pathname === '/operator') {
        const demos = [...bot.sessions.values()].map((x) => x.demo)
        if (req.method === 'GET')
          return Response.json(
            {
              counts: bot.counts,
              lastError: bot.lastError,
              orders: demos.flatMap((d) => d.orders),
              tickets: demos.flatMap((d) => d.tickets),
            },
            { headers: { 'cache-control': 'no-store' } }
          )
        const p = await req.formData()
        if (!demos.some((d) => move(d, String(p.get('id')), String(p.get('status'))))) return result(409)
      } else {
        status = await bot.receive(
          Buffer.from(await req.arrayBuffer()),
          req.headers.get('x-hub-signature-256') || ''
        )
      }
      await store.setAlarm(Date.now() + 3600000)
      await store.put('state', bot.snapshot())
      return result(status)
    })
  }
}
