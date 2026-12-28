import { menu, item, basketTotal as subtotal, money, merge } from './catalog'
import { tr } from './locale'
import { limitWarning, say, show, dropOffer, escalate } from './checkout'
import { buttons } from './offer'
import { matches, safe } from './recommend'
import type { Line, Reply, State } from './types'
import { readCounts } from './numbers'
import { parseTaste } from './language'
import { isOpen, localMinute, nextSlot, displayTime, validSlot } from './clock'
export function cartView(s: State, prefix = ''): Reply {
  const t = tr(s.lang)
  if (!s.basket.length) {
    s.step = 'start'
    delete s.venue
    return say(
      s,
      [prefix, t('Корзина пуста. Что подобрать?', 'Себет бос. Не таңдаймыз?')]
        .filter(Boolean)
        .join('\n'),
      [t('На двоих до 7 000 ₸', 'Екі адамға 7 000 ₸ дейін')]
    )
  }
  s.step = 'offer'
  return say(
    s,
    [prefix, t('Ваша корзина. Оформляем?', 'Себетіңіз. Рәсімдейік пе?')].filter(Boolean).join('\n'),
    buttons(s),
    show(s.basket)
  )
}
export type Action = { type: 'add' | 'remove' | 'less' | 'more' | 'select'; id: string; qty?: number }
export function changeCart(s: State, a: Action, ms: number, id: string, accept = false): Reply {
  const t = tr(s.lang),
    f = item(a.id),
    now = localMinute(ms),
    qty = a.qty ?? 1
  if (s.step === 'help')
    return say(
      s,
      t('До проверки оператором заказ приостановлен.', 'Оператор тексергенше тапсырыс тоқтатылды.'),
      [t('Новый заказ', 'Жаңа тапсырыс')]
    )
  if (s.step === 'done')
    return say(
      s,
      t('Заказ уже передан. Начните новый заказ.', 'Тапсырыс жіберілді. Жаңа тапсырыс бастаңыз.'),
      [t('Новый заказ', 'Жаңа тапсырыс')]
    )
  if (!Number.isInteger(qty) || qty < 1 || qty > 100)
    return say(s, t('Допустимо от 1 до 100 порций.', '1–100 порция таңдаңыз.'))
  const old = s.basket.find((l) => l.id === a.id)
  if (a.type === 'remove' || a.type === 'less') {
    if (!old) return cartView(s, t('Такой позиции в корзине нет.', 'Себетте бұл тағам жоқ.'))
    if (a.type === 'remove' || old.qty <= qty) s.basket = s.basket.filter((l) => l.id !== a.id)
    else old.qty -= qty
    if (s.basket.length && !s.basket.some((x) => item(x.id).venue === s.venue)) {
      s.venue = s.restaurant = item(s.basket[0].id).venue
      delete s.branch
    }
    dropOffer(s)
    delete s.parts
    return cartView(s, t('Убрал.', 'Алып тастадым.'))
  }
  if (
    s.venue !== undefined &&
    s.basket.length &&
    s.venue !== f.venue &&
    !s.basket.some((x) => item(x.id).venue === f.venue) &&
    a.type !== 'select'
  )
    return say(
      s,
      t(
        'Для общей корзины укажите оба блюда и ресторана в одном сообщении. Начать новый заказ?',
        'Екі тағам мен мейрамхананы бірге жазыңыз. Жаңа тапсырыс бастаймыз ба?'
      ),
      [t('Новый заказ', 'Жаңа тапсырыс'), t('Показать корзину', 'Себетті көрсету')]
    )
  if (f.conflict)
    return escalate(
      s,
      'Сверка · ' + f.name,
      t(
        'Название и описание расходятся. Уточню у оператора.',
        'Атауы сипаттамаға сәйкес емес. Оператор нақтылайды.'
      ),
      ms,
      id
    )
  if (!safe(f, { spice: s.spice === 'mild' ? 'mild' : undefined, avoid: s.avoid }))
    return cartView(
      s,
      t(
        'Не добавил, позиция может не подходить под ваши ограничения.',
        'Қоспадым, тағам шектеулеріңізге сай келмеуі мүмкін.'
      )
    )
  if (
    !(s.time && validSlot(f.venue, now, s.mode || 'pickup', s.time)) &&
    (!isOpen(f.venue, now) || nextSlot(f.venue, now, s.mode).time > now + 60)
  ) {
    const soon = nextSlot(f.venue, now, s.mode).time
    return say(
      s,
      t(
        `Сейчас ${f.restaurant} не успеет выполнить заказ. Ближайшее время — ${displayTime(soon, now)}. Укажите время заранее.`,
        `${f.restaurant} қазір үлгермейді. Ең жақын уақыт — ${displayTime(soon, now, true)}. Алдын ала уақытын көрсетіңіз.`
      ),
      [t('Другой ресторан', 'Басқа мейрамхана')]
    )
  }
  if ((a.type !== 'select' && (old?.qty || 0) + qty > 100) || (s.basket.length >= 20 && !old))
    return say(s, t('Достигнут предел демо-корзины.', 'Сынақ себетінің шегі асып кетті.'))
  const lines = a.type === 'select' ? [{ id: a.id, qty }] : merge(s.basket, { id: a.id, qty })
  const newSum = subtotal(lines)
  const more = limitWarning({ ...s, basket: lines })
  if (more && !accept) {
    s.pendingAdd = { id: a.id, qty, type: a.type === 'select' ? 'select' : 'add' }
    s.step = 'offer'
    return say(
      s,
      t(
        `С «${f.name}» за блюда выйдет ${money(newSum)}. Превышение бюджета — от ${money(more)}. Разрешите добавить?`,
        `«${f.name}» қосылса тағамдар ${money(newSum)} болады, кемі ${money(more)} артық. Қосайын ба?`
      ),
      [t('Да, добавить', 'Иә, қосыңыз'), t('Нет', 'Жоқ')]
    )
  }
  s.basket = lines
  delete s.parts
  if (a.type === 'select' || s.venue === undefined) s.venue = s.restaurant = f.venue
  delete s.pendingAdd
  if (accept && more) s.approvedLimit = (s.budget || 0) + more
  return cartView(s, t('Добавил в корзину.', 'Себетке қостым.'))
}
export function drinkIntent(s: State, text: string, ms: number, id: string): Reply | undefined {
  const t = tr(s.lang)
  if (/^(?:хочу )?еще что (?:то|нибудь)(?: на .+)?$/.test(text))
    return say(
      s,
      t(
        'Что добавить к заказу — напиток, салат или десерт?',
        'Тапсырысқа не қосайық — сусын, салат немесе десерт?'
      )
    )
  if (
    !/лимонад|мохито/.test(text) ||
    /убер|удал|исключ|отмен|без |не добав|алып таста|замени|вместо|другой ресторан/.test(text)
  )
    return
  const p = parseTaste(text)
  if (
    (p.restaurant !== undefined && p.restaurant !== s.venue) ||
    p.avoid.length ||
    !['mojito', 'limonade'].includes(p.dish || '')
  )
    return
  const drinks = menu.filter(
    (f) =>
      f.venue === s.venue &&
      f.kind === 'drink' &&
      matches(f, p.dish!) &&
      safe(f, { avoid: s.avoid, spice: s.spice === 'mild' ? 'mild' : undefined })
  )
  const selected = p.exact && item(p.exact)
  const f =
    drinks.find((f) => selected && f.title === selected.title) ??
    (p.dish === 'mojito' && (!selected || selected.title === 'мохито')
      ? drinks.find((f) => f.title === 'лимонад мохито')
      : undefined)
  if (!f) {
    if (!drinks.length || selected) return
    return say(
      s,
      t('Какой напиток добавить?', 'Қай сусынды қосайын?'),
      drinks.slice(0, 3).map((d) => t('Добавь ', 'Қосшы ') + d.name)
    )
  }
  const n = readCounts(text)
  const units = n.s.match(/(?:^| )(\d{1,3}) (?:лимонад|мохито|шт|порц|дана)/)
  // Individual glasses have a defined per-person quantity. Shared bottles still need clarification.
  const qty = units
    ? Number(units[1])
    : (n.qty ?? (f.volume_ml && f.volume_ml <= 500 ? n.people : undefined))
  if (qty !== undefined || !n.people || n.people === 1)
    return changeCart(s, { type: 'add', id: f.id, qty: qty ?? 1 }, ms, id)
  if (n.people > 100) return say(s, t('Укажите от 1 до 100 порций.', '1–100 порция таңдаңыз.'))
  const count = n.people
  s.step = 'offer'
  delete s.extra
  s.pendingDrink = { id: f.id, qty: count }
  const price = money(f.price_kzt)
  const base = subtotal(s.basket)
  const one = money(base + f.price_kzt)
  const total = money(base + count * f.price_kzt)
  const warning = limitWarning({ ...s, basket: merge(s.basket, { id: f.id, qty: 1 }) })
    ? t('Оба варианта выше бюджета.', 'Екі нұсқа да бюджеттен асады.')
    : ''
  return say(
    s,
    `${f.restaurant} · ${f.name} (${f.portion}) — ${price}.\n` +
      t(
        `С одной порцией заказ выйдет на ${one}, с ${count} — на ${total}. ${warning}\nОдну на всех или по одной каждому?`,
        `Бір порциямен тапсырыс ${one}, ${count} порциямен ${total} болады. ${warning}\nБәріне бір порция ма, әлде әр адамға біреуден бе?`
      ),
    [
      t('1 порция', '1 дана'),
      t(`${count} шт`, `${count} дана`),
      t('Оставить корзину', 'Себетті қалдыру'),
    ]
  )
}
export function cartIntent(s: State, text: string, ms: number, id: string): Reply | undefined {
  const t = tr(s.lang)
  const remove = /(?:убер|убрат|удал|исключи|отмени|алып таста|ошир|алмастыр)/.test(text)
  const add =
    /(?:добав|положи|хочу еще|еще (?:од|дв|[0-9])|косшы|косып|косын|тагы бир|тагы еки|тагы [0-9])/.test(
      text
    )
  if (!s.basket.length || (!remove && !add)) return
  const p = parseTaste(text)
  if (p.avoid.length || /не добав|не удал|не убир/.test(text)) return
  const n = readCounts(text)
  const index = /втор|екинши/.test(text)
    ? 1
    : /трет|ушинши/.test(text)
      ? 2
      : /перв|биринши/.test(text)
        ? 0
        : /послед|сонгы/.test(text)
          ? s.basket.length - 1
          : undefined
  const byName = (l: Line) =>
    p.exact
      ? item(l.id).title === item(p.exact).title
      : (!!p.dish && matches(item(l.id), p.dish)) || text.includes(item(l.id).title)
  const found =
    index !== undefined
      ? s.basket[index]
      : s.basket.find(byName) ||
        (!p.dish &&
        !p.exact &&
        /^(?:убери|удали|добавь|еще|тагы|косшы)(?: (?:одну|порцию|еше|еще|один|бир|еки|такую|тоже|же|два|две|\d+))*$/.test(
          text
        )
          ? s.basket.at(-1)
          : undefined)
  if (remove) {
    if (!found)
      return say(
        s,
        t('Какую позицию убрать?', 'Қай тағамды алып тастайын?'),
        s.basket.map((l) => t('Убери ', 'Алып таста ') + item(l.id).name)
      )
    return changeCart(
      s,
      { type: /одн|один|1 порц|бир /.test(text) ? 'less' : 'remove', id: found.id },
      ms,
      id
    )
  }
  const f = found
    ? item(found.id)
    : menu
        .filter(
          (f) =>
            f.venue === s.venue &&
            safe(f, { protein: p.protein, include: p.include }) &&
            (p.exact ? item(p.exact).title === f.title : p.dish && matches(f, p.dish))
        )
        .sort((a, b) => a.price_kzt - b.price_kzt)[0]
  if (!f) {
    const alt = menu.find(
      (f) => f.venue === s.venue && f.kind === 'drink' && safe(f, { avoid: s.avoid })
    )
    return say(
      s,
      t('Не нашёл эту позицию в выбранном ресторане.', 'Таңдалған мейрамханада ондай тағам таппадым.') +
        (alt ? ' ' + alt.name + ' · ' + money(alt.price_kzt) : ''),
      alt ? [t('Добавь ', 'Қосшы ') + alt.name] : buttons(s),
      { event: { topic: p.dish || 'Дополнение вне меню', missing: true } }
    )
  }
  return changeCart(
    s,
    {
      type: 'add',
      id: f.id,
      qty:
        n.qty ??
        (p.exact && f.serves === 1 ? n.people : undefined) ??
        (Number(n.s.match(/(?:еще|добавь|тагы) (\d{1,2})(?: |$)/)?.[1]) || 1),
    },
    ms,
    id
  )
}
