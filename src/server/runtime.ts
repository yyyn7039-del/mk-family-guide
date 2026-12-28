import { label } from '../core/grouping'
import type { Demo } from './db'
import type { State, Status } from '../core/types'
import { initial } from '../core/types'
import { reply, type Input } from '../core/dialogue'
import { cards, basketTotal as subtotal, venues } from '../core/catalog'
import { nextStatuses } from './status'
export function viewState(s: State) {
  const lines = s.order ? [] : s.basket
  return {
    step: s.step,
    lang: s.lang,
    budget: s.budget,
    people: s.people,
    spice: s.spice,
    mode: s.mode,
    zone: s.zone,
    branch: s.branch,
    venue: s.venue,
    restaurant: lines.length ? label(lines) : s.venue === undefined ? undefined : venues[s.venue]?.name,
    lines: cards(lines),
    total: subtotal(lines),
    order: s.order,
    alternative: s.alternative,
    declined: s.declined,
    waitingApproval: !!(s.pendingAdd || s.pendingDrink || s.pendingSwitch),
  }
}
export function view(d: Demo) {
  return {
    revision: d.revision,
    state: viewState(d.state),
    message: d.last,
    orders: d.orders,
    tickets: d.tickets,
    topics: d.topics,
    messages: d.messages,
  }
}
export function respond(d: Demo, input: Input, ms: number, nonce: string) {
  const id = crypto.randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase()
  const { state, message } = reply(d.state, input, ms, id, d.orders)
  if (message.receipt) d.orders = [message.receipt, ...d.orders].slice(0, 60)
  if (message.ticket) d.tickets = [message.ticket, ...d.tickets].slice(0, 40)
  if (message.event) {
    const ev = message.event
    const a = d.topics.find((a) => a.topic === ev.topic)
    if (a) {
      a.count++
      a.missing += Number(ev.missing)
    } else if (d.topics.length < 120)
      d.topics.push({ topic: ev.topic, count: 1, missing: Number(ev.missing) })
  }
  d.state = state
  d.messages++
  message.ai = input.hints && Object.keys(input.hints).length ? 'Qwen' : 'local'
  d.last = message
  d.processed = [{ nonce, revision: d.revision + 1 }, ...d.processed].slice(0, 80)
}
export function resetChat(d: Demo) {
  d.state = initial(d.state.lang)
  delete d.last
}
export function move(d: Demo, id: string, status: string) {
  if (status === 'resolved') {
    const ticket = d.tickets.find((t) => t.id === id)
    if (!ticket || ticket.status !== 'open') return false
    ticket.status = 'resolved'
    return true
  }
  const order = d.orders.find((o) => o.id === id)
  if (!order || !nextStatuses(order).includes(status as Status)) return false
  order.status = status as Status
  return true
}
