import { createServer, type IncomingMessage } from 'node:http'
import { randomBytes } from 'node:crypto'
import { WhatsApp } from './whatsapp'
import { nextStatuses } from './status'
import { move } from './runtime'
import { money } from '../core/catalog'
import { stamp, knownStatus } from '../core/status-labels'

const phoneId = process.env.WA_TEST_PHONE_ID
if (!phoneId || !/^\d{10,22}$/.test(phoneId))
  throw Error('Set WA_TEST_PHONE_ID to the Meta test sender ID')
const verify = randomBytes(24).toString('hex')
const csrf = randomBytes(24).toString('hex')
const wa = new WhatsApp(phoneId, verify)
const local = '127.0.0.1'
const admin = local + ':4188'
setInterval(() => wa.purge(Date.now()), 60000).unref()
async function bytes(req: IncomingMessage, max: number) {
  const chunks: Buffer[] = []
  let n = 0
  for await (const part of req) {
    n += part.length
    if (n > max) throw Error('Too large')
    chunks.push(part)
  }
  return Buffer.concat(chunks)
}
// Port 4187 is the ONLY port to expose via cloudflared. No static files or admin routes.
createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'text/plain')
  try {
    const url = new URL(req.url || '/', 'http://localhost')
    if (url.pathname !== '/webhook') {
      res.writeHead(404).end()
      return
    }
    if (req.method === 'GET') {
      const challenge = wa.verify(url.searchParams)
      res.writeHead(challenge ? 200 : 403).end(challenge)
      return
    }
    if (req.method !== 'POST') {
      res.writeHead(405).end()
      return
    }
    const code = await wa.receive(
      await bytes(req, 524288),
      String(req.headers['x-hub-signature-256'] || '')
    )
    res.writeHead(code).end()
  } catch {
    res.writeHead(400).end()
  }
}).listen(4187, local)

const esc = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const form =
  '<form method="post" autocomplete="off"><input type="hidden" name="csrf" value="' + csrf + '">'
