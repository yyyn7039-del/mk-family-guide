import { delivery, venues } from './catalog'
import type { Mode, Zone } from './types'
export const minute = 60000,
  day = 1440,
  localOffset = 300
export const localMinute = (ms: number) => Math.floor(ms / minute) + localOffset
export const midnight = (t: number) => Math.floor(t / day) * day
export const parseHM = (s: string) => {
  const [h, m] = s.split(':').map(Number)
  return h * 60 + m
}
export const formatHM = (t: number) =>
  String(Math.floor((t % day) / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0')
export const dateLabel = (t: number) => {
  const d = new Date(t * minute)
  return [d.getUTCDate(), d.getUTCMonth() + 1].map((n) => String(n).padStart(2, '0')).join('.')
}
export const displayTime = (t: number, now: number, kk = false) =>
  (midnight(t) === midnight(now)
    ? ''
    : midnight(t) === midnight(now) + day
      ? kk
        ? 'ертең '
        : 'завтра '
      : dateLabel(t) + ' ') + formatHM(t)
function interval(b: { opens: string; closes: string }, d: number) {
  const start = parseHM(b.opens),
    end = parseHM(b.closes)
  return [d + start, d + end + (end <= start ? day : 0)]
}
export function isOpen(venue: number, t: number, branch?: number) {
  return venues[venue].branches.some(
    (b, i) =>
      (branch === undefined || i === branch) &&
      [-day, 0].some((k) => {
        const [a, z] = interval(b, midnight(t) + k)
        return a <= t && t < z
      })
  )
}
export function deliveryOpen(t: number) {
  const [a, z] = interval(delivery, midnight(t))
  return t >= a && t < z
}
/** A slot must leave a full hour of kitchen time. Closing instants are excluded.
 * The courier must arrive in the delivery window. Pickup follows the branch. */
export function nextSlot(
  venue: number,
  now: number,
  mode: Mode = 'pickup',
  branch?: number,
  target = now + delivery.min_minutes
) {
  const floor = Math.max(now + delivery.min_minutes, target)
  let best = Infinity,
    location = -1
  venues[venue].branches.forEach((b, i) => {
    if (branch !== undefined && branch !== i) return
    for (let d = midnight(floor) - day; d <= midnight(floor) + 2 * day; d += day) {
      const [start, end] = interval(b, d)
      let t = Math.max(floor, start + delivery.min_minutes)
      if (mode === 'delivery') {
        const [a, z] = interval(delivery, midnight(t))
        t = Math.max(a, t)
        if (t >= z) continue
      }
      if (t < end && t < best) {
        best = t
        location = i
      }
    }
  })
  return { time: best, branch: location }
}
export function validSlot(venue: number, now: number, mode: Mode, t: number, branch?: number) {
  return (
    Number.isSafeInteger(t) &&
    t >= now + delivery.min_minutes &&
    t <= now + day * 7 &&
    nextSlot(venue, now, mode, branch, t).time === t
  )
}
export function shipping(sum: number, mode?: Mode, zone?: Zone) {
  const threshold =
    mode === 'delivery' && zone
      ? zone === 'city'
        ? delivery.free_from_city_kzt
        : delivery.free_from_suburb_kzt
      : 0
  const gap = Math.max(0, threshold - sum)
  return { threshold, gap, free: threshold > 0 && gap === 0, floor: gap ? delivery.courier_from_kzt : 0 }
}
