import { balance } from './grouping'
import type { State, Reply, Line } from './types'
import { paired, type Part } from './pairs'
import { item, money, venues, delivery, covers } from './catalog'
import { isOpen, nextSlot, localMinute, displayTime, validSlot } from './clock'
import { recTitle, tr } from './locale'
import { recommend, type Query } from './recommend'
import { say, show, escalate } from './checkout'
export const buttons = (s: State) =>
  s.lang === 'kk'
    ? ['Рәсімдеу', 'Басқа нұсқа', 'Арзанырақ']
    : ['Оформить', 'Другой вариант', 'Подешевле']
export const mildText = (s: State, lines: Line[]) => {
  const t = tr(s.lang)
  const warnings = [
    ...new Set(
      lines.flatMap((l) => {
        const f = item(l.id)
        return f.spiciness_note ? [f.spiciness_note] : []
      })
    ),
  ]
  const base = lines.some((l) => item(l.id).hot)
    ? t('Острое по отметке меню.', 'Мәзірде ащы деп белгіленген.')
    : t(
        'По меню неострое. Кухня отдельно не подтверждала.',
        'Мәзір бойынша ащы емес. Асүй бөлек растаған жоқ.'
      )
  return (
    base +
    (warnings.length ? ' ' + (s.lang === 'kk' ? 'Мәзір ескертпесі — ' : '') + warnings.join('. ') : '')
  )
}
export function offer(
  s: State,
  ms: number,
  id: string,
  prefix = '',
  miss = '',
  force = false,
  parts?: Part[]
): Reply {
  const t = tr(s.lang),
    now = localMinute(ms),
    kk = s.lang === 'kk'
  const event = {
    topic: s.exact
      ? item(s.exact).name
      : s.dish || s.cuisine || s.mood || s.protein || 'Подбор по бюджету',
    missing: !!miss,
  }
  if (s.exact && item(s.exact).conflict && !miss) {
    const f = item(s.exact)
    s.venue = f.venue
    return escalate(
      s,
      'Расхождение названия и состава · ' + f.name,
      t(
        `«${f.name}» стоит ${money(f.price_kzt)}, но название расходится с описанием. Сначала уточним состав.`,
        `«${f.name}» бағасы ${money(f.price_kzt)}, атауы мен сипаттамасы сәйкес келмейді. Құрамын нақтылау керек.`
      ),
      ms,
      id
    )
  }
  const budgetForDish = s.dish && s.budget !== undefined && !parts?.length && !s.basket.length
  if (((!force && !s.dish) || budgetForDish) && !s.people && !s.requestedQty && !s.exact && !miss) {
    s.step = 'people'
    return say(
      s,
      [
        prefix,
        t(
          'На сколько человек подобрать еду?',
          'Неше адамға тамақ таңдаймыз?',
          'Неше адамға — на сколько человек?'
        ),
      ]
        .filter(Boolean)
        .join('\n'),
      ['1', '2', '3', '4', '6'],
      { event }
    )
  }
  if (
    !force &&
    s.budget !== undefined &&
    s.people &&
    s.budget >= 1000 * s.people &&
    !s.spice &&
    !s.mood &&
    !s.dish &&
    !s.cuisine &&
    s.restaurant === undefined &&
    !s.exact &&
    !s.protein &&
    !s.avoid?.length &&
    !s.kids &&
    !miss
  ) {
    s.step = 'taste'
    return say(
      s,
      t('Острое или неострое?', 'Ащы ма, ащы емес пе?', 'Ащы ма, или без острого?'),
      [t('Без острого', 'Ащы емес'), t('Острое', 'Ащы'), t('Неважно', 'Бәрібір')],
      { event }
    )
  }
  const p: Query = { ...s }
  let pre = prefix
  if (miss) {
    event.topic =
      miss === 'pineapple'
        ? 'Пицца с ананасами'
        : miss === 'restaurant'
          ? 'Другой ресторан'
          : miss === 'similar'
            ? 'Шаурма'
            : miss === 'multi'
              ? 'Несколько ресторанов'
              : miss === 'unknown'
                ? 'Вне меню'
                : event.topic
    delete p.exact
    delete p.restaurant
    delete p.requestedQty
    delete p.include
    if (miss === 'pineapple') {
      p.dish = 'margherita'
      p.restaurant = 1
      delete p.cuisine
      delete p.protein
      pre =
        (s.restaurant === 6 ? t('В Sarqyt нет пиццы. ', 'Sarqyt мәзірінде пицца жоқ. ') : '') +
        t(
          'Пиццы с ананасами в меню группы не нашёл. Как насчёт другой пиццы?',
          'Топ мәзірінде ананас қосылған пицца жоқ. Басқа пицца ұсынайын ба?'
        )
    } else if (miss === 'restaurant') {
      pre = t(
        'Такого ресторана среди восьми заведений MK Family нет. Предложу вариант из нашей группы.',
        'MK Family құрамында мұндай мейрамхана жоқ. Өз мәзірімізден балама ұсынамын.'
      )
    } else if (miss === 'multi') {
      pre = t(
        'За раз оформляю заказ из одного ресторана. Начнём с первого?',
        'Бір тапсырысқа бір ғана мейрамхана таңдалады. Біріншісінен бастаймыз ба?'
      )
      p.restaurant = s.restaurant
    } else if (miss === 'similar') {
      p.dish = 'doner'
      pre = t(
        'Шаурмы под этим названием не нашёл. Есть похожий вариант.',
        'Шаурма деген атау жоқ. Ұқсас нұсқа бар.'
      )
    } else
      pre = t(
        'Точного совпадения в меню не нашёл. Вот реальная альтернатива.',
        'Мәзірден дәл сәйкестік таппадым. Мына баламаны ұсынамын.'
      )
  }
  const when = p.time
  if (when !== undefined && when < now + delivery.min_minutes) delete p.time
  let pick = parts && !miss ? paired(parts, p, now) : undefined
  if (parts && !miss && !pick) {
    event.missing = true
    pick = paired([parts[0]], p, now)
    if (!pick)
      return say(
        s,
        t(
          'В одном ресторане такой набор не нашёл. Что оставить?',
          'Бір мейрамханада мұндай жинақ жоқ. Нені қалдырайық?'
        ),
        [],
        { event }
      )
    delete s.parts
    pre = t(
      'Все позиции в одном ресторане не нашёл. Вот частичный вариант.',
      'Бір мейрамханадан барлық тағам табылмады. Ішінара нұсқа ұсынамын.'
    )
  }
  pick ??= recommend(p, now)
  if (!pick && p.mealDrink)
    return say(
      s,
      t(
        'Не нашёл блюдо и напиток вместе по этим условиям. Изменим запрос?',
        'Осы шарттарға сай тағам мен сусынды бірге таба алмадым. Талаптарды өзгертеміз бе?'
      ),
      [],
      { event }
    )
  if (!pick && p.include?.length) {
    event.missing = true
    delete p.include
    delete s.include
    pre = t(
      'В составе не нашёл подтверждения всем вашим пожеланиям. Могу предложить другой вариант из меню.',
      'Сұраған құрамды мәзір растамайды. Басқа нұсқа ұсынамын.'
    )
    pick = recommend(p, now)
  }
  if (!pick) {
    if (p.avoid?.length || p.kids || p.mood === 'kids')
      return escalate(
        s,
        'Проверка ограничений',
        t(
          'Не нашёл подходящего варианта с подтверждёнными данными. Не буду угадывать состав.',
          'Шарттарыңызға сай нақты нұсқа табылмады. Құрамын болжай алмаймын.'
        ),
        ms,
        id,
        true
      )
    event.missing = true
    pre = [
      pre,
      t(
        'Варианта с такими условиями не нашёл. Предложу замену.',
        'Осы талаптарға сай тағам таппадым. Балама ұсынамын.'
      ),
    ]
      .filter(Boolean)
      .join(' ')
    delete p.dish
    delete p.exact
    delete p.protein
    delete p.mood
    delete p.cuisine
    delete p.requestedQty
    pick = recommend(p, now)
  }
  if (!pick)
    return say(
      s,
      t(
        'Подходящих блюд не нашёл. Изменим условия?',
        'Сәйкес тағам табылмады. Шарттарды өзгертеміз бе?'
      ),
      [t('Новый заказ', 'Жаңа тапсырыс'), t('Оператор', 'Оператор')],
      { event }
    )
  const { venue, lines, issue, total, next } = pick
  const v = venues[venue],
    notes: string[] = []
  if (issue === 'closed' || issue === 'venue') {
    const wanted = venues[pick.requested!]
    event.missing = true
    if (issue === 'closed') {
      const date = displayTime(nextSlot(pick.requested!, now, p.mode).time, now, kk)
      notes.push(
        t(
          `${wanted.name} сейчас закрыт или не успеет. Ближайшее время — ${date}.`,
          `${wanted.name} қазір жабық немесе үлгермейді. Ең ерте уақыт — ${date}.`
        )
      )
    } else
      notes.push(
        t(
          `В ${wanted.name} не нашёл такой вариант на этих условиях.`,
          `${wanted.name} мәзірінен осы шарттарға сай нұсқа таппадым.`
        )
      )
  }
  if (
    next !== undefined ||
    (when !== undefined && !validSlot(venue, now, s.mode || 'pickup', when, p.branch))
  ) {
    const earliest = next ?? nextSlot(venue, now, p.mode).time
    const reason = !isOpen(venue, now)
      ? t(`${v.name} сейчас закрыт.`, `${v.name} қазір жабық.`)
      : t('К запрошенному времени не успеем.', 'Сұраған уақытқа үлгермейміз.')
    notes.push(
      reason +
        ' ' +
        t(
          `Нужно от ${delivery.min_minutes} минут. Ближайшее время — ${displayTime(earliest, now, kk)}.`,
          `Кемінде ${delivery.min_minutes} минут керек. Ең ерте уақыт — ${displayTime(earliest, now, kk)}.`
        )
    )
    delete s.time
    s.suggestion = earliest
  }
  if (issue === 'budget') {
    event.missing = true
    notes.push(
      t(
        `В ${money(s.budget!)} для ${pick.count} чел. уложиться не получается. Вот доступный вариант дороже бюджета.`,
        `Осы шарттармен ${pick.count} адамға ${money(s.budget!)} шегінде нұсқа таппадым. Мына нұсқа бюджеттен жоғары.`
      )
    )
  }
  const past = s.venue
  if (past !== venue) delete s.branch
  if (parts && !s.people && pick.count > 1) s.people = pick.count
  s.venue = venue
  s.basket = lines
  s.step = 'offer'
  s.alternative = issue === 'budget'
  delete s.extra
  delete s.pendingAdd
  delete s.approvedLimit
  if (s.exact && item(s.exact).title !== item(lines[0].id).title) delete s.exact
  if (miss) {
    s.restaurant = venue
    delete s.include
    s.dish = p.dish
    s.cuisine = p.cuisine
  }
  const headline =
    next !== undefined
      ? t('После открытия можно выбрать ', 'Кейінірек мына нұсқа бар — ') + v.name + '.'
      : recTitle(s, venue)
  const many = pick.count > 1
  const per = many
    ? t(
        `${pick.count} чел. · в среднем ${money(Math.ceil(total / pick.count))} на человека.`,
        `${pick.count} адамға · адам басына орташа ${money(Math.ceil(total / pick.count))}.`
      )
    : ''
  const info = lines.some((l) => item(l.id).groupUnknown)
    ? t(
        'Количество порций не указано, уточнит оператор.',
        'Порция саны көрсетілмеген, оператор нақтылайды.'
      )
    : many && covers(lines) === pick.count && lines.some((l) => item(l.id).serves > 1)
      ? t(
          'Число порций указано в названии или описании набора.',
          'Адам саны жинақ атауында не сипаттамасында берілген.'
        )
      : ''
  const caution = p.avoid?.length
    ? t(
        'Исключил явные совпадения в описании. Полного состава нет, нужна проверка оператором.',
        'Сипаттамада көрсетілгендерін алып тастадым. Толық құрамы белгісіз, оператор тексеруі керек.'
      )
    : p.spice === 'mild' || lines.some((l) => item(l.id).hot || item(l.id).risk)
      ? mildText(s, lines)
      : ''
  let comparison = ''
  delete s.second
  if (
    !issue &&
    !next &&
    !miss &&
    !parts &&
    !s.exact &&
    !s.requestedQty &&
    !s.avoid?.length &&
    !s.kids &&
    s.budget !== undefined &&
    pick.count > 1
  ) {
    const alt = recommend({ ...p, restaurant: venue, variation: (p.variation || 0) + 1 }, now)
    if (
      alt &&
      !alt.issue &&
      !alt.next &&
      alt.venue === venue &&
      alt.total <= s.budget &&
      alt.lines.length <= 3 &&
      covers(alt.lines) >= pick.count &&
      alt.lines.every((x) => !item(x.id).conflict && !item(x.id).risk && !item(x.id).hot) &&
      alt.lines
        .map((x) => x.id)
        .sort()
        .join() !=
        lines
          .map((x) => x.id)
          .sort()
          .join()
    ) {
      s.second = alt.lines
      comparison =
        t('Вариант 2', '2-нұсқа') +
        ' · ' +
        alt.lines.map((x) => x.qty + ' × ' + item(x.id).name).join(', ') +
        ' — ' +
        money(alt.total) +
        (alt.total === total
          ? t(' (та же цена)', ' (бағасы бірдей)')
          : ' (' +
            (alt.total < total ? t('дешевле на ', 'арзан ') : t('дороже на ', 'қымбат ')) +
            money(Math.abs(alt.total - total)) +
            ')')
    }
  }
  const question =
    issue === 'budget'
      ? t('Рассмотреть этот вариант сверх бюджета?', 'Бюджеттен асатын нұсқаны қарастырамыз ба?')
      : t('Оформляем?', 'Рәсімдейік пе?', 'Оформляем, жарай ма?')
  return say(
    s,
    [pre, ...notes, headline, per, info, caution, balance(s), question].filter(Boolean).join('\n'),
    issue === 'budget'
      ? [t('Согласен на превышение', 'Артық сомаға келісемін'), t('Изменить бюджет', 'Бюджетті өзгерту')]
      : [...buttons(s), ...(s.second ? [t('Выбрать вариант 2', '2-нұсқаны таңдау')] : [])],
    { ...show(lines), comparison: comparison || undefined, event }
  )
}
