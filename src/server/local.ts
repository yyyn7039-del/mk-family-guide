import { createServer } from 'node:http'
import { mkdirSync, existsSync, readFileSync, statSync } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
import { api } from './app'
import { connect } from './sqlite'
import { clean } from './db'
const port = Number(process.env.PORT || 4173)
const files = resolve('dist')
if (!existsSync(resolve(files, 'index.html'))) throw new Error('Build UI first: pnpm build')
mkdirSync('.local', { recursive: true })
const DB = connect(process.env.MK_TEST_DB === 'memory' ? ':memory:' : '.local/demo.sqlite')
await clean(DB, Date.now())
const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
}
const server = createServer(async (req, res) => {
  try {
    const host = req.headers.host || ''
    if (!['127.0.0.1:' + port, 'localhost:' + port].includes(host)) {
      res.writeHead(403)
      res.end()
      return
    }
    const url = new URL(req.url || '/', 'http://' + host)
    if (url.host !== host) {
      res.writeHead(403)
      res.end()
      return
    }
    if (url.pathname.startsWith('/api/')) {
      const chunks: Buffer[] = []
      let sum = 0
      for await (const part of req) {
        sum += part.length
        if (sum > 1024 * 1024) {
          res.writeHead(413)
          res.end()
          return
        }
        chunks.push(part)
      }
      const headers = new Headers()
      for (const [k, v] of Object.entries(req.headers))
        if (v) headers.set(k, Array.isArray(v) ? v.join(',') : v)
      const request = new Request(url, {
        method: req.method,
        headers,
        body: chunks.length ? new Uint8Array(Buffer.concat(chunks)) : undefined,
      })
      const response = await api.fetch(request, { DB })
      res.writeHead(response.status, Object.fromEntries(response.headers))
      res.end(Buffer.from(await response.arrayBuffer()))
      return
    }
    let f = resolve(files, '.' + decodeURIComponent(url.pathname))
    if (f !== files && !f.startsWith(files + sep)) {
      res.writeHead(404)
      res.end()
      return
    }
    if (!extname(f)) f = resolve(files, 'index.html')
    const type = mime[extname(f)]
    if (!type || !existsSync(f) || !statSync(f).isFile()) {
      res.writeHead(404)
      res.end()
      return
    }
    res.writeHead(200, {
      'Content-Type': type,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    })
    res.end(readFileSync(f))
  } catch {
    res.writeHead(500)
    res.end('Internal error')
  }
})
server.listen(port, '127.0.0.1', () => console.log('MK Family · http://127.0.0.1:' + port))
