import db from '../../data/menu.json'
import type { Card, Line } from './types'
export const venues = db.restaurants
export const delivery = db.delivery
export const updated = db.updated
export const money = (amount: number) => String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₸'
/** Collapsing letters is only for retrieval. Replies retain original spelling. */
const fold: Record<string, string> = {
  ә: 'а',
  ғ: 'г',
  қ: 'к',
  ң: 'н',
  ө: 'о',
  ұ: 'у',
  ү: 'у',
  і: 'и',
  ё: 'е',
  һ: 'х',
  і̇: 'и',
}
export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFC')
    .replace(/(?<=[а-яәғқңөұүі])i|i(?=[а-яәғқңөұүі])/g, 'и')
    .replace(/[әғқңөұүіёһ]/g, (c) => fold[c])
    .replace(/[^\p{L}0-9]+/gu, ' ')
    .trim()
export const proteinPatterns: Record<string, RegExp> = {
  chicken: /куриц|курин|куряч|цыпл|чикен|chicken|тауык|тавук|товук/,
  beef: /говяд|говяж|теляти|сиыр|бифштекс|ростбиф/,
  lamb: /барани|барань|бараш|ягнен|кой ети/,
  horse: /конин|жылкы|казы(?: |$)/,
  fish: /лосос|семг|судак|осетр|тунец|сазан|рыб|балык|форел|тунц/,
  seafood: /кревет|морепродукт|кальмар|миди[ия]|краб/,
}
export const avoidPatterns: Record<string, RegExp> = {
  milk: /молок|молоч|сливк|сливоч|сыр|пармез|моцарел|чиз|йогурт|творо|сметан|айран|масло слив|шубат|кумыс|кымыз|каймак|брынз|кефир|сгущен|фет[аы]|морожен/,
  onion: /лук|пияз/,
  nuts: /орех|арахис|фисташ|миндал|фундук|кешью|пекан|нутелл/,
  meat: /куриц|курин|цыпл|говяд|говяж|теляти|баран|ягнен|конин|мяс|фарш|бекон|колбас|пепперон|ветчин|сосиск|казы|товук|чикен|филе|суджук|ростбиф|бульон|желатин|тавук|стейк|шашлык|кебаб/,
  fish: /рыб|лосос|семг|судак|осетр|кревет|краб|тунец|тунц|икра|угорь|морепродукт|анчоус|сазан|кальмар/,
  rice: /(?:^| )рис(?:[аоу]|ом|овый|овая)?(?: |$)/,
  cheese: /сыр|моцарел|брынз|пармез|фета/,
  sauce: /соус|майонез|кетчуп|горчиц/,
  tomato: /помидор|томат/,
  pepper: /перец|перца|перцем|чили|халапеньо/,
  egg: /яйц|яич|омлет|майонез|желток|белок/,
  gluten: /мук[аиу]|пшенич|хлеб|лаваш|макарон|лапш|паста|тест[оа]|гренк|сухар|булоч|паниров|булгур/,
  garlic: /чеснок|сарымсак/,
  sugar: /сахар|сироп|мед |сгущен/,
  mushroom: /гриб|шампиньон|вешенк/,
  chicken: proteinPatterns.chicken,
  beef: proteinPatterns.beef,
  lamb: proteinPatterns.lamb,
  horse: proteinPatterns.horse,
  pork: /свинин|бекон|ветчин|пепперон|колбас/,
}
const disputed = new Set(['MK009', 'MK194'])
const portions: Record<string, number> = {
  MK005: 2,
  MK054: 2,
  MK326: 6,
  MK327: 4,
  MK328: 5,
  MK330: 5,
  MK588: 2,
  MK404: 2,
  MK405: 4,
  MK457: 2,
  MK514: 2,
  MK515: 2,
  MK516: 2,
  MK517: 3,
  MK761: 2,
  MK762: 2,
  MK763: 2,
}
const classify = (c: string, n: string) => {
  if (/напит|лимонад|авторский чай/.test(c) || /^(латте|лимонад|айс ти|чай )/.test(n)) return 'drink'
  if (/десерт|пахлава|сладости|снеки/.test(c)) return 'dessert'
  if (/детское/.test(c)) return 'kids'
  if (/завтрак|брекфест/.test(c) || /завтрак|менемен/.test(n)) return 'breakfast'
  if (/салат/.test(c + n)) return 'salad'
  if (/супы/.test(c)) return 'soup'
  if (/соус/.test(c)) return 'sauce'
  if (
    /гарнир|хлеб|выпеч/.test(c) ||
    /^(самса|наггетсы|стрипсы|сырные палочки|лепешка|картофель фри)/.test(n)
  )
    return 'side'
  if (/комбо/.test(c)) return 'combo'
  if ((/закус/.test(c) && !/бургер|сэндвич|кесадилья|ролл/.test(n)) || /онигири/.test(n)) return 'snack'
  return 'main'
}
export const menu = db.menu.map((row) => {
  const title = norm(row.name),
    cat = norm(row.category),
    info = norm(row.description + ' ' + row.composition),
    full = (title + ' ' + info).trim()
  const conflict = disputed.has(row.id)
  const note =
    row.spiciness_note ||
    (row.spiciness === 'неострое' && /спайс|остр(?:ый|ым|ого) пер/.test(info)
      ? 'В описании есть острый компонент. Уточните у оператора.'
      : '')
  const proteins = conflict
    ? []
    : Object.keys(proteinPatterns).filter((p) => proteinPatterns[p].test(full))
  const kind = classify(cat, title)
  const groupUnknown =
    !portions[row.id] &&
    (/на компанию/.test(cat + title) ||
      (/ассорти|сет |большого застолья|на [3-9]/.test(info) && Number(row.weight_g) > 1200) ||
      Number(row.weight_g) > 1300)
  return {
    ...row,
    spiciness_note: note,
    title,
    cat,
    full,
    kind,
    proteins,
    conflict,
    groupUnknown,
    serves: portions[row.id] ?? 1,
    venue: venues.findIndex((v) => v.name === row.restaurant),
    hot: row.spiciness === 'острое',
    risk: !!note,
    missing: !info,
  }
})
export type Food = (typeof menu)[number]
const byId = new Map(menu.map((i) => [i.id, i]))
export const menus = venues.map((_, i) => menu.filter((m) => m.venue === i))
export function item(id: string) {
  const f = byId.get(id)
  if (!f) throw new Error('Unknown menu ID')
  return f
}
export function subtotal(lines: Line[]) {
  let sum = 0,
    venue = -1
  for (const { id, qty } of lines) {
    const f = item(id)
    if (!Number.isSafeInteger(qty) || qty < 1 || qty > 100 || (venue !== -1 && f.venue !== venue))
      throw new Error('Invalid order line')
    venue = f.venue
    sum += qty * f.price_kzt
  }
  return sum
}
export function cards(lines: Line[]): Card[] {
  return lines.map(({ id, qty }) => {
    const f = item(id)
    return {
      id,
      qty,
      name: lines.some((x) => item(x.id).venue !== f.venue) ? f.restaurant + ' · ' + f.name : f.name,
      price: f.price_kzt,
      portion: f.portion,
      spicy: f.hot,
      category: f.category,
      note: f.spiciness_note || undefined,
      composition: (!f.conflict && f.composition) || undefined,
      description: (!f.conflict && f.description) || undefined,
      conflict: f.conflict || undefined,
    }
  })
}
export function merge(lines: Line[], a: Line) {
  const old = lines.find((l) => l.id === a.id)
  return old ? lines.map((l) => (l.id === a.id ? { ...l, qty: l.qty + a.qty } : l)) : [...lines, a]
}
export function covers(lines: Line[]) {
  return lines.reduce((p, l) => p + (item(l.id).groupUnknown ? 0 : item(l.id).serves * l.qty), 0)
}

export function basketTotal(lines: Line[]) {
  return [...new Set(lines.map((x) => item(x.id).venue))].reduce(
    (sum, v) => sum + subtotal(lines.filter((x) => item(x.id).venue === v)),
    0
  )
}
