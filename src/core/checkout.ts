import type { State, Reply, Step, Message, Order, Line, Ticket } from './types'
import { venues, item, delivery, money, subtotal, cards } from './catalog'
import { nextSlot, displayTime, validSlot, localMinute, shipping } from './clock'
import { addresses, payments, deliveryText, reviewText, tr } from './locale'
import { extraFor } from './recommend'
export const yesRU = ['Да', 'Нет']
export function say(s: State, text: string, choices: string[] = [], more: Partial<Message> = {}): Reply {
  return { state: s, message: { text, choices, ...more } }
}
export const show = (lines: Line[]) => ({
  cards: cards(lines),
  subtotal: subtotal(lines),
  restaurant: lines.length ? item(lines[0].id).restaurant : undefined,
})
export const consent = (s: State) => (s.lang === 'kk' ? ['Иә', 'Жоқ'] : yesRU)
export function escalate(
  s: State,
  reason: string,
  text: string,
  ms: number,
  id: string,
  miss = false
): Reply {
  const t = tr(s.lang)
  const ticket: Ticket = {
    id: 'H' + id,
    reason,
    created: ms,
    restaurant: s.venue === undefined ? undefined : venues[s.venue].name,
    items: s.basket.map((l) => l.id),
    status: 'open',
  }
  if (s.step !== 'help') s.previousStep = s.step
  s.step = 'help'
  return say(
    s,
    text +
      '\n' +
      t('Передал вопрос оператору в демо-панели.', 'Сұрақ демо-панельдегі операторға жіберілді.') +
      ' №' +
      ticket.id,
    [t('Новый заказ', 'Жаңа тапсырыс')],
    { ticket, event: { topic: reason, missing: miss } }
  )
}
export function updateMode(s: State, mode: 'delivery' | 'pickup') {
  if (s.mode !== mode) {
    s.mode = mode
    delete s.zone
    delete s.branch
    delete s.address
    delete s.suggestion
  }
}
export function unsetOrder(s: State) {
  s.basket = []
  for (const k of [
    'venue',
    'approvedLimit',
    'extra',
    'alternative',
    'pendingAdd',
    'suggestion',
    'branch',
    'requestedQty',
  ] as const)
    delete s[k]
}
export function dropOffer(s: State) {
  delete s.pendingAdd
  delete s.approvedLimit
  delete s.extra
  delete s.alternative
}
export function limitWarning(s: State) {
  const total = subtotal(s.basket)
  if (s.budget === undefined) return
  const floor = shipping(total, s.mode, s.zone).floor
  const due = total + (s.budgetAll ? floor : 0)
  if (due <= s.budget || due <= (s.approvedLimit || 0)) return
  return due - s.budget
}
export function checkout(s: State, ms: number, id: string, prefix = '', confirm = false): Reply {
  const t = tr(s.lang),
    kk = s.lang === 'kk',
    now = localMinute(ms)
  const before = s.step
  const ask = (step: Step, msg: string, buttons: string[] = [], more: Partial<Message> = {}) => {
    s.step = step
    return say(s, [prefix, msg].filter(Boolean).join('\n'), buttons, more)
  }
  if (!s.basket.length || s.venue === undefined)
    return ask('start', t('Корзина пуста. Что подобрать?', 'Себет бос. Не таңдаймыз?'), [
      t('Обед на двоих', 'Екі адамға түскі ас'),
    ])
  const v = venues[s.venue],
    sum = subtotal(s.basket)
  if (s.basket.some((l) => item(l.id).venue !== s.venue || item(l.id).conflict))
    return escalate(s, 'Сверить меню', t('Нужно проверить позицию.', 'Мәзірді тексеру керек.'), ms, id)
  if (limitWarning(s)) {
    s.alternative = true
    return ask(
      'offer',
      t(
        `Сверх бюджета минимум ${money(limitWarning(s)!)}. Разрешите превышение или подобрать дешевле?`,
        `Бюджеттен кемі ${money(limitWarning(s)!)} артық. Артық сомаға келісесіз бе, әлде арзанырақ іздейік пе?`
      ),
      [t('Согласен на превышение', 'Артық сомаға келісемін'), t('Дешевле', 'Арзанырақ')],
      show(s.basket)
    )
  }
  if (!s.mode)
    return ask(
      'mode',
      t('Как получить заказ?', 'Қалай аласыз?', 'Қалай аласыз — доставка или самовывоз?'),
      [t('Доставка', 'Жеткізу'), t('Самовывоз', 'Өзім алып кетемін')]
    )
  if (s.mode === 'pickup' && v.branches.length > 1 && s.branch === undefined)
    return ask(
      'branch',
      t('В каком филиале заберёте?', 'Қай филиалдан аласыз?'),
      v.branches.map((b) => b.address)
    )
  if (s.mode === 'delivery' && !s.zone) {
    const tooSoon = s.time !== undefined && !validSlot(s.venue, now, s.mode, s.time, s.branch)
    const soon = displayTime(nextSlot(s.venue, now, s.mode, s.branch).time, now, kk)
    const warning = tooSoon
      ? t(
          'К этому времени не успеем. Нужно от 60 минут. Ближайшее время — ' + soon + '.\n',
          'Сұраған уақытқа үлгермейміз. Кемінде 60 минут керек. Ең ерте уақыт — ' + soon + '.\n'
        )
      : ''
    return ask(
      'zone',
      warning +
        deliveryText(s) +
        '\n' +
        t(
          'Куда везём — по городу или за город?',
          'Қала іші ме, қала сырты ма?',
          'Доставка — қала іші ме, қала сырты ма?'
        ),
      [t('По городу', 'Қала ішінде'), t('За город', 'Қала сыртында'), 'Нур-Сити', 'Келешек', 'Заречный']
    )
  }
  const mode = s.mode
  const closest = nextSlot(s.venue, now, mode, s.branch)
  const stamp = (a: number) => displayTime(a, now, kk)
  if (s.time !== undefined && !validSlot(s.venue, now, mode, s.time, s.branch)) {
    delete s.time
    s.suggestion = closest.time
    return ask(
      'time',
      t(
        `К этому времени не успеем. Нужно от ${delivery.min_minutes} минут с учётом графика. Ближайшее время — ${stamp(closest.time)}. Подойдёт?`,
        `Бұл уақытқа үлгермейміз. Кемінде ${delivery.min_minutes} минут керек. Ең жақын уақыт — ${stamp(closest.time)}. Жарай ма?`
      ),
      [t('Да', 'Иә'), t('Другое время', 'Басқа уақыт')]
    )
  }
  if (!s.declined && !s.disallowUpsell) {
    const add = extraFor(s)
    if (add) {
      s.extra = add.id
      const amount = sum + add.price_kzt
      const ship = shipping(amount, s.mode, s.zone),
        shippingNow = shipping(sum, s.mode, s.zone)
      const more =
        s.budget === undefined ? 0 : Math.max(0, amount + (s.budgetAll ? ship.floor : 0) - s.budget)
      const free =
        ship.free && !shippingNow.free ? t(' Доставка станет бесплатной.', ' Жеткізу тегін болады.') : ''
      const reason =
        s.venue === 2
          ? t(
              'В меню Friday не вижу отдельных напитков, салатов и десертов. Есть ещё ролл.',
              'Friday мәзірінде бөлек сусын, салат немесе десерт көрінбейді. Қосымша ролл бар.'
            )
          : null
      const previous = mode === 'delivery' ? deliveryText(s) : null
      const cost = more
        ? t(
            ` Это на ${money(more)} выше бюджета, только с вашего согласия.`,
            ` Бюджеттен ${money(more)} артық, тек келісіміңізбен.`
          )
        : ''
      const question = t(
        `Добавить «${add.name}» за ${money(add.price_kzt)}? За блюда получится ${money(amount)}.`,
        `«${add.name}» (${money(add.price_kzt)}) қосайын ба? Тағамдар ${money(amount)} болады.`
      )
      return ask('extras', [previous, reason, question + free + cost].filter(Boolean).join('\n'), [
        t('Да, добавить', 'Иә, қосыңыз'),
        t('Нет, спасибо', 'Жоқ, рақмет'),
      ])
    }
    s.declined = true
  }
  if (mode === 'delivery' && !s.address) {
    return ask(
      'address',
      t(
        'Какой вымышленный адрес использовать? Выберите пример. Настоящие адреса и телефоны не нужны.',
        'Қай ойдан шығарылған мекенжайды қолданамыз? Үлгіні таңдаңыз. Нақты мекенжай мен телефон қажет емес.'
      ),
      addresses[s.zone!]
    )
  }
  if (!s.time) {
    s.suggestion = closest.time
    return ask(
      'time',
      t(
        `На какое время? Ближайшее — ${stamp(closest.time)} по Актобе.`,
        `Қай уақытқа? Ең жақыны — Ақтөбе уақытымен ${stamp(closest.time)}.`
      ),
      [t('Ближайшее', 'Ең жақын уақыт'), stamp(closest.time)]
    )
  }
  if (!s.pay)
    return ask(
      'pay',
      t(
        'Какой способ оплаты указать? Это имитация, деньги не списываются.',
        'Қалай төлер едіңіз? Бұл сынақ, ақша алынбайды.'
      ),
      Object.values(payments).map((a) => a[kk ? 1 : 0])
    )
  if (!confirm || before !== 'review') {
    return ask('review', reviewText(s, now), [
      t('Подтверждаю заказ', 'Тапсырысты растаймын'),
      t('Показать корзину', 'Себетті көрсету'),
      t('Отменить заказ', 'Тапсырысты тоқтату'),
    ])
  }
  const { free, floor } = shipping(sum, mode, s.zone)
  const order: Order = {
    id,
    created: ms,
    restaurant: v.name,
    lines: cards(s.basket),
    subtotal: sum,
    free,
    deliveryFloor: floor,
    geo: {
      mode,
      zone: s.zone,
      address: s.address,
      time: s.time,
      pay: s.pay,
      branch: mode === 'pickup' ? (s.branch ?? 0) : undefined,
    },
    people: s.people,
    preferences: { avoid: s.avoid, spice: s.spice },
    channel: 'web',
    lang: s.lang,
    status: 'new',
    note: [
      s.spice === 'mild' ? 'Без острого' : s.spice === 'hot' ? 'Острое' : '',
      s.avoid?.length ? 'Проверить состав: ' + s.avoid.join(', ') : '',
      s.kids ? 'Дети: ' + s.kids : '',
    ]
      .filter(Boolean)
      .join(' · '),
  }
  s.order = id
  return ask(
    'done',
    t(
      `Тестовый заказ №${id} передан оператору. Время — ${stamp(s.time)}. Итоговую цену подтвердит оператор. Оплата не проводилась.`,
      `№${id} сынақ тапсырысы операторға жіберілді. Уақыты — ${stamp(s.time)}. Соңғы бағаны оператор растайды. Ақша алынған жоқ.`
    ),
    [t('Новый заказ', 'Жаңа тапсырыс')],
    { receipt: order }
  )
}
