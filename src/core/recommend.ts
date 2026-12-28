import { freight } from './grouping'
import {
  avoidPatterns,
  item,
  menu,
  menus,
  delivery,
  basketTotal as subtotal,
  venues,
  type Food,
} from './catalog'
import { cuisines, concepts, preferred, ingredients } from './language'
import { isOpen, nextSlot, validSlot, shipping } from './clock'
import type { Filters, Geo, Line, State } from './types'

export type Query = Filters & Geo & { requestedQty?: number; variation?: number; excludeVenue?: number }
type Candidate = { food: Food; score: number }
type SetChoice = { lines: Line[]; score: number; total: number }
export type Pick = {
  lines: Line[]
  venue: number
  total: number
  issue?: 'time' | 'venue' | 'budget' | 'missing' | 'closed' | 'conflict'
  requested?: number
  next?: number
  count: number
}

export function safe(f: Food, p: Filters) {
  if (f.conflict) return false
  if (p.include?.some((key) => !ingredients[key]?.test(f.full))) return false
  if (p.spice === 'mild' && (f.hot || f.risk)) return false
  if (p.spice === 'hot' && !f.hot) return false
  if (
    p.avoid?.length &&
    (f.missing || p.avoid.some((key) => !avoidPatterns[key] || avoidPatterns[key].test(f.full)))
  )
    return false
  if (
    p.protein === 'meat' &&
    !f.proteins.some((k) => !['fish', 'seafood'].includes(k)) &&
    !/мяс|фарш|кебаб|стейк/.test(f.full)
  )
    return false
  if (p.protein && p.protein !== 'meat' && !f.proteins.includes(p.protein)) return false
  return true
}
export function matches(f: Food, key: string) {
  if (key === 'shashlik')
    return !['side', 'salad', 'sauce'].includes(f.kind) && concepts[key][1].test(f.title)
  if (key === 'sushi')
    return (f.cat === 'роллы' || f.cat === 'японская кухня') && !/онигири/.test(f.title)
  if (key === 'salad') return f.kind === 'salad'
  if (key === 'drink' || key === 'dessert' || key === 'combo') return f.kind === key
  if (key === 'soup') return f.kind === 'soup'
  if (key === 'wok') return f.cat === 'воккер' || /лапша wok/.test(f.title)
  if (key === 'rice') return /жарен+ый рис/.test(f.title)
  return !!concepts[key]?.[1].test(f.title)
}
const favorite: Record<string, string[]> = {
  '0': ['MK023', 'MK018', 'MK014', 'MK025', 'MK022', 'MK026'],
  '1': ['MK068', 'MK063', 'MK059', 'MK070', 'MK064', 'MK066'],
  '2': ['MK105', 'MK104', 'MK103', 'MK107'],
  '3': ['MK118', 'MK147', 'MK128', 'MK117', 'MK244', 'MK235'],
  '4': ['MK302', 'MK301', 'MK297', 'MK307', 'MK293', 'MK308', 'MK371'],
  '5': ['MK445', 'MK454', 'MK447', 'MK489', 'MK467'],
  '6': ['MK545', 'MK546', 'MK554', 'MK561', 'MK544', 'MK539'],
  '7': ['MK741', 'MK743', 'MK658', 'MK639', 'MK690', 'MK687', 'MK686'],
}
export function ranking(p: Query) {
  const first = p.exact ? [item(p.exact).venue] : []
  const mood =
    p.mood === 'breakfast'
      ? [3, 7, 5]
      : p.mood === 'light'
        ? [3, 7, 5]
        : p.mood === 'date'
          ? [3, 7]
          : p.mood === 'warm'
            ? [4, 1, 6, 7]
            : p.mood === 'office'
              ? [1, 0, 4]
              : []
  const prefs = [
    ...(p.restaurant !== undefined ? [p.restaurant] : []),
    ...first,
    ...(cuisines[p.cuisine || '']?.venues || []),
    ...(p.kids || p.mood === 'kids' ? [5, 4, 3] : []),
    ...(preferred[p.dish || ''] || []),
    ...mood,
    0,
    1,
    4,
    5,
    3,
    6,
    7,
    2,
  ]
  return [...new Set(prefs)].filter((v) => venues[v])
}
function rate(f: Food, p: Query, child = false) {
  if (!safe(f, p)) return -1
  if (p.exact && !child) {
    const chosen = item(p.exact)
    return f.id === chosen.id ? 210 : chosen.venue !== f.venue && f.title === chosen.title ? 200 : -1
  }
  if (f.groupUnknown) return -1
  if (child)
    return f.kind === 'kids' && !f.hot && !f.risk && !['MK234', 'MK491'].includes(f.id)
      ? 130 + Math.min(f.weight_g || 0, 400) / 40
      : -1
  if (p.dish) {
    if (!matches(f, p.dish)) return -1
  } else if (p.mood === 'breakfast') {
    if (f.kind !== 'breakfast') return -1
  } else if (p.cuisine === 'bakery') {
    if (!/круассан|выпечка|десерт/.test(f.cat)) return -1
  } else if (p.cuisine === 'cafe') {
    if (!matches(f, 'coffee')) return -1
  } else if (p.mood === 'light') {
    if (!['salad', 'soup'].includes(f.kind) && !/боул/.test(f.title)) return -1
  } else if (p.mood === 'warm') {
    if (f.kind !== 'soup') return -1
  } else if (p.mood === 'snack') {
    if (!['snack', 'side', 'salad'].includes(f.kind) && !/сэндвич|бургер/.test(f.title)) return -1
  } else if (
    f.kind !== 'main' &&
    !(f.kind === 'combo' && f.serves === 1 && /на одного|ланч|обед/.test(f.title))
  )
    return -1
  if (f.kind === 'kids' && !p.exact) return -1
  if (
    !p.dish &&
    p.cuisine === 'asian' &&
    !/воккер|ази[яи]|японск|роллы|паста и азия/.test(f.cat) &&
    !/рамен|том ям/.test(f.title)
  )
    return -1
  if (!p.dish && p.cuisine === 'kazakh' && f.cat === 'турецкая кухня') return -1
  if (!p.dish && p.cuisine === 'turkish' && f.venue === 6 && f.cat !== 'турецкая кухня') return -1
  if (!p.dish && p.cuisine === 'japanese' && !matches(f, 'sushi')) return -1
  if (!p.dish && p.mood === 'office' && f.venue === 1 && f.kind === 'main' && f.cat !== 'воккер')
    return -1
  if (!p.dish && p.mood !== 'snack' && f.weight_g && f.weight_g < 140 && f.kind === 'main') return -1
  const fav = favorite[f.venue].indexOf(f.id)
  let score = 100 + (fav >= 0 ? (7 - fav) * 6 : 0)
  if (f.hot && !p.spice) score -= 13
  if (f.risk && !f.hot) score -= 9
  if (f.missing) score -= 12
  if (f.serves > 1) score += 4
  if (p.dish === 'combo' && f.serves === p.people) score += 60
  if (p.dish === 'shashlik' && /шашлы/.test(f.title)) score += 34
  if (f.kind === 'combo' && p.dish !== 'combo') score -= 15
  if (p.mood === 'hearty' || p.mood === 'office') score += Math.min(500, f.weight_g || 0) / 30
  if (p.dish === 'doner' && /сэндвич/.test(f.title)) score += 10
  if (p.dish === 'coffee' && /капучино s/.test(f.title)) score += 25
  if (p.dish === 'sushi' && /филадел/.test(f.title)) score += 32
  if (p.dish === 'pizza' && /маргарита/.test(f.title)) score += 26
  if (p.dish === 'soup' && f.kind === 'soup') score += 10
  if (p.dish === 'plov' && f.id === 'MK302') score += 18
  if (!p.dish && p.mood === 'date' && /паста|фетуч|стейк|лосос|боул/.test(f.title)) score += 25
  if (p.cheap) score = 210 - Math.min(200, f.price_kzt / f.serves / 30)
  return score
}
// Candidate search with exact guest count. Keep both top-ranked and affordable
// options. Compare one- and two-dish splits, plus balanced trios for groups.
function sets(pool: Candidate[], n: number, cap: number, cheap = false): SetChoice[] {
  if (n === 0) return [{ lines: [], total: 0, score: 0 }]
  if (!pool.length) return []
  const byPrice = [...pool].sort(
    (a, b) => a.food.price_kzt / a.food.serves - b.food.price_kzt / b.food.serves
  )
  const foods = [
    ...new Set([
      ...pool.slice(0, 7),
      ...byPrice.slice(0, 3),
      ...pool.filter((c) => c.food.serves > 1).slice(0, 3),
    ]),
  ]
  const solutions: SetChoice[] = []
  const add = (lines: Line[], score: number) => {
    const total = subtotal(lines)
    if (total <= cap) solutions.push({ lines, score: cheap ? -total : score, total })
  }
  for (const { food: f, score } of foods)
    if (n % f.serves === 0) add([{ id: f.id, qty: n / f.serves }], n * score)
  for (let i = 0; i < foods.length; i++) {
    const { food: a, score: sa } = foods[i]
    for (let j = i + 1; j < foods.length; j++) {
      const { food: b, score: sb } = foods[j]
      if (a.title === b.title) continue
      const unit = a.price_kzt / a.serves - b.price_kzt / b.serves
      const mostA = unit === 0 ? 0 : (cap - (b.price_kzt / b.serves) * n) / unit
      const split = Math.floor(n / 2 / a.serves)
      const quantities =
        n <= 16
          ? Array.from({ length: Math.floor(n / a.serves) }, (_, i) => i + 1)
          : [
              1,
              split,
              split + 1,
              Math.ceil(mostA / a.serves),
              Math.floor(mostA / a.serves),
              Math.floor((n - b.serves) / a.serves),
            ]
      for (const qa of quantities) {
        const qaPeople = qa * a.serves,
          qbPeople = n - qaPeople,
          qb = qbPeople / b.serves
        if (
          !Number.isSafeInteger(qb) ||
          qa < 1 ||
          qb < 1 ||
          !Number.isSafeInteger(qa) ||
          a.price_kzt * qa + b.price_kzt * qb > cap
        )
          continue
        add(
          [
            { id: a.id, qty: qa },
            { id: b.id, qty: qb },
          ],
          sa * qaPeople + sb * qbPeople + Math.min(qaPeople, qbPeople) * 25
        )
      }
    }
  }
  // For larger groups, include balanced three-way combinations.
  if (n >= 6 && !cheap) {
    const single = foods.filter((c) => c.food.serves === 1).slice(0, 6)
    for (let i = 0; i < single.length; i++)
      for (let j = i + 1; j < single.length; j++)
        for (let k = j + 1; k < single.length; k++) {
          const list = [single[i], single[j], single[k]]
          if (new Set(list.map((c) => c.food.title)).size !== 3) continue
          const lines = list.map((c, i) => ({
            id: c.food.id,
            qty: Math.floor(n / 3) + (i < n % 3 ? 1 : 0),
          }))
          add(lines, list.reduce((s, c, i) => s + lines[i].qty * c.score, 0) + n * 21)
        }
  }
  return solutions.sort((a, b) => b.score - a.score || a.total - b.total)
}
export function limitFor(p: Query) {
  const limit = p.budget ?? Infinity
  if (p.budgetAll && p.mode === 'delivery' && p.zone && shipping(limit, p.mode, p.zone).gap)
    return limit - shipping(limit, p.mode, p.zone).floor
  return limit
}
function plan(v: number, p: Query, cap: number, cheap = false) {
  if (!p.mealDrink) return planFood(v, p, cap, cheap)
  const { qty, cold } = p.mealDrink
  const drink = menus[v]
    .filter(
      (f) =>
        f.kind === 'drink' &&
        (!cold || f.cat === 'холодные напитки') &&
        safe(f, { avoid: p.avoid, spice: 'mild' }) &&
        !/ред булл/.test(f.title)
    )
    .sort((a, b) => a.price_kzt - b.price_kzt)[0]
  if (!drink) return
  const price = qty * drink.price_kzt
  const food = planFood(v, p, cap - price, cheap)
  if (!food || food.lines.some((line) => item(line.id).kind === 'drink')) return
  return { ...food, total: food.total + price, lines: [...food.lines, { id: drink.id, qty }] }
}
function planFood(v: number, p: Query, cap: number, cheap = false) {
  const n = p.people || 1
  if (n < 1 || n > 100) return
  if (p.exact && (p.requestedQty || !p.people)) {
    const selected = item(p.exact)
    const f = menus[v].find(
      (f) =>
        (f.id === selected.id || (selected.venue !== f.venue && f.title === selected.title)) &&
        safe(f, p)
    )
    const qty = p.requestedQty || 1
    if (!f || f.price_kzt * qty > cap) return
    return { lines: [{ id: f.id, qty }], total: f.price_kzt * qty, score: 100 }
  }
  const children = p.kids !== undefined ? Math.min(p.kids, n) : p.mood === 'kids' ? n : 0
  const pool = (kids: boolean) =>
    menus[v]
      .map((food) => ({ food, score: rate(food, p, kids) }))
      .filter((c) => c.score >= 0)
      .sort((a, b) => b.score - a.score || a.food.price_kzt - b.food.price_kzt)
  if (p.requestedQty && p.dish && !children) {
    const one = pool(false).filter(
      (x) => x.food.price_kzt * p.requestedQty! <= cap && (x.food.serves === 1 || !!p.exact)
    )
    if (cheap || p.cheap) one.sort((x, y) => x.food.price_kzt - y.food.price_kzt)
    const selected = one[(p.variation || 0) % one.length]?.food
    if (!selected) return
    return {
      lines: [{ id: selected.id, qty: p.requestedQty }],
      total: selected.price_kzt * p.requestedQty,
      score: 100,
    }
  }
  const kids = children ? sets(pool(true), children, cap, true)[0] : { lines: [], total: 0, score: 0 }
  if (!kids) return
  const choices = sets(pool(false), n - children, cap - kids.total, cheap || p.cheap)
  const choice = choices[(p.variation || 0) % choices.length]
  if (!choice) return
  return {
    lines: [...choice.lines, ...kids.lines],
    total: choice.total + kids.total,
    score: choice.score,
  }
}
export function recommend(p: Query, now: number): Pick | undefined {
  const count = p.people || 1,
    ranked = ranking(p).filter((v) => v !== p.excludeVenue),
    cap = limitFor(p)
  const requested = p.restaurant
  const wanted = p.time && p.time >= now + delivery.min_minutes ? p.time : undefined
  const check = (v: number) =>
    wanted
      ? validSlot(v, now, p.mode || 'pickup', wanted, p.branch)
      : isOpen(v, now, p.branch) &&
        nextSlot(v, now, p.mode, p.branch).time === now + delivery.min_minutes
  const open = ranked.filter(check)
  const available = open.length ? open : ranked
  const future = !open.length
  let lowest: Pick | undefined
  const results: Pick[] = []
  for (const v of available) {
    if (
      p.cuisine &&
      !p.dish &&
      !p.exact &&
      cuisines[p.cuisine] &&
      !cuisines[p.cuisine].venues.includes(v)
    )
      continue
    const solution = plan(v, p, cap)
    const meta = {
      venue: v,
      count,
      requested,
      next: future ? nextSlot(v, now, p.mode, p.branch).time : undefined,
    }
    if (solution) {
      const issue = future
        ? 'time'
        : requested !== undefined && v !== requested
          ? check(requested)
            ? 'venue'
            : 'closed'
          : undefined
      const pick: Pick = { ...solution, ...meta, issue }
      if (!p.cheap) return pick
      results.push(pick)
    } else if (p.budget !== undefined) {
      const basic = plan(v, p, Infinity, true)
      if (basic && (!lowest || basic.total < lowest.total))
        lowest = { ...basic, ...meta, issue: 'budget' }
    }
  }
  if (results.length) return results.sort((a, b) => a.total - b.total)[0]
  if (lowest) return lowest
  // When closed, keep a real match for a future reservation, never accept it now.
  for (const v of ranked) {
    if (
      open.includes(v) ||
      (p.cuisine &&
        !p.dish &&
        !p.exact &&
        cuisines[p.cuisine] &&
        !cuisines[p.cuisine].venues.includes(v))
    )
      continue
    const later = plan(v, p, cap) || plan(v, p, Infinity, true)
    if (later)
      return {
        ...later,
        venue: v,
        count,
        requested,
        issue: later.total > cap ? 'budget' : 'time',
        next: nextSlot(v, now, p.mode, p.branch).time,
      }
  }
}
export function extraFor(s: State) {
  if (s.venue === undefined || !s.basket.length || s.declined) return
  const ordered = s.basket.map((l) => item(l.id))
  const drinksOnly = ordered.every((f) => f.kind === 'drink')
  const sum = subtotal(s.basket),
    { gap } = shipping(sum, s.mode, s.zone)
  const score = (f: Food) => {
    let rank = 0
    if (f.kind === 'drink') rank = drinksOnly ? 0 : 60
    if (f.kind === 'salad') rank = 40
    if (f.kind === 'dessert') rank = drinksOnly ? 110 : 45
    if (s.venue === 2 && f.category === 'Роллы') rank = 20
    if (ordered.some((b) => /донер|дурум|кебаб/.test(b.title)) && f.title.includes('айран')) rank += 55
    if (ordered.some((b) => /плов|манты/.test(b.title)) && /чай |компот/.test(f.title)) rank += 55
    if (!rank) return 0
    const fee = s.budgetAll ? freight(s, [...s.basket, { id: f.id, qty: 1 }]).floor : 0
    if (f.price_kzt + sum + fee <= (s.budget ?? Infinity)) rank += 200
    if (gap && f.price_kzt >= gap) rank += 25
    if (f.missing) rank -= 10
    if (/ред булл/.test(f.title)) return 0
    return rank
  }
  return menus[s.venue]
    .filter(
      (f) =>
        !ordered.some((b) => b.title === f.title) &&
        safe(f, { avoid: s.avoid, spice: 'mild' }) &&
        score(f) > 0
    )
    .sort((a, b) => score(b) - score(a) || a.price_kzt - b.price_kzt)[0]
}
export function catalogSearch(t: string, venue?: number) {
  const source = venue === undefined ? menu : menus[venue] || []
  const q = t.split(' ').filter((w) => w.length > 1)
  return source
    .filter((f) => q.every((w) => f.title.includes(w) || f.cat.includes(w)))
    .sort((a, b) => Number(b.title === t) - Number(a.title === t) || a.title.length - b.title.length)
}
