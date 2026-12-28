export type Lang = 'ru' | 'kk' | 'mix'
export type Mode = 'delivery' | 'pickup'
export type Zone = 'city' | 'suburb'
export type Pay = 'cash' | 'card' | 'kaspi'
export type Line = { id: string; qty: number }
export type Geo = {
  mode?: Mode
  zone?: Zone
  address?: string
  branch?: number
  time?: number
  pay?: Pay
}
export type Filters = {
  mealDrink?: { qty: number; cold: boolean }
  people?: number
  budget?: number
  budgetAll?: boolean
  restaurant?: number
  cuisine?: string
  dish?: string
  exact?: string
  spice?: 'mild' | 'hot' | 'any'
  protein?: string
  avoid?: string[]
  include?: string[]
  mood?: string
  kids?: number
  cheap?: boolean
}
export type Step =
  | 'start'
  | 'people'
  | 'taste'
  | 'budget'
  | 'offer'
  | 'extras'
  | 'mode'
  | 'branch'
  | 'zone'
  | 'address'
  | 'time'
  | 'pay'
  | 'review'
  | 'done'
  | 'help'
export type State = Filters &
  Geo & {
    lang: Lang
    step: Step
    parts?: { include?: string[]; exact?: string; dish?: string; qty?: number; protein?: string }[]
    basket: Line[]
    venue?: number
    extra?: string
    declined?: boolean
    approvedLimit?: number
    requestedQty?: number
    previousStep?: Step
    budgetPerHead?: number
    disallowUpsell?: boolean
    pendingAdd?: Line & { type?: 'select' | 'add' }
    pendingDrink?: Line
    second?: Line[]
    previousCart?: State
    pendingSwitch?: State
    revision?: number
    order?: string
    collection?: boolean
    alternative?: boolean
    suggestion?: number
    variation?: number
    ask?: boolean
  }
export type Card = {
  id: string
  name: string
  price: number
  qty: number
  portion: string
  spicy: boolean
  note?: string
  description?: string
  conflict?: boolean
  composition?: string
  category: string
}
export type Status = 'new' | 'accepted' | 'cooking' | 'ready' | 'courier' | 'done' | 'cancelled'
export type Order = {
  id: string
  created: number
  restaurant: string
  lines: Card[]
  subtotal: number
  deliveryFloor: number
  free: boolean
  geo: Geo
  people?: number
  lang: Lang
  status: Status
  preferences?: Pick<Filters, 'spice' | 'avoid'>
  channel: 'web' | 'whatsapp'
  note: string
}
export type Ticket = {
  id: string
  created: number
  reason: string
  restaurant?: string
  items: string[]
  status: 'open' | 'resolved'
}
export type Message = {
  text: string
  choices: string[]
  comparison?: string
  cards?: Card[]
  restaurant?: string
  subtotal?: number
  receipt?: Order
  ticket?: Ticket
  event?: { topic: string; missing: boolean }
  ai?: string
}
export type Reply = { state: State; message: Message }
export type ModelHints = {
  cuisine?: string
  dish?: string
  protein?: string
  mood?: string
  spice?: Filters['spice']
  people?: number
  budget?: number
}
export function initial(lang: Lang = 'ru'): State {
  return { lang, step: 'start', basket: [] }
}
