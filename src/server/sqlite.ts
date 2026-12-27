import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import type { Database, Statement } from './db'
export function connect(filename = ':memory:'): Database & { close(): void } {
  const sql = new DatabaseSync(filename)
  sql.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=2000;')
  sql.exec(readFileSync(new URL('../../migrations/0001_inbox.sql', import.meta.url), 'utf8'))
  return {
    close() {
      sql.close()
    },
    prepare(source: string) {
      const query = sql.prepare(source)
      function bind(...values: (string | number)[]): Statement {
        return {
          bind,
          async first<T>() {
            return (query.get(...values) ?? null) as T | null
          },
          async all<T>() {
            return { results: query.all(...values) as T[] }
          },
          async run() {
            return { meta: { changes: Number(query.run(...values).changes) } }
          },
        }
      }
      return bind()
    },
  }
}
