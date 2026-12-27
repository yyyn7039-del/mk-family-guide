import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { type Database, read, save, clean, rate } from './db'
import { type Inference, needsModel, infer, transcribe } from './ai'
import { menu, venues, updated } from '../core/catalog'
import { listFood } from './list'
import { view, respond, move, resetChat } from './runtime'
import type { Input } from '../core/dialogue'
import type { Lang } from '../core/types'
import type { Action } from '../core/cart'
export type Env = {
  DB: Database
  AI?: Inference
  ENABLE_AI?: string
  ENABLE_VOICE?: string
  ASSETS?: { fetch: (request: Request) => Promise<Response> }
}
const api = new Hono<{ Bindings: Env; Variables: { sid: string; ms: number } }>()
const ids = new Set(menu.map((f) => f.id))
function validate(body: Record<string, unknown>): Input | undefined {
  const str = typeof body.text === 'string' ? body.text.trim() : ''
  if (str && str.length <= 500 && !body.action)
    return {
      text: str,
      lang: ['ru', 'kk'].includes(String(body.lang)) ? (body.lang as Lang) : undefined,
    }
  if (!str && typeof body.action === 'object' && body.action) {
    const { type, id, qty = 1 } = body.action as Action
    if (
      typeof type === 'string' &&
      ['add', 'less', 'remove', 'more', 'select'].includes(type) &&
      ids.has(id) &&
      Number.isInteger(qty) &&
      qty > 0 &&
      qty <= 100
    )
      return {
        action: { type, id, qty },
        lang: body.lang === 'kk' ? 'kk' : body.lang === 'ru' ? 'ru' : undefined,
      }
  }
}
api.onError((_err, c) => c.json({ error: 'server' }, 500))
api.use('/api/*', async (c, next) => {
  c.header('Cache-Control', 'private, no-store')
  c.header('X-Content-Type-Options', 'nosniff')
  const ms = Date.now()
  c.set('ms', ms)
  const origin = c.req.header('Origin')
  if (origin && origin !== new URL(c.req.url).origin) return c.json({ error: 'origin' }, 403)
  if (c.req.path === '/api/health' || c.req.path === '/api/menu') return next()
  const sid = c.req.header('x-demo') || ''
  if (!/^[a-f0-9]{32}$/.test(sid)) return c.json({ error: 'session' }, 401)
  c.set('sid', sid)
  if (c.req.method === 'POST' && !(await rate(c.env.DB, 'minute:' + sid, 50, 60000, ms)))
    return c.json({ error: 'rate' }, 429)
  await next()
})
api.use('/api/chat', bodyLimit({ maxSize: 5000 }))
api.use('/api/status', bodyLimit({ maxSize: 1500 }))
api.use('/api/voice', bodyLimit({ maxSize: 1024 * 1024 }))
api.get('/api/health', async (c) => {
  const check = await c.env.DB.prepare('SELECT COUNT(*) AS ok FROM demos WHERE sid=?')
    .bind('health')
    .first()
  return c.json({
    ok: !!check,
    ai: !!c.env.AI && c.env.ENABLE_AI === 'true',
    voice: !!c.env.AI && c.env.ENABLE_VOICE === 'true',
    restaurants: venues.length,
    items: menu.length,
    date: updated,
    serverTime: c.get('ms'),
  })
})
api.get('/api/menu', (c) => c.json(listFood(new URL(c.req.url).searchParams, c.get('ms'))))
api.get('/api/state', async (c) => c.json(view(await read(c.env.DB, c.get('sid'), c.get('ms')))))
api.post('/api/voice', async (c) => {
  const { DB, AI, ENABLE_VOICE } = c.env
  if (!AI || ENABLE_VOICE !== 'true') return c.json({ error: 'disabled' }, 503)
  if (!/^audio\/(?:ogg|wav|webm|mp4|mpeg)(?:;|$)/i.test(c.req.header('content-type') || ''))
    return c.json({ error: 'audio' }, 415)
  const data = new Uint8Array(await c.req.arrayBuffer())
  if (data.length < 200 || data.length > 1024 * 1024) return c.json({ error: 'size' }, 413)
  if (!(await rate(DB, 'voice', 30, 86400000, c.get('ms')))) return c.json({ error: 'quota' }, 429)
  try {
    return c.json({ text: await transcribe(AI, data) })
  } catch {
    return c.json({ error: 'no_audio' }, 422)
  }
})
api.post('/api/:op', async (c) => {
  const op = c.req.param('op')
  if (!['chat', 'status', 'reset', 'erase'].includes(op)) return c.json({ error: 'not_found' }, 404)
  if (!c.req.header('Content-Type')?.startsWith('application/json'))
    return c.json({ error: 'type' }, 415)
  let body: Record<string, unknown>
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'invalid' }, 400)
  }
  if (!body || typeof body !== 'object') return c.json({ error: 'invalid' }, 400)
  const ms = c.get('ms'),
    sid = c.get('sid'),
    db = c.env.DB
  const d = await read(db, sid, ms)
  if (op === 'chat' && typeof body.nonce === 'string' && d.processed.some((k) => k.nonce === body.nonce))
    return c.json({ ...view(d), duplicate: true })
  if (body.revision !== d.revision) return c.json({ error: 'stale', current: view(d) }, 409)
  if (op === 'chat') {
    const data = validate(body)
    if (!data || typeof body.nonce !== 'string' || !/^[a-f0-9-]{16,40}$/.test(body.nonce))
      return c.json({ error: 'invalid' }, 400)
    if (c.env.AI && c.env.ENABLE_AI === 'true' && data.text && needsModel(data.text, d.state))
      data.hints = await infer(c.env.AI, db, data.text, ms)
    respond(d, data, ms, body.nonce)
  } else if (op === 'status') {
    if (typeof body.id !== 'string' || typeof body.status !== 'string' || !move(d, body.id, body.status))
      return c.json({ error: 'transition' }, 422)
  } else if (op === 'reset') resetChat(d)
  else {
    const result = await db
      .prepare('DELETE FROM demos WHERE sid=? AND revision=?')
      .bind(sid, d.revision)
      .run()
    if (!result.meta.changes && d.revision)
      return c.json({ error: 'stale', current: view(await read(db, sid, ms)) }, 409)
    return c.json({ ok: true })
  }
  if (!(await save(db, sid, d, ms)))
    return c.json({ error: 'stale', current: view(await read(db, sid, ms)) }, 409)
  return c.json(view(d))
})
api.notFound((c) => c.json({ error: 'not_found' }, 404))
export { api }
export default {
  async fetch(request: Request, env: Env) {
    if (new URL(request.url).pathname.startsWith('/api/')) return api.fetch(request, env)
    return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404 })
  },
  async scheduled(_event: unknown, env: Env) {
    await clean(env.DB, Date.now())
  },
}
