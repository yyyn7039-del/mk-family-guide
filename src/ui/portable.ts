import { newDemo, ttl, type Demo } from '../server/db'
import { view, move, respond, resetChat } from '../server/runtime'
import { listFood } from '../server/list'
import { menu, venues, updated } from '../core/catalog'
import type { Input } from '../core/dialogue'
import { ApiError } from './client'
import { memory } from './memory'

// This transport runs only in the static edition. Never store raw messages.
const key = 'hahyryhstan-mk-demo-v1'
function read(ms: number): Demo {
  try {
    const x = JSON.parse(memory.getItem(key) || 'null') as { data: Demo; at: number } | null
    if (x && x.at + ttl > ms && x.data?.state && Array.isArray(x.data.processed)) {
      view(x.data)
      return x.data
    }
  } catch {
    /* stale browser data from a different version */
  }
  memory.removeItem(key)
  return newDemo(ms)
}
type Change = Input & { revision?: number; id?: string; status?: string; nonce?: string }
export function localRequest(path: string, body: Change = {}) {
  const [op, search] = path.split('?')
  const now = Date.now()
  if (op === 'health')
    return {
      ok: true,
      ai: false,
      voice: false,
      restaurants: venues.length,
      items: menu.length,
      date: updated,
      serverTime: now,
    }
  if (op === 'menu') return listFood(new URLSearchParams(search), now)
  const demo = read(now)
  if (op === 'state') return view(demo)
  if (op === 'chat' && demo.processed.some((e) => e.nonce === body.nonce)) return view(demo)
  if (body.revision !== demo.revision) throw new ApiError(409, view(demo))
  if (op === 'chat' && body.nonce) respond(demo, body, now, body.nonce)
  else if (op === 'status') {
    if (!body.id || !body.status || !move(demo, body.id, body.status)) throw new ApiError(422)
  } else if (op === 'reset') resetChat(demo)
  else if (op === 'erase') {
    memory.removeItem(key)
    return view(newDemo(now))
  } else throw new ApiError(400)
  demo.revision++
  memory.setItem(key, JSON.stringify({ data: demo, at: now }))
  return view(demo)
}
