import { item, merge, menus, subtotal } from './catalog'
import { isOpen, nextSlot, validSlot } from './clock'
import { numbers, readCounts } from './numbers'
import { canonical, parseTaste } from './language'
import { limitFor, matches, ranking, safe, type Pick, type Query } from './recommend'
import type { Line } from './types'

export type Part = { include?: string[]; exact?: string; dish?: string; qty?: number; protein?: string }
/** Split positive requests only. No attempt to join restaurants. */
export function partsFor(s: string): Part[] | undefined {
  const text = s
    .replace(
      /(?:\s+с\s+|\s+к\s+)(?=айран|колой|кока|лимонад|чаем|десерт|фри|плов|донер|бургер|салат|кофе|напитк)/g,
      ','
    )
    .replace(
      /(?<=[а-яәіңғ])\s+(?=\d{1,2}\s+(?:порц|подлив|шт|кол[ыау]|айран|сомян|кофе|плов|донер|лагман|карто|бургер|пицц|салат|рамен|суп|сок|лимонад|чая))/g,
      ','
    )
    .split(/\s+(?:и|а также|плюс|мен|жане|пен|сосын|тагы)\s+|\s*[,;+]\s*/)
    .filter((x) => !!x)
  if (text.length < 2 || text.length > 6) return
  const result: Part[] = []
  const guests = new Map<Part, number>()
  for (const fragment of text) {
    if (/^(?:без |не надо|не хочу|не добавляй|жок|керек емес)/.test(fragment)) continue
    const normalized = canonical(fragment)
    const p = parseTaste(normalized)
    if (!p.dish && !p.exact) continue
    const n = numbers(fragment)
    const count = n.match(
      /(?:^| )(\d{1,2}) (?!чел|адам|друз|персон|гост|сут|час|тг|тыс|тенге|на |гр |мин|до |к |да |ге |га |бала|кеш|веч|утр)[а-яa-z]/
    )
    const exact = p.exact && (item(p.exact).title.includes(' ') || !p.dish) ? p.exact : undefined
    const part = {
      include: p.include,
      dish: p.dish,
      exact,
      qty: readCounts(normalized).qty ?? (count ? Number(count[1]) : undefined),
      protein: p.protein,
    }
    result.push(part)
    const size = readCounts(fragment).people
    if (size !== undefined) guests.set(part, size)
  }
  // A single guest count applies to the whole order. Separate counts belong to their own items.
  if (guests.size > 1 || result.some((part) => part.qty !== undefined && !guests.has(part)))
    for (const [part, size] of guests)
      if (!part.exact || item(part.exact).serves === 1) part.qty ??= size
  return result.length >= 2 &&
    result.length <= 5 &&
    result.every((p) => p.qty === undefined || (p.qty > 0 && p.qty <= 50))
    ? result
    : undefined
}
export function paired(parts: Part[], p: Query, now: number): Pick | undefined {
  const mainParts = parts.filter(
    (x) =>
      ![
        'ayran',
        'tea',
        'coffee',
        'cola',
        'drink',
        'juice',
        'water',
        'salad',
        'dessert',
        'fries',
        'limonade',
        'mojito',
        'cake',
        'latte',
        'cappuccino',
        'americano',
        'cheesecake',
      ].includes(x.dish || '')
  )
  const totalPeople =
    p.people ||
    Math.max(
      1,
      mainParts.reduce((n, x) => n + (x.qty || 1), 0)
    )
  const mains = mainParts.length
  const limit = limitFor(p)
  let fallback: Pick | undefined
  for (const v of ranking(p)) {
    const earliest = nextSlot(v, now, p.mode).time
    const ready = p.time
      ? validSlot(v, now, p.mode || 'pickup', p.time)
      : isOpen(v, now) && earliest === now + 60
    let basket: Line[] = []
    for (const part of parts) {
      const candidates = menus[v].filter(
        (f) =>
          !f.groupUnknown &&
          safe(f, {
            include: part.include,
            avoid: p.avoid,
            spice: p.spice === 'mild' ? 'mild' : undefined,
            protein: part.protein,
          }) &&
          (part.exact ? f.title === item(part.exact).title : matches(f, part.dish!))
      )
      if (!candidates.length) {
        basket = []
        break
      }
      const food = candidates.sort(
        (a, b) => a.price_kzt - b.price_kzt || a.title.length - b.title.length
      )[0]
      const index = mainParts.indexOf(part)
      const explicit = mainParts.reduce((n, x) => n + (x.qty || 0), 0)
      const rest = mainParts.filter((x) => !x.qty)
      const extra = Math.max(0, totalPeople - explicit)
      const target =
        mains > 1 && index >= 0 && rest.length
          ? Math.max(
              1,
              Math.floor(extra / rest.length) + (rest.indexOf(part) < extra % rest.length ? 1 : 0)
            )
          : totalPeople
      const qty = part.qty || Math.ceil(target / food.serves)
      if (qty < 1 || qty > 100) {
        basket = []
        break
      }
      basket = merge(basket, { id: food.id, qty })
    }
    if (!basket.length || basket.some((l) => l.qty > 100)) continue
    const total = subtotal(basket)
    const alternative: Pick = {
      venue: v,
      lines: basket,
      total,
      count: totalPeople,
      requested: p.restaurant,
      issue:
        total > limit
          ? 'budget'
          : !ready
            ? 'time'
            : p.restaurant !== undefined && v !== p.restaurant
              ? 'venue'
              : undefined,
      next: ready ? undefined : earliest,
    }
    if (ready && total <= limit) return alternative
    if (!fallback || (ready && fallback.next) || (ready === !fallback.next && total < fallback.total))
      fallback = alternative
  }
  return fallback
}
