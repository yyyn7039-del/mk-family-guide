import { groups, freight } from './grouping'
import { delivery, money, venues, item, basketTotal as subtotal } from './catalog'
import { displayTime, shipping } from './clock'
import type { Lang, State, Line, Pay } from './types'
export const tr = (lang: Lang) => (ru: string, kk: string, mix?: string) =>
  lang === 'kk' ? kk : lang === 'mix' ? (mix ?? ru) : ru
export const kitchenKK = [
  'түрік фастфуды',
  'паназиялық асхана',
  'халал фастфуд',
  'наубайхана, түрік және еуропалық асхана',
  'өзбек асханасы',
  'балалар мәзірі бар отбасылық мейрамхана',
  'қазақтың ұлттық асханасы',
  'кофе, таңғы ас пен десерттер',
]
export const addresses = {
  city: ['Демо, дом 1', 'Тестовая, дом 8'],
  suburb: ['Нур-Сити, демо 2', 'Келешек, демо 5', 'Заречный, демо 7', 'Пригород, демо 3'],
}
export const payments: Record<Pay, string[]> = {
  cash: ['Наличные', 'Қолма-қол'],
  card: ['Картой', 'Картамен'],
  kaspi: ['Kaspi', 'Kaspi'],
}
export function recTitle(s: State, v: number) {
  const t = tr(s.lang)
  const reasons =
    s.kids || s.mood === 'kids'
      ? t('есть детское меню', 'балалар мәзірі бар')
      : s.mood === 'breakfast'
        ? t('есть завтраки', 'таңғы ас бар')
        : s.mood === 'light'
          ? t('нашёл лёгкий вариант', 'жеңіл нұсқа бар')
          : s.mood === 'warm'
            ? t('есть горячий суп', 'ыстық сорпа бар')
            : s.mood === 'office'
              ? t('можно собрать обед на всех', 'бәріне түскі ас бар')
              : s.mood === 'date'
                ? t('подобрал блюда для вашего вечера', 'кешке лайық тағамдар бар')
                : t(venues[v].cuisine, kitchenKK[v])
  return t(
    `Советую ${venues[v].name} — ${reasons}.`,
    `${venues[v].name} ұсынамын, ${reasons}.`,
    `${venues[v].name} ұсынамын — ${reasons}.`
  )
}
export function describeLines(lines: Line[]) {
  return lines
    .map((l) => {
      const f = item(l.id)
      return `${f.name} · ${l.qty > 1 ? l.qty + ' × ' : ''}${money(f.price_kzt)}`
    })
    .join('\n')
}
export function deliveryText(s: State) {
  const t = tr(s.lang)
  if (s.mode === 'pickup') return t('Самовывоз без доплаты.', 'Өзіңіз алып кетсеңіз, қосымша ақы жоқ.')
  if (!s.zone || !s.basket.length)
    return t(
      `Доставка с ${delivery.opens} до ${delivery.closes}. Бесплатно от ${money(delivery.free_from_city_kzt)} по городу и от ${money(delivery.free_from_suburb_kzt)} за городом. Иначе от ${money(delivery.courier_from_kzt)}, уточнит оператор.`,
      `Жеткізу ${delivery.opens}–${delivery.closes}. Қалада ${money(delivery.free_from_city_kzt)}, қала сыртында ${money(delivery.free_from_suburb_kzt)} бастап тегін. Әйтпесе ${money(delivery.courier_from_kzt)} бастап, нақты бағасын оператор айтады.`
    )
  const grouped = groups(s.basket)
  if (grouped.length > 1)
    return [
      ...grouped.map((g) => {
        const fee = shipping(subtotal(g.lines), 'delivery', s.zone)
        return (
          g.name +
          ' · ' +
          money(subtotal(g.lines)) +
          ' · ' +
          (fee.free
            ? t('бесплатно', 'тегін')
            : t('курьер от ', 'жеткізу ') +
              money(fee.floor) +
              t(', до бесплатной ещё ', ', тегін жеткізуге жетпейді ') +
              money(fee.gap))
        )
      }),
      t('Итого от ', 'Барлығы ') +
        money(subtotal(s.basket) + freight(s).floor) +
        t('. Точную цену уточнит оператор.', '. Нақты бағасын оператор айтады.'),
    ].join('\n')
  const sum = subtotal(s.basket),
    { free, threshold, gap, floor } = shipping(sum, 'delivery', s.zone)
  return free
    ? t(`Доставка бесплатная от ${money(threshold)}.`, `${money(threshold)} бастап жеткізу тегін.`)
    : t(
        `До бесплатной доставки не хватает ${money(gap)}. Курьер от ${money(floor)}, точную цену уточнит оператор. Всего от ${money(sum + floor)}.`,
        `Тегін жеткізуге ${money(gap)} жетпейді. Жеткізу ${money(floor)} бастап, нақты бағасын оператор айтады. Барлығы ${money(sum + floor)} бастап.`
      )
}
export function reviewText(s: State, now: number) {
  const t = tr(s.lang),
    kk = s.lang === 'kk'

  return [
    t('Проверьте тестовый заказ', 'Сынақ тапсырысын тексеріңіз'),
    groups(s.basket)
      .map((g) => g.name + '\n' + describeLines(g.lines))
      .join('\n'),
    t('Блюда — ', 'Тағамдар — ') + money(subtotal(s.basket)),
    s.mode === 'delivery'
      ? t('Доставка', 'Жеткізу') +
        ' · ' +
        (s.zone === 'city' ? t('город', 'қала') : t('за город', 'қала сырты')) +
        ' · ' +
        s.address
      : t('Самовывоз', 'Өзім аламын') +
        ' · ' +
        groups(s.basket)
          .map((g) => venues[g.v].branches[g.v === s.venue ? s.branch || 0 : 0].address)
          .join(' / '),
    deliveryText(s),
    displayTime(s.time!, now, kk) + ' · ' + payments[s.pay!][kk ? 1 : 0] + t(' (имитация)', ' (сынақ)'),
    s.spice === 'mild' ? t('Без острого, уточнить на кухне.', 'Ащысыз, асүйден нақтылау керек.') : null,
    s.avoid?.length
      ? t('Состав неполный. Нужна проверка оператором.', 'Құрамы толық емес. Оператор тексереді.')
      : null,
    t(
      'Итоговую цену подтвердит оператор. Передать заказ?',
      'Соңғы бағаны оператор растайды. Тапсырысты жіберейін бе?'
    ),
  ]
    .filter(Boolean)
    .join('\n')
}
