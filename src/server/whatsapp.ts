import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { money } from '../core/catalog'
import type { Message } from '../core/types'
import { newDemo, type Demo } from './db'
import { respond } from './runtime'

export function asText(msg: Message) {
  const lines = msg.text.split('\n')
  if (msg.cards?.length) {
    const question = lines.pop()
    lines.push(
      (msg.comparison ? (msg.comparison.startsWith('2-') ? '1-нұсқа · ' : 'Вариант 1 · ') : '') +
        '*' +
        msg.restaurant +
        '*',
      ...msg.cards.map(
        (c) => c.name + ' · ' + c.qty + ' × ' + money(c.price) + (c.note ? ' (' + c.note + ')' : '')
      ),
      '*' + money(msg.subtotal!) + '*',
      ...(msg.comparison ? [msg.comparison] : []),
      question!
    )
  }
  if (msg.choices.length)
    lines.push('', msg.choices.map((label, i) => '/' + (i + 1) + ' ' + label).join('\n'))
  return lines.join('\n').slice(0, 4000)
}

type Event = { id: string; from: string; timestamp: string; type: string; text?: { body: string } }
type Payload = {
  object?: string
  entry?: {
    changes?: {
      field: string
      value?: {
        metadata?: { phone_number_id: string }
        messages?: Event[]
        statuses?: { status?: string; errors?: { code: number }[] }[]
      }
    }[]
  }[]
}
export type Credentials = { secret: string; token: string }
type Session = { demo: Demo; last: number }
export function signed(raw: Buffer, signature: string, secret: string) {
  if (!/^sha256=[0-9a-f]{64}$/.test(signature)) return false
  const expected = createHmac('sha256', secret).update(raw).digest()
  return timingSafeEqual(expected, Buffer.from(signature.slice(7), 'hex'))
}
export class WhatsApp {
  readonly sessions = new Map<string, Session>()

