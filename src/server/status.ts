import type { Order, Status } from '../core/types'
export const transitions: Record<Status, Status[]> = {
  new: ['accepted', 'cancelled'],
  accepted: ['cooking', 'cancelled'],
  cooking: ['ready', 'cancelled'],
  ready: ['courier', 'done', 'cancelled'],
  courier: ['done'],
  done: [],
  cancelled: [],
}
export function nextStatuses(o: Order) {
  return transitions[o.status].filter(
    (n) =>
      !(
        o.status === 'ready' &&
        ((n === 'courier' && o.geo.mode === 'pickup') || (n === 'done' && o.geo.mode === 'delivery'))
      )
  )
}
