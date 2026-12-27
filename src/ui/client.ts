import { memory } from './memory'
import type { view } from '../server/runtime'
import type { Action } from '../core/cart'
import type { Message } from '../core/types'
export type Snapshot = ReturnType<typeof view>
export type Entry = { user?: string; bot?: Message }
export type Feature = {
  ok: boolean
  ai: boolean
  voice: boolean
  items: number
  restaurants: number
  date: string
  serverTime: number
}
export type Venue = {
  name: string
  cuisine: string
  open: boolean
  positions: number
  branches: { address: string; opens: string; closes: string }[]
}
export type FoodView = {
  id: string
  venue: number
  name: string
  price: number
  portion: string
  category: string
  hot: boolean
  note: string
  description: string
  conflict: boolean
}
export type Catalog = { venues: Venue[]; categories: string[]; count: number; items: FoodView[] }
export type Send = (value: string | Action, label?: string) => Promise<void>
export type T = (ru: string, kk: string) => string
const key = 'mk-demo-id-v1'
function getId() {
  let v = memory.getItem(key)
  if (!v || !/^[a-f0-9]{32}$/.test(v)) {
    v = crypto.randomUUID().replaceAll('-', '')
    memory.setItem(key, v)
  }
  return v
}
export class ApiError extends Error {
  constructor(
    public status: number,
    public current?: Snapshot
  ) {
    super('HTTP ' + status)
  }
}
export async function call<T>(path: string, data?: object, signal?: AbortSignal): Promise<T> {
  if (import.meta.env.MODE === 'portable') {
    const { localRequest } = await import('./portable')
    return localRequest(path, data) as T
  }
  const audio = data instanceof Blob
  const res = await fetch('/api/' + path, {
    method: data ? 'POST' : 'GET',
    body: audio ? data : data ? JSON.stringify(data) : undefined,
    headers: {
      'X-Demo': getId(),
      ...(data ? { 'Content-Type': audio ? data.type : 'application/json' } : {}),
    },
    signal: signal || AbortSignal.timeout(audio ? 25000 : 14000),
  })
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}))
    throw new ApiError(res.status, detail.current)
  }
  return res.json()
}
export function amount(v: number) {
  return v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₸'
}
export function when(ms: number) {
  return new Date(ms).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Aqtobe',
  })
}
export function stamp(minutes: number) {
  return new Date(minutes * 60000).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  })
}
export const knownStatus: Record<string, [string, string]> = {
  new: ['Новый', 'Жаңа'],
  accepted: ['Принят', 'Қабылданды'],
  cooking: ['Готовится', 'Дайындалуда'],
  ready: ['Готов', 'Дайын'],
  courier: ['У курьера', 'Курьерде'],
  done: ['Завершён', 'Аяқталды'],
  cancelled: ['Отменён', 'Бас тартылды'],
}
export const kkCuisines = [
  'Түрік фастфуды',
  'Паназиялық асхана',
  'Халал фастфуд',
  'Наубайхана',
  'Өзбек асханасы',
  'Отбасылық мейрамхана',
  'Қазақ асханасы',
  'Кофехана',
]
export const ruCuisines = [
  'Турецкий фастфуд',
  'Паназиатская кухня',
  'Халал-фастфуд',
  'Кафе-пекарня',
  'Узбекская кухня',
  'Семейный ресторан',
  'Казахская кухня',
  'Кофейня',
]
export const lexicon: Record<string, string> = {
  office: 'Обед на компанию',
  warm: 'Горячее',
  light: 'Лёгкое',
  asian: 'Азиатская кухня',
  kids: 'Детское меню',
  kazakh: 'Казахская кухня',
  uzbek: 'Узбекская кухня',
  turkish: 'Турецкая кухня',
  family: 'Семейный обед',
  fast: 'Фастфуд',
  breakfast: 'Завтраки',
  dessert: 'Десерты',
  coffee: 'Кофе',
  hearty: 'Сытное',
  sushi: 'Роллы',
  besh: 'Бешбармак',
  plov: 'Плов',
  pizza: 'Пицца',
  chicken: 'Курица',
  meat: 'Мясо',
  doner: 'Донер',
  ramen: 'Рамен',
  lagman: 'Лагман',
  manty: 'Манты',
  shashlik: 'Шашлык',
  date: 'Свидание',
  burger: 'Бургер',
  fish: 'Рыба',
  soup: 'Суп',
  snack: 'Перекус',
  drink: 'Напиток',
}