function page() {
  const c = wa.counts
  const orders = [...wa.sessions.values()]
    .flatMap(({ demo }) => demo.orders)
    .sort((a, b) => b.created - a.created)
  const tickets = [...wa.sessions.values()].flatMap(({ demo }) => demo.tickets)
  return `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>MK Family · WhatsApp</title><style>
 body{margin:40px auto;padding:0 18px;max-width:690px;color:#173d32;background:#fbfaf5;font:16px/1.55 system-ui}article{background:white;border:1px solid #dbe4db;border-radius:18px;padding:20px;margin-bottom:18px}h1,h2,p{margin:0 0 12px}h2{font-size:19px}small{color:#506b60}button,a{display:inline-block;font:inherit;font-weight:600;color:#fff;background:#18513e;border:0;border-radius:10px;padding:9px 16px;margin:4px;cursor:pointer;text-decoration:none}input{display:block;padding:11px;width:100%;box-sizing:border-box;border:1px solid #bbcbbc;border-radius:8px;margin:6px 0 14px;font-size:16px}code{overflow-wrap:anywhere}summary{cursor:pointer}strong{color:#aa440b}</style>
 <small>HAHYRYHSTAN　/　Локальный режим</small><h1>MK Family · WhatsApp</h1>
 <article><h2>Тестовый номер Meta</h2>
 <p>Вебхук ${wa.verified ? 'проверен' : 'ожидает проверки'} · Ключи ${wa.credentials ? 'загружены в память' : 'не введены'}</p>
 ${wa.testFormatEnabled ? '<p>Формат Meta для одного тестового получателя включён</p>' : ''}
 <p>Входящих ${c.received} · Принято API ${c.sent} · Ошибок ${c.failed} · Подписанных событий ${c.signed}</p>
 ${wa.lastError ? '<strong>Последняя ошибка API ' + wa.lastError + '</strong>' : ''}
 <a href="/">Обновить</a>
 <details><summary>Проверочный код вебхука для Meta</summary><code id="verify">${verify}</code></details></article>
 <article><details ${wa.credentials ? '' : 'open'}><summary>Ключи WhatsApp для текущего запуска</summary>
 <p>Вставьте данные из приложения chat bot. Они останутся в памяти процесса до остановки. Маркер отправляется только API Meta. Не отправляйте ключи в чат.</p>
 ${form}<label>Временный маркер доступа (WhatsApp, шаг 1)<input required type="password" autocomplete="new-password" name="token" minlength="32" maxlength="4096"></label>
 <label>Секрет приложения (Настройки приложения → Основное)<input required type="password" autocomplete="new-password" name="secret" pattern="[a-fA-F0-9]{32}"></label>
 <details><summary>Особый формат тестового получателя · необязательно</summary>
 <p>Только если для одного получателя Meta показывает 7… во входящем событии и 78… в команде успешно доставленного теста. Укажите только цифры. В памяти останется код сопоставления.</p>
 <label>Входящий ID теста<input type="password" name="incoming" autocomplete="off"></label>
 <label>Адрес из успешного теста Meta<input type="password" name="outgoing" autocomplete="off"></label></details>
 <button>Подключить на этом компьютере</button></form></details></article>
 <h2>Тестовая очередь</h2>
 ${orders.length + tickets.length ? '' : '<article>После подтверждения в WhatsApp здесь появится заказ.</article>'}
 ${orders
   .map(
     (o) => `<article><b>№${esc(o.id)} · ${esc(o.restaurant)} · ${knownStatus[o.status][0]}</b>
 <p>${o.lines.map((f) => esc(f.name) + ' × ' + f.qty).join('<br>')}<br>Блюда ${money(o.subtotal)}</p>
 <p>${o.geo.mode === 'pickup' ? 'Самовывоз' : 'Доставка ' + esc(o.geo.address || '') + ' · ' + (o.free ? 'бесплатно' : 'от ' + money(o.deliveryFloor))} · ${stamp(o.geo.time!)} · ${o.geo.pay} (демо)<br>${esc(o.note)}</p>
 ${form}<input type="hidden" name="id" value="${esc(o.id)}">${nextStatuses(o)
   .map((s) => '<button name="status" value="' + s + '">' + knownStatus[s][0] + '</button>')
   .join('')}</form></article>`
   )
   .join('')}
 ${tickets.map((x) => '<article>' + esc(x.reason) + ' · ' + esc(x.items.join(', ')) + (x.status === 'open' ? form + '<input type="hidden" name="id" value="' + esc(x.id) + '"><button name="status" value="resolved">Закрыть вопрос</button></form>' : ' · Закрыт') + '</article>').join('')}
 </html>`
}
createServer(async (req, res) => {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
  )
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Referrer-Policy', 'same-origin')
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  if (
    req.headers.host !== admin ||
    req.url !== '/' ||
    req.headers['x-forwarded-for'] ||
    req.headers['cf-ray']
  ) {
    res.writeHead(403).end()
    return
  }
  if (req.method === 'GET') {
    res.end(page())
    return
  }
  if (req.method !== 'POST' || req.headers.origin !== 'http://' + admin) {
    res.writeHead(403).end()
    return
  }
  try {
    const p = new URLSearchParams((await bytes(req, 10000)).toString())
    if (p.get('csrf') !== csrf) {
      res.writeHead(403).end()
      return
    }
    if (p.has('id')) {
      for (const { demo } of wa.sessions.values())
        if (move(demo, p.get('id')!, p.get('status') || '')) break
    } else {
      const token = p.get('token')?.trim() || '',
        secret = p.get('secret')?.trim() || ''
      if (!/^[A-Za-z0-9._|-]{32,4096}$/.test(token) || !/^[a-fA-F0-9]{32}$/.test(secret)) {
        res.writeHead(400).end('Проверьте формат ключей.')
        return
      }
      // Check the token against the configured sender without sending a message.
      const check = await fetch('https://graph.facebook.com/v26.0/' + phoneId + '?fields=id', {
        headers: { Authorization: 'Bearer ' + token },
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      }).catch(() => null)
      const info = (await check?.json()) as
        { id?: string; error?: { code?: number; error_subcode?: number; message?: string } } | undefined
      if (!check?.ok || info?.id !== phoneId) {
        res
          .writeHead(400)
          .end(
            'Meta не подтвердила доступ к тестовому номеру. HTTP ' +
              (check?.status ?? 0) +
              ' code ' +
              Number(info?.error?.code) +
              ' sub ' +
              Number(info?.error?.error_subcode) +
              ' ' +
              esc((info?.error?.message ?? '').replace(/[A-Za-z0-9_-]{12,}/g, '***').slice(0, 200))
          )
        return
      }
      if (!wa.setTestFormat(p.get('incoming')?.trim() || '', p.get('outgoing')?.trim() || '')) {
        res.writeHead(400).end('Не совпадают данные получателя.')
        return
      }
      wa.credentials = { token, secret }
    }
    res.writeHead(303, { Location: '/' }).end()
  } catch {
    res.writeHead(400).end()
  }
}).listen(4188, local, () => console.log('Local WhatsApp console http://' + admin + '/'))