  private pending = new Map<string, { text: string; at: number }>()
  private serial = Promise.resolve()
  verified = false
  counts = {
    signed: 0,
    received: 0,
    sent: 0,
    failed: 0,
    other: 0,
    delivered: 0,
    read: 0,
    deliveryFailures: 0,
  }
  lastError = 0
  credentials?: Credentials
  private testRecipient?: string
  // Only use a different dialing format if the Meta test panel confirms this exact pair.
  setTestFormat(inbound: string, outbound: string) {
    if (!inbound && !outbound) {
      this.testRecipient = undefined
      return true
    }
    if (!/^7\d{10}$/.test(inbound) || outbound !== '78' + inbound.slice(1)) return false
    this.testRecipient = this.digest('format:' + inbound)
    return true
  }
  get testFormatEnabled() {
    return !!this.testRecipient
  }
  constructor(
    private phoneId: string,
    private verification: string,
    private transport: typeof fetch = (...args) => fetch(...args),
    private key: Buffer = randomBytes(32),
    formatHash?: string
  ) {
    this.testRecipient = formatHash
  }
  snapshot() {
    return {
      sessions: [...this.sessions],
      pending: [...this.pending],
      counts: this.counts,
      lastError: this.lastError,
    }
  }
  restore(data: ReturnType<WhatsApp['snapshot']>) {
    for (const [k, v] of data.sessions) this.sessions.set(k, v)
    for (const [k, v] of data.pending) this.pending.set(k, v)
    Object.assign(this.counts, data.counts)
    this.lastError = data.lastError
  }
  private digest(input: string) {
    return createHmac('sha256', this.key).update(input).digest('hex')
  }
  verify(params: URLSearchParams) {
    const challenge = params.get('hub.challenge')
    if (
      !challenge ||
      !/^\d{1,128}$/.test(challenge) ||
      params.get('hub.mode') !== 'subscribe' ||
      params.get('hub.verify_token') !== this.verification
    )
      return
    this.verified = true
    return challenge
  }
  purge(now: number) {
    for (const [key, x] of this.sessions) if (now - x.last > 86400000) this.sessions.delete(key)
    for (const [key, x] of this.pending) if (now - x.at > 600000) this.pending.delete(key)
  }
  async receive(raw: Buffer, signature: string, now = Date.now()) {
    const auth = this.credentials
    if (!auth) return 503
    if (!signed(raw, signature, auth.secret)) return 403
    this.counts.signed++
    let payload: Payload
    try {
      payload = JSON.parse(raw.toString('utf8'))
    } catch {
      return 400
    }
    if (payload?.object !== 'whatsapp_business_account' || !Array.isArray(payload.entry)) return 200
    const events: Event[] = []
    for (const row of payload.entry)
      for (const change of Array.isArray(row?.changes) ? row.changes : []) {
        if (change?.field !== 'messages' || change.value?.metadata?.phone_number_id !== this.phoneId) {
          this.counts.other++
          continue
        }
        // Count signed status events, never store the recipient, message ID or webhook body.
        for (const status of Array.isArray(change.value.statuses) ? change.value.statuses : []) {
          if (status?.status === 'delivered') this.counts.delivered++
          if (status?.status === 'read') this.counts.read++
          if (status?.status === 'failed') {
            this.counts.deliveryFailures++
            this.lastError = Number(status.errors?.[0]?.code) || -5
          }
        }
        for (const m of Array.isArray(change.value.messages) ? change.value.messages : []) {
          const age = now - Number(m?.timestamp) * 1000
          if (
            typeof m?.from !== 'string' ||
            !/^\d{7,16}$/.test(m.from) ||
            typeof m.id !== 'string' ||
            !m.id ||
            !Number.isFinite(age) ||
            age < -60000 ||
            age > 600000
          )
            continue
          if (m.type === 'reaction' || m.type === 'system') continue
          events.push(m)
        }
      }
    const task = this.serial.then(async () => {
      this.purge(now)
      for (const m of events) if (!(await this.handle(m, auth, now))) return 503
      return 200
    })
    this.serial = task.then(
      () => {},
      () => {}
    )
    return task
  }
  private async handle(m: Event, auth: Credentials, now: number) {
    const key = this.digest('session:' + m.from),
      nonce = this.digest('message:' + m.id)
    const demo = this.sessions.get(key)?.demo ?? newDemo(now)
    const prev = this.pending.get(nonce)
    if (!prev && demo.processed.some((x) => x.nonce === nonce)) return true
    let output = prev?.text
    if (!output) {
      this.counts.received++
      const input = m.type === 'text' && typeof m.text?.body === 'string' ? m.text.body.trim() : ''
      const index = input.match(/^\/([1-9])$/)
      const text = index ? demo.last?.choices[Number(index[1]) - 1] : input
      if (!text || text.length > 500) {
        output = 'Напишите текст до 500 символов. / 500 таңбаға дейін мәтін жазыңыз.'
        demo.processed = [{ nonce, revision: demo.revision }, ...demo.processed].slice(0, 80)
      } else {
        respond(demo, { text }, now, nonce)
        if (demo.last!.receipt) demo.last!.receipt.channel = 'whatsapp'
        output = asText(demo.last!)
        if (demo.messages === 1)
          output =
            (demo.state.lang === 'kk'
              ? 'Демо. Жеке деректерді жазбаңыз.'
              : 'Демо. Не вводите личные данные.') +
            '\n' +
            output
        demo.revision++
      }
      this.sessions.set(key, { demo, last: now })
      this.pending.set(nonce, { text: output, at: now })
    }
    try {
      const res = await this.transport(
        'https://graph.facebook.com/v26.0/' + this.phoneId + '/messages',
        {
          method: 'POST',
          redirect: 'manual',
          signal: AbortSignal.timeout(8000),
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + auth.token },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: this.testRecipient === this.digest('format:' + m.from) ? '78' + m.from.slice(1) : m.from,
            type: 'text',
            text: { body: output, preview_url: false },
          }),
        }
      )
      if (!res.headers.get('content-type')?.includes('json')) {
        this.lastError = -1000 - res.status
        this.counts.failed++
        return false
      }
      const json = (await res.json()) as { messages?: { id: string }[]; error?: { code: number } }
      if (res.ok && json.messages?.[0]?.id) {
        this.counts.sent++
        this.pending.delete(nonce)
        this.lastError = 0
        return true
      }
      this.lastError = Number(json.error?.code) || res.status
      if ([400, 403].includes(res.status) && this.lastError !== 190) {
        this.pending.delete(nonce)
        this.counts.failed++
        return true
      }
    } catch (error) {
      this.lastError =
        error instanceof TypeError
          ? -2
          : error instanceof SyntaxError
            ? -3
            : error instanceof Error && error.name === 'TimeoutError'
              ? -4
              : -1
    }
    this.counts.failed++
    return false
  }
}
