import { item, basketTotal as subtotal, venues, money } from './catalog'
import { shipping, nextSlot } from './clock'
import type { Line, State } from './types'
export function groups(lines: Line[]) {
  const ids = [...new Set(lines.map((x) => item(x.id).venue))]
  return ids.map((v) => ({
    v,
    name: venues[v].name,
    lines: lines.filter((x) => item(x.id).venue === v),
  }))
}
export const label = (lines: Line[]) =>
  groups(lines)
    .map((g) => g.name)
    .join(' + ')
export function freight(s: State, lines = s.basket) {
  const fees = groups(lines).map((g) => shipping(subtotal(g.lines), s.mode, s.zone))
  return {
    floor: fees.reduce((a, x) => a + x.floor, 0),
    free: fees.length > 0 && fees.every((x) => x.free),
  }
}
export function commonSlot(s: State, now: number, target = now + 60) {
  const ids = groups(s.basket)
  let time = target
  for (let i = 0; i < 16; i++) {
    const best = Math.max(
      ...ids.map(({ v }) => nextSlot(v, now, s.mode, v === s.venue ? s.branch : undefined, time).time)
    )
    if (time === best) return { time }
    time = best
  }
  return { time: Infinity }
}
export function balance(s: State) {
  if (s.budget === undefined) return ''
  const left = s.budget - subtotal(s.basket) - (s.budgetAll ? freight(s).floor : 0)
  if (left < 0) return ''
  return (
    (s.lang === 'kk' ? 'Бюджет қалдығы' : 'Остаток бюджета') +
    (!s.budgetAll || !s.zone ? (s.lang === 'kk' ? ' (жеткізусіз)' : ' (без доставки)') : '') +
    ' · ' +
    money(left)
  )
}
