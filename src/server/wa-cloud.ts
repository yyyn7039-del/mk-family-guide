import { createHmac, timingSafeEqual } from 'node:crypto'
import { signed, WhatsApp } from './whatsapp'
import { move } from './runtime'
type Snapshot = ReturnType<WhatsApp['snapshot']>
interface Context {
  storage: {
    get<T = Snapshot>(key: string): Promise<T | undefined>
    put<T>(key: string, data: T): Promise<void>
    delete(key: string): Promise<boolean>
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
  PUBLIC_PHONE_ID?: string
  PUBLIC_META_TOKEN?: string
}
const result = (status: number) => new Response(null, { status })
type Storage = Context['storage']
export async function reserve(store: Storage, now: number) {
  const month = new Date(now + 5 * 3600000).toISOString().slice(0, 7)
  const prior = await store.get<{ month: string; count: number }>('quota')
  const count = prior?.month === month ? prior.count : 0
  if (count >= 900) return false
  await store.put('quota', { month, count: count + 1 })
  return true
}
function service(e: Env, publicStore?: Storage) {
  const bot = new WhatsApp(
    publicStore ? e.PUBLIC_PHONE_ID! : e.PHONE_ID,
    e.VERIFY_TOKEN,
    async (...args) => {
      if (publicStore && !(await reserve(publicStore, Date.now())))
        return Response.json({ error: { code: -900 } }, { status: 403 })
      return fetch(...args)
    },
    Buffer.from(e.SESSION_KEY + (publicStore ? ':public' : '')),
    publicStore ? undefined : e.FORMAT_HASH
  )
  bot.credentials = { secret: e.APP_SECRET, token: publicStore ? e.PUBLIC_META_TOKEN! : e.META_TOKEN }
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
    const dedicated = url.pathname === '/webhook/public'
    if (dedicated || url.pathname === '/webhook') {
      if (
        dedicated &&
        (!e.PUBLIC_PHONE_ID ||
          !e.PUBLIC_META_TOKEN ||
          e.PUBLIC_PHONE_ID === e.PHONE_ID ||
          !(e.OPERATOR_KEY?.length >= 32))
      )
        return result(503)
      if (req.method === 'GET') {
        const config = dedicated
          ? {
              ...e,
              VERIFY_TOKEN: createHmac('sha256', e.OPERATOR_KEY)
                .update('public-webhook-v1')
                .digest('hex'),
            }
          : e
        const challenge = service(config).verify(url.searchParams)
        return challenge ? new Response(challenge) : result(403)
      }
      if (req.method !== 'POST') return result(405)
      const sig = req.headers.get('x-hub-signature-256') || ''
      if (!/^sha256=[0-9a-f]{64}$/.test(sig)) return result(403)
      if (Number(req.headers.get('content-length')) > 524288) return result(413)
      const raw = Buffer.from(await req.arrayBuffer())
      if (raw.length > 524288) return result(413)
      if (!signed(raw, sig, e.APP_SECRET)) return result(403)
      // The public inbox filters signed events by its own phone ID, including mixed batches.
      if (dedicated)
        return e.BOT.getByName('public').fetch(
          new Request(url.origin + '/public/webhook', {
            method: 'POST',
            headers: { 'x-hub-signature-256': sig },
            body: raw,
          })
        )
      req = new Request(url.origin + '/webhook', {
        method: 'POST',
        headers: { 'x-hub-signature-256': sig },
        body: raw,
      })
      if (e.PUBLIC_PHONE_ID && e.PUBLIC_META_TOKEN && e.PUBLIC_PHONE_ID !== e.PHONE_ID) {
        const ids = new Set<string>()
        try {
          for (const row of JSON.parse(raw.toString()).entry ?? [])
            for (const c of row.changes ?? []) ids.add(c.value?.metadata?.phone_number_id)
        } catch {
          return result(400)
        }
        if (ids.has(e.PUBLIC_PHONE_ID)) {
          const pub = e.BOT.getByName('public').fetch(
            new Request(url.origin + '/public/webhook', {
              method: 'POST',
              headers: req.headers,
              body: raw,
            })
          )
          if (!ids.has(e.PHONE_ID)) return pub
          const responses = await Promise.all([pub, e.BOT.getByName('test').fetch(req)])
          return result(responses.every((x) => x.ok) ? 200 : 503)
        }
      }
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
      if (url.searchParams.get('line') === 'public' && e.PUBLIC_META_TOKEN && e.PUBLIC_PHONE_ID)
        return e.BOT.getByName('public').fetch(new Request(url.origin + '/public/operator', req))
    } else return result(404)
    return e.BOT.getByName('test').fetch(req)
  },
}
// Each phone has its own serialized inbox and independent storage.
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
    if (!bot.sessions.size) {
      await store.delete('state')
      return
    }
    await store.setAlarm(Date.now() + 3600000)
    await store.put('state', bot.snapshot())
  }
  fetch(req: Request) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const store = this.ctx.storage
      const path = new URL(req.url).pathname
      const bot = service(this.env, path.startsWith('/public/') ? store : undefined)
      const data = await store.get('state')
      if (data) bot.restore(data)
      bot.purge(Date.now())
      let status = 200
      if (path.endsWith('/operator')) {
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
