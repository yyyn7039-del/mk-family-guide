import { initial, type State, type Order, type Ticket, type Message } from '../core/types'
export interface Statement {
  bind(...args: (string | number)[]): Statement
  first<T>(): Promise<T | null>
  run(): Promise<{ meta: { changes: number } }>
  all<T>(): Promise<{ results: T[] }>
}
export interface Database {
  prepare(sql: string): Statement
}
export type Activity = { topic: string; count: number; missing: number }
export interface Demo {
  revision: number
  state: State
  orders: Order[]
  tickets: Ticket[]
  topics: Activity[]
  messages: number
  processed: { nonce: string; revision: number }[]
  last?: Message
  activeSince: number
}
export function newDemo(ms: number): Demo {
  return {
    revision: 0,
    state: initial(),
    orders: [],
    tickets: [],
    topics: [],
    messages: 0,
    processed: [],
    activeSince: ms,
  }
}
export const ttl = 7 * 24 * 60 * 60 * 1000
export async function read(db: Database, sid: string, ms: number) {
  const row = await db
    .prepare('SELECT revision,payload,updated_ms FROM demos WHERE sid=?')
    .bind(sid)
    .first<{ revision: number; payload: string; updated_ms: number }>()
  if (!row) return newDemo(ms)
  if (row.updated_ms + ttl < ms) return { ...newDemo(ms), revision: row.revision }
  return JSON.parse(row.payload) as Demo
}
export async function save(db: Database, sid: string, d: Demo, ms: number) {
  const revision = d.revision
  d.revision++
  const data = JSON.stringify(d)
  const result =
    revision === 0
      ? await db
          .prepare('INSERT OR IGNORE INTO demos(sid, revision, updated_ms, payload) VALUES(?,?,?,?)')
          .bind(sid, 1, ms, data)
          .run()
      : await db
          .prepare('UPDATE demos SET revision=?,updated_ms=?,payload=? WHERE sid=? AND revision=?')
          .bind(d.revision, ms, data, sid, revision)
          .run()
  return result.meta.changes === 1
}
export async function rate(db: Database, name: string, max: number, period: number, ms: number) {
  const key = name + ':' + Math.floor(ms / period)
  const value = await db
    .prepare(
      'INSERT INTO limits(bucket,counter,expires_ms) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET counter=counter+1 WHERE counter < ? RETURNING counter'
    )
    .bind(key, ms + period * 2, max)
    .first<{ counter: number }>()
  return !!value && value.counter <= max
}
export async function clean(db: Database, ms: number) {
  await db
    .prepare('DELETE FROM demos WHERE updated_ms < ?')
    .bind(ms - ttl)
    .run()
  await db.prepare('DELETE FROM limits WHERE expires_ms < ?').bind(ms).run()
}
export function report(d: Demo) {
  return {
    orders: d.orders,
    tickets: d.tickets,
    topics: d.topics,
    messages: d.messages,
    revision: d.revision,
  }
}
