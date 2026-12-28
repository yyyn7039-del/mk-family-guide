import { commonSlot } from './grouping'
import { initial, type State, type Order, type Reply } from './types'
import { item, menu, venues, basketTotal as subtotal, money } from './catalog'
import { localMinute, displayTime } from './clock'
import { tr } from './locale'
import { readCounts, readGeo, readTime } from './numbers'
import { parseTaste } from './language'
import { safe } from './recommend'
import { limitWarning, say, show } from './checkout'
import { buttons, offer } from './offer'

export const wantsRepeat =
  /как в прошлый раз|как обычно|повтори(?:ть)? (?:прошлый |последний |мой |предыдущий )?заказ|то же (?:самое )?что (?:вчера|было|в прошлый)|прошлый заказ|закажи как раньше|кайтала|откен жолгы|бурынгыдай|откен жолгыдай|адеттегидей|сонгы тапсырыс/
export const wantsHistory =
  /по (?:моей )?истории|с учетом прошлых|на основе (?:моих )?заказов|что я обычно|что я люблю|из любимого|что я заказывал|мои любимые|талгамыма|тарих бойынша|тапсырыстарым бойынша|жиі аламын|жиі тапсырыс|жиі алатын|жии алатын|тарихым бойынша/

// This is the only place where earlier orders can influence a fresh suggestion.
// Never reuse delivery details, payment choices, timing or over-budget approval.
export function fromHistory(
  s: State,
  raw: string,
  t: string,
  orders: Order[],
  ms: number,
  id: string
): Reply {
  const l = tr(s.lang)
  const usable = orders.filter((o) => o.status !== 'cancelled')
  const last = usable[0]
  const start = l('Новый заказ', 'Жаңа тапсырыс')
  if (!last)
    return say(
      s,
      l(
        'В этом браузере ещё нет подтверждённых заказов. На сколько человек подобрать блюда?',
        'Бұл браузерде расталған тапсырыс әлі жоқ. Неше адамға таңдаймыз?'
      ),
      [start, l('Для двоих', 'Екі адамға')]
    )
  const now = localMinute(ms),
    time = readTime(raw, now),
    geo = readGeo(t)
  const count = readCounts(raw, s.step, last.people)
  const parsed = parseTaste(t)
  if (
    time.invalid ||
    (count.people !== undefined && (count.people < 1 || count.people > 100)) ||
    (count.budget !== undefined && count.budget > 100000000)
  )
    return say(
      s,
      l('Проверьте число гостей, сумму и время.', 'Адам санын, соманы және уақытты тексеріңіз.'),
      [start]
    )
  const current = s.step === 'done' ? initial(s.lang) : s
  const fresh: State = {
    ...initial(s.lang),
    ...(geo.mode ? { mode: geo.mode } : {}),
    ...(geo.zone ? { zone: geo.zone } : {}),
    ...(geo.pay ? { pay: geo.pay } : {}),
    ...(time.time !== undefined ? { time: time.time } : {}),
    people: count.people ?? current.people ?? last.people,
    budget: count.budget ?? current.budget,
    avoid: [...new Set([...(current.avoid || []), ...(last.preferences?.avoid || []), ...parsed.avoid])],
    spice: parsed.spice ?? current.spice ?? last.preferences?.spice,
  }
  const repeat = wantsRepeat.test(t)
  const scores = new Map<string, number>()
  for (const o of usable) scores.set(o.restaurant, (scores.get(o.restaurant) || 0) + 1)
  const favorite = [...scores].sort((a, b) => b[1] - a[1])[0][0]
  const selected = (repeat ? last.restaurant : favorite).split(' + ')
  const branchVenue = venues.findIndex((x) => selected.includes(x.name) && x.branches.length > 1)
  const v = branchVenue >= 0 ? branchVenue : venues.findIndex((x) => selected.includes(x.name))
  if (v < 0)
    return say(
      s,
      l(
        'Ресторан из истории больше не найден. Выберем новый?',
        'Тарихтағы мейрамхана табылмады. Жаңасын таңдаймыз ба?'
      ),
      [start]
    )
  fresh.restaurant = v
  if (!repeat) {
    const top = usable.filter((o) => o.restaurant === favorite)
    const frequent = new Map<string, number>()
    for (const o of top)
      for (const line of o.lines) frequent.set(line.id, (frequent.get(line.id) || 0) + 1)
    const favorites = [...frequent]
      .sort((a, b) => b[1] - a[1])
      .map(([key]) => menu.find((f) => f.id === key))
    const f =
      favorites.find((f) => f && ['main', 'breakfast', 'soup', 'combo'].includes(f.kind)) ?? favorites[0]
    if (f && safe(f, fresh)) {
      if (f.proteins.length === 1) fresh.protein = f.proteins[0]
      if (f.kind === 'drink' || f.kind === 'dessert' || f.kind === 'salad' || f.kind === 'soup')
        fresh.dish = f.kind
      if (f.kind === 'breakfast') fresh.mood = 'breakfast'
    }
    fresh.people = count.people ?? current.people ?? top[0].people ?? 1
    const clue = f
      ? l('Раньше вы выбирали «' + f.name + '». ', 'Бұрын «' + f.name + '» таңдағансыз. ')
      : ''
    fresh.variation = 1
    return offer(
      fresh,
      ms,
      id,
      clue +
        l(
          'Учитываю ваши заказы в ' + favorite + ' (' + top.length + ').',
          favorite + ' тапсырыстары ескерілді (' + top.length + ').'
        ),
      '',
      true
    )
  }
  const valid =
    last.lines.length &&
    last.lines.every((line) =>
      menu.some(
        (f) =>
          f.id === line.id &&
          selected.includes(f.restaurant) &&
          (selected.length > 1 ? f.restaurant + ' · ' + f.name : f.name) === line.name &&
          safe(f, { avoid: fresh.avoid, spice: fresh.spice === 'mild' ? 'mild' : undefined })
      )
    )
  if (
    !valid ||
    (count.people !== undefined && count.people !== (last.people ?? 1)) ||
    (fresh.spice === 'hot' && last.preferences?.spice !== 'hot')
  ) {
    fresh.people ??= 1
    return offer(
      fresh,
      ms,
      id,
      l('Условия изменились, пересобрал набор по меню.', 'Талаптар өзгерді, мәзірден қайта таңдадым.'),
      '',
      true
    )
  }
  fresh.basket = last.lines.map(({ id, qty }) => ({ id, qty }))
  fresh.venue = v
  fresh.step = 'offer'
  const total = subtotal(fresh.basket)
  const over = limitWarning(fresh)
  fresh.alternative = !!over
  const future = commonSlot(fresh, now).time
  const notes = [
    l('Повторяю только блюда из заказа №', 'Тек тағамдарды қайталаймын. Тапсырыс №') + last.id + '.',
  ]
  if (
    (fresh.time !== undefined && commonSlot(fresh, now, fresh.time).time !== fresh.time) ||
    (fresh.time === undefined && future > now + 60)
  ) {
    delete fresh.time
    notes.push(
      l('Сейчас не успеем. Ближайшее время — ', 'Қазір үлгермейміз. Ең ерте уақыт — ') +
        displayTime(future, now, fresh.lang === 'kk') +
        '.'
    )
  }
  if (total !== last.subtotal)
    notes.push(l('Пересчитал по текущему меню.', 'Қазіргі мәзір бойынша қайта есептедім.'))
  if (fresh.avoid?.length || fresh.basket.some((x) => item(x.id).risk))
    notes.push(
      l('Состав и остроту уточните у оператора.', 'Құрамы мен ащылығын оператордан нақтылаңыз.')
    )
  notes.push(
    over
      ? l(
          'Выше бюджета на ' + money(over) + '. Рассмотреть превышение?',
          'Бюджеттен ' + money(over) + ' артық. Келісесіз бе?'
        )
      : l(
          'Время, получение и оплату выберем заново. Оформляем?',
          'Уақыт, жеткізу мен төлемді қайта таңдаймыз. Рәсімдейік пе?'
        )
  )
  return say(
    fresh,
    notes.join('\n'),
    over
      ? [l('Согласен на превышение', 'Артық сомаға келісемін'), l('Изменить бюджет', 'Бюджетті өзгерту')]
      : buttons(fresh),
    { ...show(fresh.basket), event: { topic: 'Повторный заказ', missing: false } }
  )
}
