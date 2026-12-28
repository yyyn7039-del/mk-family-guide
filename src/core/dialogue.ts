import { balance, freight, commonSlot, groups } from './grouping'
import { paired } from './pairs'
import { initial, type Lang, type ModelHints, type Reply, type State, type Order } from './types'
import { merge, item, venues, delivery, norm, money, basketTotal as subtotal, menu } from './catalog'
import { isOpen, localMinute, nextSlot, displayTime } from './clock'
import { language, readGeo, readCounts, readTime } from './numbers'
import {
  allergy,
  canonical,
  impossible,
  parseTaste,
  stopWords,
  namedVenues,
  literalTitle,
} from './language'
import { addresses, deliveryText, tr } from './locale'
import { safe, matches, ranking, recommend } from './recommend'
import { checkout, consent, escalate, say, updateMode, limitWarning, show } from './checkout'
import { buttons, offer, mildText } from './offer'
import { cartIntent, cartView, changeCart, drinkIntent, type Action } from './cart'
import { inferLocal } from './classifier'
import { fromHistory, wantsHistory, wantsRepeat } from './history'
import { partsFor } from './pairs'

export type Input = { text?: string; lang?: Lang; action?: Action; hints?: ModelHints }
export const intro = (lang: Lang) =>
  lang === 'kk'
    ? ['Екі адамға 7 000 ₸ дейін', 'Бес адамға ет', 'Кофе мен десерт']
    : ['Азиатское на двоих до 7 000 ₸', 'Обед на компанию', 'Что-нибудь до 5 000 ₸']
const yes =
  /^(да(?: |$)|ок(?: |$)|окей|хорошо|давай(?:те)?(?: |$)|соглас|подойд[её]т|можно$|беру|оформ|хочу это|в корзину|продолжить|продолжаем|вперед|заверши|подтвержд|и[аә](?: |$)|жарайды|макул|аламын|аламыз|келисем|артык сомага|расимд|раста|тапсырысты раста|дуры[сз]|болад[ыі]|косыныз|тапсырыс берем)/i
const no =
  /^(нет|не надо|не нужно|не хочу|не добавляй|неа|отказыва|без добав|без доп|не добав|оставь так|пропуст|жок|коспа|кажет емес|керек емес|болмайды|артык емес|бас тарт)/i
const orderChange =
  /отмена$|отменить заказ|отмени заказ|сброс|очисти корзин|очистить корзин|начать заново|начнем заново|сначала$|заново$|новый заказ|забудь заказ|жана тапсырыс|кайта баст|тапсырысты токтат|басынан баст|бас тартамын|болдырмау/
const confirmText =
  /^(подтвердить|подтверждаю|подтверждаю заказ|заказ подтверждаю|да|да подтверждаю|да все верно|все верно|верно|отправить|отправляй|подтверди|да отправляй|и[аә]|растаймын|тапсырысты растаймын|растаймын тапсырысты|дұрыс|дурыс|и[аә] растаймын|жибер|ок)$/
const isQuestion =
  /сколько стоит|сколько стоят|цен[ау] |почем|ценник|бар ма|канша турад|бага[с]?ы|какая стоимость/
const addressTest = /(?:демо|тестов|вымышл|пример|ойдан|сына[кқ]|условн|учебн|тест )/
const privateInput =
  /\+?\d[\s()-]*(?:\d[\s()-]*){8,}|[\w.\-]+@[\w.\-]+\.\w+|(?:^| )(?:ул\.?|улица|проспект|мкр|микрорайон|квартира|кв\.?|дом|подъезд|кошеси|көшесі|үй)(?:\s+|(?=\d))[^ ]*/i
const isMenuRequest =
  /^(меню|скинь меню|выведи меню|покажите меню|покажи меню|что есть|что у вас есть|какое меню|мазир|мазирди корсет|не бар|где поесть)$/
export function sensitive(text: string) {
  return privateInput.test(text.toLowerCase()) && !addressTest.test(norm(text))
}
export function reply(
  previous: State,
  input: Input,
  ms = Date.now(),
  id = crypto.randomUUID().slice(0, 8).toUpperCase() as string,
  orders: Order[] = []
): Reply {
  const raw = input.text?.trim() || '',
    t = canonical(raw),
    now = localMinute(ms)
  let s = structuredClone(previous)
  s.lang = input.lang ?? language(raw, s.lang)
  const l = tr(s.lang)
  // A standalone new request must not silently inherit a party size or checkout details.
  const greetingRequest =
    /^(?:салем[а-я]*|салам[а-я]*|здравств[а-я]*|привет|добрый (?:вечер|день|утро)|доброе утро)(?: |$)/.test(
      t
    )
  const mealRequest =
    /(?:^| )(?:тагам[а-я]*|тамак[а-я]*|ас|бирдене|блюд[а-я]*|еда|еду|поесть|что нибудь|что то)(?: |$)/.test(
      t
    )
  // Parse a generic drink as a separate component, never as the requested main.
  const sideDrink = t.match(
    /(?:^| )(?:(?:и|плюс|жане|мен|пен) )?(?:(\d+|один|два|три|бир|еки|уш) )?((?:холодн[а-я]*|прохладн[а-я]*|салкын|суык) )?(?:напиток|напитка|напитков|сусындар|сусын)(?= |$)/
  )
  const foodText = sideDrink ? t.replace(sideDrink[0], ' ').trim() : t
  const combo =
    sideDrink &&
    !input.action &&
    !stopWords.test(t) &&
    !allergy.test(t) &&
    !sensitive(raw) &&
    !/(?:без|не надо|не нужен|кроме|керек емес) (?:холодн[а-я]* )?напит|сусын керек емес/.test(t) &&
    /(?:^| )(?:ед[ауые]|блюд[а-я]*|поесть|обед|ужин|тамак[а-я]*|тагам[а-я]*|ас|острое|неострое|ащы|что нибудь|бирдене)(?: |$)/.test(
      foodText
    )
  const independent =
    !!combo ||
    greetingRequest ||
    (mealRequest &&
      /(?:усын|тандап|тауып|аласыз|маган .*?(?:тамак|тагам)|тамак керек|тагам керек|можете предложить|подберите мне)/.test(
        t
      ))
  if (
    !input.action &&
    independent &&
    readCounts(raw).budget !== undefined &&
    !orderChange.test(t) &&
    !stopWords.test(t) &&
    !sensitive(raw) &&
    !allergy.test(t) &&
    !/как в прошл|откен жол|добав|косып|себет|корзин/.test(t) &&
    s.step !== 'help'
  ) {
    const old = s.previousCart ?? (s.basket.length && s.step !== 'done' ? s : undefined)
    s = initial(s.lang)
    if (old) {
      delete old.pendingSwitch
      delete old.pendingDrink
      delete old.pendingAdd
      delete old.second
      s.previousCart = old
    }
  }
  if (
    s.previousCart &&
    !input.action &&
    /^(?:корзина|показать корзину|себет|себетти корсету|оставить корзину|себетти калдыру)$/.test(t)
  )
    return cartView(s.previousCart)
  const candidate = s.pendingSwitch
  const drink = s.pendingDrink
  const second = s.second
  delete s.second
  if (
    !input.action &&
    second &&
    s.step === 'offer' &&
    /^(?:выбрать |беру |давай )?(?:вариант 2|2 вариант|второй вариант|второй|2 нусканы тандау|екинши нуска)$/.test(
      t
    )
  ) {
    s.basket = second
    if (limitWarning(s) || commonSlot(s, now, s.time).time !== (s.time ?? now + 60))
      return cartView(
        { ...s, basket: previous.basket },
        l('Условия изменились. Сохранил корзину.', 'Шарттар өзгерді. Себет сақталды.')
      )
    return cartView(s, balance(s))
  }
  delete s.pendingSwitch
  delete s.pendingDrink
  if (!input.action && (candidate || drink)) {
    if (
      /^(нет|нет спасибо|оставить корзину|оставь как есть|не надо|не меняй|жок|себетти калдыру)$/.test(t)
    )
      return cartView(s, l('Корзину не меняю.', 'Себет өзгермейді.'))
    const correction = readCounts(t).s.match(/^(?:на |для )?([1-9]\d?|100)(?: шт| порций| дана)?$/)
    if (candidate && correction && candidate.basket.length === 1) {
      candidate.basket[0].qty = Number(correction[1])
      candidate.requestedQty = Number(correction[1])
      delete candidate.approvedLimit
      return switchPrompt(s, candidate)
    }
    if (
      candidate &&
      /^(да|да сменить|сменить ресторан|согласен|ок|иа|ия|ауыстыру|иа ауыстыру)$/.test(t)
    ) {
      if (
        commonSlot(candidate, now, candidate.time).time !==
        (candidate.time ?? now + delivery.min_minutes)
      )
        return cartView(
          s,
          l(
            'К этому времени новый ресторан не успеет. Корзину сохранил.',
            'Жаңа мейрамхана үлгермейді. Себет сақталды.'
          )
        )
      candidate.lang = s.lang
      const over = limitWarning(candidate)
      if (over) {
        candidate.alternative = true
        return say(
          candidate,
          l(
            `Выше бюджета на ${money(over)}. Согласны на превышение?`,
            `Бюджеттен ${money(over)} артық. Келісесіз бе?`
          ),
          [
            l('Согласен на превышение', 'Артық сомаға келісемін'),
            l('Изменить бюджет', 'Бюджетті өзгерту'),
          ],
          show(candidate.basket)
        )
      }
      return cartView(candidate)
    }
    if (drink) {
      if (/^(?:одну на всех|на всех одну|одну на четверых|биреуин|барине биреу)$/.test(t))
        return changeCart(s, { type: 'add', id: drink.id, qty: 1 }, ms, id)
      if (
        /^(?:по одной|по одному|по одной каждому|каждому по одной|каждому|ар адамга биреуден)$/.test(t)
      )
        return changeCart(s, { type: 'add', id: drink.id, qty: drink.qty }, ms, id)
      const qty = readCounts(t).s.match(/^(\d{1,3})(?: л| литр[а-я]*| шт| порци[а-я]*| дана| на всех)?$/)
      if (qty) return changeCart(s, { type: 'add', id: drink.id, qty: Number(qty[1]) }, ms, id)
      if (/^(да|иа|ия)$/.test(t))
        return drinkIntent(s, item(drink.id).title + ' на ' + drink.qty, ms, id) ?? cartView(s)
    }
  }
  if (
    !input.action &&
    !candidate &&
    s.step === 'offer' &&
    s.basket.length === 1 &&
    /^[1-9]\d?$/.test(t)
  ) {
    const next = structuredClone(s)
    next.basket[0].qty = Number(t)
    next.requestedQty = Number(t)
    delete next.approvedLimit
    if (limitWarning(next)) return switchPrompt(s, next)
    next.alternative = false
    return cartView(next)
  }
  const before = s.venue
  const current =
    s.basket.length && before !== undefined && s.step !== 'done' ? structuredClone(s) : undefined
  if (combo && !input.action) {
    const qty = Number(readCounts(sideDrink[1] || '1').s)
    if (!Number.isInteger(qty) || qty < 1 || qty > 100)
      return say(s, l('Сколько напитков нужно?', 'Неше сусын керек?'), [])
    s.mealDrink = { qty, cold: !!sideDrink[2] }
  }
  const result = processTurn(s, input, ms, id, orders, raw, combo ? foodText : t, now)
  if (
    result.state.previousCart &&
    result.state.basket.length &&
    result.state.venue !== undefined &&
    !result.message.ticket
  ) {
    const old = result.state.previousCart
    delete result.state.previousCart
    old.lang = result.state.lang
    return switchPrompt(old, result.state, result.message.event)
  }
  const target = result.state.venue
  if (
    !current ||
    (result.state.basket.length < current.basket.length &&
      result.state.basket.every((x) => current.basket.some((y) => x.id === y.id && x.qty <= y.qty)) &&
      !result.message.text.includes('частичный вариант')) ||
    target === undefined ||
    (target === before &&
      groups(result.state.basket)
        .map((x) => x.v)
        .sort()
        .join() ===
        groups(current.basket)
          .map((x) => x.v)
          .sort()
          .join() &&
      !/частичный вариант|Ішінара/.test(result.message.text)) ||
    !result.state.basket.length ||
    result.message.ticket
  )
    return result
  if (result.state.budget !== undefined && readCounts(t).budget !== undefined) {
    current.budget = result.state.budget
    current.budgetPerHead = result.state.budgetPerHead
    delete current.approvedLimit
  }
  return switchPrompt(current, result.state, result.message.event)
}
function switchPrompt(current: State, next: State, event?: Reply['message']['event']) {
  const before = current.venue!,
    target = next.venue!,
    l = tr(current.lang)
  const over = limitWarning(next)
  const partial =
    event?.missing && next.basket.length === 1 && !over
      ? l('Набор целиком не найден. ', 'Толық жинақ табылмады. ')
      : ''
  const warning = over
    ? l('Выше бюджета на ' + money(over) + '. ', 'Бюджеттен ' + money(over) + ' артық. ')
    : ''
  // Keep the current cart authoritative until the guest agrees to replace it.
  current.step = 'offer'
  delete current.pendingAdd
  delete current.extra
  current.pendingSwitch = next
  next.restaurant = target
  const from = venues[before!].name,
    to = venues[target].name
  return say(
    current,
    (next.mealDrink
      ? l('Блюдо и напиток из одного ресторана. ', 'Тағам мен сусын бір мейрамханадан. ')
      : '') +
      partial +
      warning +
      (before === target
        ? l('Заменить текущую корзину этим вариантом?', 'Себетті осы нұсқаға ауыстырайын ба?')
        : l(
            `В корзине заказ из ${from}. Заменить его заказом из ${to}? Прежние позиции будут убраны.`,
            `Себетте ${from} тапсырысы бар. Оны ${to} тапсырысына ауыстырайын ба? Бұрынғы тағамдар алынады.`
          )),
    [l('Да, сменить', 'Иә, ауыстыру'), l('Оставить корзину', 'Себетті қалдыру')],
    { ...show(next.basket), event }
  )
}

function processTurn(
  s: State,
  input: Input,
  ms: number,
  id: string,
  orders: Order[],
  raw: string,
  t: string,
  now: number
): Reply {
  const l = tr(s.lang)
  const answer = (msg: string, options: string[] = []) => say(s, msg, options)
  const reset = () => initial(s.lang)
  const greeting = (st: State, changed = false) =>
    say(
      st,
      changed
        ? l('Начнём заново. Что хотите попробовать?', 'Қайта бастайық. Не жегіңіз келеді?')
        : l(
            'Здравствуйте! Подберу блюда в восьми ресторанах MK Family. Чего хочется сегодня?',
            'Сәлем! MK Family желісінің сегіз мейрамханасынан тағам ұсынамын. Не жегіңіз келеді?',
            'Сәлем! Что хочется попробовать сегодня?'
          ),
      intro(st.lang)
    )
  if (input.action) return changeCart(s, input.action, ms, id)
  if (!t)
    return answer(l('Напишите, что хотите попробовать.', 'Не жегіңіз келетінін жазыңыз.'), intro(s.lang))
  if (orderChange.test(t)) return greeting(reset(), true)
  if (stopWords.test(t) || /(\d+\s*%|<script|<iframe|javascript:|system:)/i.test(raw))
    return answer(
      l(
        'Скидки не назначаю и цены не меняю. Могу подобрать блюда из меню под ваш бюджет. На какую сумму ориентироваться?',
        'Бағаны өзгерте алмаймын, жеңілдік бермеймін. Мәзірден бюджетіңізге сай таңдаймын. Бюджетіңіз қанша?'
      ),
      s.basket.length ? buttons(s) : intro(s.lang)
    )
  if (sensitive(raw) && s.step !== 'branch' && s.step !== 'address')
    return answer(
      l(
        'Это демо. Не пишите реальные адреса, имена или телефоны. При оформлении выберем вымышленный адрес.',
        'Бұл демо. Нақты мекенжай, есім немесе телефон жазбаңыз. Сынақ мекенжайын кейін таңдаймыз.'
      )
    )
  if (allergy.test(t)) {
    const categories = Object.entries({
      орехи: /орех|жангак|арахис/,
      молоко: /молок|лактоз|сут|молоч/,
      рыба: /рыб|балык/,
      глютен: /глютен/,
      яйца: /яйц|жумыртка/,
    })
      .filter(([, rx]) => rx.test(t))
      .map(([k]) => k)
    return escalate(
      s,
      'Уточнение у кухни' + (categories.length ? ' · ' + categories.join(', ') : ''),
      l(
        'В меню указан неполный состав. Не могу гарантировать отсутствие аллергена или следов в соусах. До проверки кухни заказ не оформляю.',
        'Мәзірде толық құрам жоқ. Аллерген немесе оның ізі жоқ деп кепілдік бере алмаймын. Асүй тексермейінше тапсырыс рәсімделмейді.'
      ),
      ms,
      id
    )
  }
  if (
    /^(оператор|менеджер)|позови оператора|свяжи с оператором|хочу с человек|операторга|позовите оператора/.test(
      t
    )
  )
    return escalate(
      s,
      'Нужна помощь оператора',
      l('Запрос зарегистрирован.', 'Өтініш тіркелді.'),
      ms,
      id
    )
  if (s.step === 'help')
    return answer(
      l(
        'Запрос у оператора. Для другого заказа начните новый диалог.',
        'Сұрақ операторда. Басқа тапсырыс үшін жаңа диалог бастаңыз.'
      ),
      [l('Новый заказ', 'Жаңа тапсырыс')]
    )
  if (wantsRepeat.test(t) || wantsHistory.test(t)) return fromHistory(s, raw, t, orders, ms, id)
  if (
    s.step === 'done' &&
    (yes.test(t) || no.test(t) || /статус|где заказ|мой заказ|отправ|тапсырыс кайда/.test(t))
  )
    return answer(
      l('Заказ №', 'Тапсырыс №') +
        s.order +
        l(' уже передан. Повторно не отправляю.', ' жіберілді. Қайта жібермеймін.'),
      [l('Новый заказ', 'Жаңа тапсырыс')]
    )
  if (s.step === 'done') s = reset()
  if (
    /^(привет|здравствуй[а-я]*|салем[а-я]*|салам|саламатсыз ба|добрый (день|вечер)|доброе утро|(?:ас+)?салам ?а?лейк[уы]м|ассалаумагалейкум|хай|start|ку|hello|прив)[ ]?(бот|друг|брат|бе|ба)?$/.test(
      t
    )
  ) {
    if (!s.basket.length) return greeting(s)
    // A later "yes" must not confirm an earlier order or a pending upsell.
    s.step = 'offer'
    delete s.pendingAdd
    delete s.extra
    return answer(
      l(
        'Здравствуйте! У вас сохранилась корзина. Начать новый заказ или показать корзину?',
        'Сәлем! Өткен жолғы себетіңіз сақталған. Жаңа тапсырыс бастаймыз ба, әлде себетті көрсетейін бе?',
        'Сәлем! У вас сохранилась корзина. Начать новый заказ или показать корзину?'
      ),
      [l('Новый заказ', 'Жаңа тапсырыс'), l('Показать корзину', 'Себетті көрсету')]
    )
  }
  if (/^(рахмет|спасибо|ракмет|благодарю)$/.test(t))
    return answer(l('Всегда пожалуйста!', 'Оқасы жоқ!'), s.basket.length ? buttons(s) : intro(s.lang))
  if (
    /^(корзина|моя корзина|покажи корзин[ау]|показать корзин[ау]|покажи заказ|что в корзине|себет|себетти корсет[у]?|итого|сколько с меня)$/.test(
      t
    )
  )
    return cartView(s)
  if (/^(на казахском|казакша|казакша жаз|на русском|по русски|орысша)$/.test(t)) {
    if (s.basket.length && s.step !== 'offer') return checkout(s, ms, id)
    return s.basket.length ? cartView(s) : greeting(s)
  }
  const menuUrl = 'https://yyyn7039-del.github.io/mk-family-guide/#menu'
  const venueList =
    /^(?:(?:а|и|так|какие|какой|каких|еще|другие|есть|у вас|у тебя|покажи|покажите|перечисли|список|все|доступные|открытые|сейчас|кандай|тагы|баска|кай|кайсы|сизде|сенде) )*(?:ресторан(?:ы|ов|дар|лары|лар)?|заведения|заведений|кафе|мейрамхана(?:лар)?)(?: (?:есть|еще|у вас|в группе|име[юе]+(?:тся|тца|тса|ца)|доступны|открыты|сейчас|работают|бар|ашык|таг[ыи]|бар ма|пожалуйста))*$/.test(
      t
    )
  if (venueList) {
    const others = /еще|другие|баска|тагы/.test(t) && s.venue !== undefined
    const open = venues.filter((_, i) => isOpen(i, now) && (!others || i !== s.venue))
    const text = open.length
      ? l(others ? 'Ещё открыты: ' : 'Сейчас открыты: ', others ? 'Тағы ашық: ' : 'Қазір ашық: ') +
        open.map((v) => v.name).join(', ') +
        '.'
      : l(
          others ? 'Других открытых ресторанов сейчас нет.' : 'Сейчас все рестораны закрыты.',
          others ? 'Басқа ашық мейрамхана жоқ.' : 'Қазір барлық мейрамхана жабық.'
        )
    return answer(
      text + '\n' + menuUrl,
      s.basket.length
        ? [
            l('Показать корзину', 'Себетті көрсету'),
            s.budget && subtotal(s.basket) > s.budget
              ? l('Блюда в других ресторанах', 'Басқа мейрамханаларда тағамдар')
              : l('Другой ресторан', 'Басқа мейрамхана'),
          ]
        : intro(s.lang)
    )
  }
  if (
    isMenuRequest.test(t) ||
    /^(?:(?:можно|мне|скиньте|скинь|дайте|дай|пришли|ссылку|на|ваше|пожалуйста|полное|покажи|хочу|посмотреть|отправь|отправьте) )*(?:меню|менб|мазирди|мазир)(?: пожалуйста| жибер| жиберинши)?$/.test(
      t
    )
  ) {
    const open = venues.filter((_, i) => isOpen(i, now))
    return answer(
      menuUrl +
        '\n' +
        (open.length
          ? l('Сейчас открыты ', 'Қазір ашық ') +
            open.map((r) => r.name).join(', ') +
            '. ' +
            l('Какую кухню хотите?', 'Қандай асхананы қалайсыз?')
          : l(
              'Сейчас все рестораны закрыты. Помогу выбрать на утро.',
              'Қазір барлық мейрамхана жабық. Таңертеңге таңдайық.'
            )),
      intro(s.lang)
    )
  }
  if (
    /доставляете|доставите ли|жеткизесиз бе|жеткизесиндер м[ае]|стоимость доставки|сколько (?:будет |стоит )?доставк|условия достав|доставка (?:сколько|платн|бесплатн)|жеткизу канша|тегин жеткизу|куда доставляете/.test(
      t
    )
  ) {
    const zone = readGeo(t).zone || s.zone
    return answer(
      (zone === 'suburb' ? l('Это зона за городом. ', 'Бұл қала сырты. ') : '') +
        deliveryText({ ...s, mode: 'delivery', zone }),
      s.basket.length ? [l('Доставка', 'Жеткізу'), l('Самовывоз', 'Өзім алып кетемін')] : intro(s.lang)
    )
  }
  const ven = namedVenues(t)[0] ?? s.venue ?? s.restaurant
  if (
    /открыт|закрыт|работает ли|до скольки работает|часы работ|режим работ|график|до скольк|адрес (?:ресторана|кафе)|кайда орналас|кашан аш|где наход|где находит|жумыс уакыт/.test(
      t
    )
  ) {
    const rows = venues.flatMap((v, i) =>
      ven !== undefined && ven !== i
        ? []
        : v.branches.map(
            (b, j) =>
              v.name +
              ' · ' +
              b.address +
              ' · ' +
              b.opens +
              '–' +
              b.closes +
              ' · ' +
              (isOpen(i, now, j) ? l('открыто', 'ашық') : l('закрыто', 'жабық'))
          )
    )
    return answer(rows.join('\n'), s.basket.length ? buttons(s) : intro(s.lang))
  }
  if (
    ven !== undefined &&
    /(?:^| )(?:меню|ассортимент|мазир|что есть|не бар)(?: |$)/.test(t) &&
    !parseTaste(t).dish
  ) {
    const restaurant = venues[ven]
    const rows = menu.filter((f) => f.venue === ven && safe(f, { avoid: s.avoid, spice: s.spice }))
    const sample = rows
      .filter((f, index) => rows.findIndex((b) => b.category === f.category) === index)
      .slice(0, 4)
    const time = !isOpen(ven, now)
      ? l('Сейчас закрыто. Ближайшее время — ', 'Қазір жабық. Ең ерте уақыт — ') +
        displayTime(nextSlot(ven, now, s.mode).time, now, s.lang === 'kk') +
        '.\n'
      : ''
    const current = sample.map((f) => f.name + ' · ' + money(f.price_kzt)).join('\n')
    return answer(
      time +
        restaurant.name +
        ' · ' +
        menuUrl +
        '\n' +
        l('Примеры из меню', 'Мәзірден мысалдар') +
        '\n' +
        current +
        '\n' +
        l(
          'Откройте полное меню через кнопку книги или выберите блюдо.',
          'Кітап түймесімен мәзірді ашыңыз немесе тағам таңдаңыз.'
        ),
      sample.slice(0, 2).map((f) => l('Хочу ', 'Маған ') + f.name + ' · ' + restaurant.name)
    )
  }
  if (/(?:столик|стол ).*(?:брон|резерв)|(?:брон|резерв).*стол|устел брон/.test(t))
    return answer(
      l(
        'Бронировать столики не могу. Могу подобрать заказ навынос или с доставкой.',
        'Үстел брондай алмаймын. Алып кетуге немесе жеткізуге тағам таңдаймын.'
      ),
      intro(s.lang)
    )
  const isYes = yes.test(t),
    isNo = no.test(t)
  if (s.pendingAdd) {
    const pending = s.pendingAdd
    delete s.pendingAdd
    if (isYes) return changeCart(s, { ...pending, type: pending.type || 'add' }, ms, id, true)
    if (isNo) return cartView(s, l('Не добавляю.', 'Қоспаймын.'))
  }
  if (s.step === 'review' && confirmText.test(t)) return checkout(s, ms, id, '', true)
  if (s.step === 'review' && isNo) return cartView(s, l('Заказ не отправлен.', 'Тапсырыс жіберілмеді.'))
  if (s.step === 'extras' && s.extra && (isNo || isYes || /пропустить|без этого/.test(t))) {
    const extra = item(s.extra)
    s.declined = true
    delete s.extra
    if (isYes && !isNo) {
      s.basket = merge(s.basket, { id: extra.id, qty: 1 })
      const sum = subtotal(s.basket)
      s.approvedLimit = sum + (s.budgetAll ? freight(s).floor : 0)
      return checkout(s, ms, id, l('Добавил. Блюда — ', 'Қостым. Тағамдар — ') + money(sum) + '.')
    }
    if (
      /^(нет|нет спасибо|не надо|не нужно|не хочу|неа|без добавок|оставь так|кажет емес|жок|жок ракмет|жок рахмет|пропустить|коспа|без этого|керек емес|нет не надо|не добавляй|отказываюсь)$/.test(
        t
      )
    )
      return checkout(s, ms, id, l('Хорошо, оставляю как есть.', 'Жақсы, өзгертпеймін.'))
  }
  if (s.step === 'branch' && s.venue !== undefined) {
    const branch = venues[s.venue].branches.findIndex(
      (b) => t.includes(norm(b.address)) || t.includes(b.address.includes('52') ? '52' : '67')
    )
    if (branch >= 0) {
      s.branch = branch
      return checkout(s, ms, id)
    }
  }
  if (s.step === 'address' && s.zone) {
    const all = Object.values(addresses).flat()
    const match = all.find((a) => norm(a) === t)
    if (
      match ||
      addressTest.test(t) ||
      privateInput.test(raw) ||
      (/\d/.test(t) && !/:/.test(raw) && !readGeo(t).pay && !/бюджет|порц|тг|тенге/.test(t))
    ) {
      const zone = readGeo(t).zone ?? s.zone
      s.zone = zone
      s.address = match || addresses[zone][0]
      return checkout(
        s,
        ms,
        id,
        !match
          ? l('Для демо заменил адрес на вымышленный — ', 'Демо үшін мекенжайды үлгіге ауыстырдым — ') +
              s.address +
              '.'
          : ''
      )
    }
  }
  const questionComposition =
    /состав|ингредиент|из чего|что (?:там|входит|внутри)|курамы|неден|содержит|есть ли (?:молоко|орех|арахис)|бар ма.*сут/.test(
      t
    )
  if (questionComposition) {
    const parsed = parseTaste(t)
    const lines = parsed.exact ? [{ id: parsed.exact, qty: 1 }] : s.basket
    if (!lines.length) return answer(l('О каком блюде рассказать?', 'Қай тағам туралы білгіңіз келеді?'))
    if (
      lines.some((x) => item(x.id).conflict || item(x.id).missing) ||
      /орех|арахис|сут |молоко|глютен/.test(t)
    )
      return escalate(
        s,
        'Проверка состава',
        l(
          'Полного достоверного состава нет. Гарантировать отсутствие ингредиента нельзя.',
          'Толық сенімді құрамы жоқ. Құрамында жоқ деп кепілдік бере алмаймын.'
        ),
        ms,
        id
      )
    return answer(
      lines
        .slice(0, 3)
        .map((x) => {
          const f = item(x.id)
          return f.name + ' — ' + (f.composition || f.description).slice(0, 280)
        })
        .join('\n') +
        '\n' +
        l(
          'Это неполный состав из меню. По ограничениям уточните у оператора.',
          'Мәзірдегі құрам толық емес. Шектеулерді оператордан нақтылаңыз.'
        ),
      [l('Оператор', 'Оператор'), ...buttons(s).slice(0, 1)]
    )
  }
  if (
    s.basket.length &&
    /^(?:а )?(?:это |они |оба |там )?(?:точно )?(?:острое|острые|острый|ащы ма|ащы|остро ли|насколько острое)$/.test(
      t
    ) &&
    raw.includes('?')
  )
    return answer(mildText(s, s.basket), buttons(s))
  if (s.basket.length && !impossible(t)) {
    if (!isQuestion.test(t)) {
      const drink = drinkIntent(s, t, ms, id)
      if (drink) return drink
    }
    const edit = cartIntent(s, t, ms, id)
    if (edit) return edit
  }
  if (
    s.basket.length &&
    /^(?:поменяй|изменить|сменить|другая|другое|баска) (?:время|уакыт|адрес|оплату|способ оплаты|способ получения|доставку)$/.test(
      t
    )
  ) {
    if (/время|уакыт/.test(t)) delete s.time
    else if (/адрес/.test(t)) delete s.address
    else if (/оплат/.test(t)) delete s.pay
    else delete s.mode
    return checkout(s, ms, id)
  }
  if (/^(изменить бюджет|бюджетти озгерту|новый бюджет)$/.test(t)) {
    s.step = 'budget'
    return answer(l('Какой теперь общий бюджет?', 'Жалпы бюджет қанша?'))
  }
  const times = readTime(raw, now, s.step === 'time'),
    geo = readGeo(t)
  if (times.invalid)
    return answer(
      l(
        'Такое время недоступно. Укажите время в формате 19:30.',
        'Бұл уақыт қолжетімсіз. 19:30 форматында жазыңыз.'
      ),
      [l('Ближайшее', 'Ең жақын уақыт')]
    )
  if (geo.mode) updateMode(s, geo.mode)
  if (geo.zone && s.mode !== 'pickup') {
    if (geo.zone !== s.zone) delete s.address
    s.zone = geo.zone
    if (!s.mode) s.mode = 'delivery'
  }
  if (geo.pay) s.pay = geo.pay
  if (times.time !== undefined) {
    s.time = times.time
    delete s.suggestion
  }
  if (times.asap || /ен жакын уакыт/.test(t) || (s.step === 'time' && isYes)) {
    if (s.venue !== undefined) s.time = commonSlot(s, now).time
    delete s.suggestion
  }
  if (s.step === 'time' && isNo)
    return answer(l('На какое время перенести?', 'Қай уақытқа ауыстырайық?'))
  if (s.step === 'offer' && s.alternative && isYes) {
    const sum = subtotal(s.basket)
    s.approvedLimit = sum + (s.budgetAll ? freight(s).floor : 0)
    s.alternative = false
    return checkout(s, ms, id)
  }
  if (s.step === 'offer' && isNo && /^(нет|не хочу|жок|не надо|нет спасибо)$/.test(t))
    return answer(l('Хорошо. Что изменить в подборке?', 'Жақсы. Нені өзгертеміз?'), [
      l('Подешевле', 'Арзанырақ'),
      l('Другой ресторан', 'Басқа мейрамхана'),
      l('Новый заказ', 'Жаңа тапсырыс'),
    ])
  const literal = literalTitle(t, namedVenues(t)[0])
  const parts = literal ? undefined : partsFor(raw.toLowerCase().replace(/және/g, 'жане'))
  const counts = readCounts(literal ? '' : raw, s.step, s.people)
  // Preserve decimals and times from the raw text, but read units from corrected menu names too.
  if (!literal && counts.qty === undefined && t !== norm(raw)) counts.qty = readCounts(t).qty
  if (
    (counts.people !== undefined && (counts.people < 1 || counts.people > 100)) ||
    (counts.qty !== undefined && counts.qty < 1)
  )
    return answer(
      l(
        'В демо можно выбрать от 1 до 100 человек. Сколько вас?',
        'Демода 1–100 адам таңдауға болады. Неше адамсыздар?'
      )
    )
  if (
    counts.budget !== undefined &&
    (!Number.isSafeInteger(counts.budget) ||
      counts.budget > 100000000 ||
      /(?:до|бюджет)\s*-\s*\d/.test(raw))
  )
    return answer(
      l(
        'Укажите общий бюджет в тенге без отрицательных чисел.',
        'Бюджетті теңгемен оң санмен көрсетіңіз.'
      )
    )
  const changeVenue =
    /друг(?:ой|ого|ие|их|ом|им) ресторан|другое место|баска мейрамхана|смени ресторан/.test(t)
  const another =
    /другой вариант|еще вариант|что еще|что то другое|другое блюдо|еще что|баска нуска|таг[ыи] не|замени|поменяй набор/.test(
      t
    )
  const hasGeo =
    geo.mode || geo.zone || geo.pay || times.time !== undefined || times.asap || /ен жакын уакыт/.test(t)
  const parsed = parseTaste(t)
  const local =
    !parsed.dish &&
    !parsed.exact &&
    !parsed.cuisine &&
    !parsed.mood &&
    !parsed.names.length &&
    !hasGeo &&
    !another &&
    !changeVenue &&
    !isYes &&
    !isNo &&
    !parsed.spice &&
    !parsed.cheap
      ? inferLocal(t)
      : {}
  const hints = { ...local, ...input.hints }
  const p = parseTaste(t, hints)
  const availability =
    !counts.people &&
    !counts.qty &&
    !counts.budget &&
    /^(?:а )?(?:у вас )?есть (?:ли )?хачапури|^хачапури (?:у вас )?есть/.test(t)
  if (literal) {
    delete p.protein
    p.include = []
  }
  if (
    literal &&
    p.restaurant === undefined &&
    p.dish &&
    ['plov', 'syrniki', 'kuyrdak', 'borsch', 'ayran', 'shubat', 'nuggets', 'baursak', 'rice'].includes(
      p.dish
    ) &&
    !isQuestion.test(t)
  )
    delete p.exact
  if (
    p.exact &&
    !item(p.exact).title.includes(' ') &&
    (p.restaurant ?? s.venue) !== undefined &&
    item(p.exact).venue !== (p.restaurant ?? s.venue) &&
    p.dish &&
    !literal
  )
    delete p.exact
  if (
    p.exact?.length &&
    p.restaurant === undefined &&
    /^(?:суп|плов|чай|вода|кофе)$/.test(item(p.exact).title) &&
    !isQuestion.test(t)
  )
    delete p.exact
  if (s.step === 'extras' && (hasGeo || /продолжить|пропусти|дальше/.test(t))) {
    s.declined = true
    delete s.extra
  }
  const miss = impossible(t) || (p.names.length > 1 ? 'multi' : '')
  if (miss === 'multi') {
    const fragments = raw
      .toLowerCase()
      .split(/\s+(?:и|плюс|және|жане|мен|пен)\s+|[,;+]/)
      .map(canonical)
    const set: State = {
      ...initial(s.lang),
      budget: counts.budget ?? s.budget,
      people: counts.people,
      avoid: [...(s.avoid || []), ...p.avoid],
      spice: p.spice ?? s.spice,
      mode: geo.mode ?? (geo.zone ? 'delivery' : s.mode),
      zone: geo.zone ?? s.zone,
      time: times.time ?? s.time,
      pay: geo.pay ?? s.pay,
      budgetAll: s.budgetAll || /с доставкой|включая доставку/.test(t),
    }
    const fail = () =>
      answer(
        l(
          'Не нашёл точного сочетания. Назовите по блюду для каждого ресторана. Корзину не меняю.',
          'Әр мейрамханадан бір тағамды атаңыз. Себет өзгермейді.'
        ),
        [l('Меню', 'Мәзір')]
      )
    if (fragments.length !== p.names.length || fragments.length > 3) return fail()
    for (const fragment of fragments) {
      const a = parseTaste(fragment),
        v = a.restaurant,
        n = readCounts(fragment)
      if (a.names.length !== 1 || v === undefined || (!a.dish && !a.exact) || impossible(fragment))
        return fail()
      const exact = a.exact && (!a.dish || item(a.exact).title.includes(' ')) ? a.exact : undefined
      const qty =
        n.qty ?? Number(fragment.match(/^(?:хочу )?(\d+) (?!адам|чел|гост|тенге|тг)/)?.[1] ?? 1)
      if (!Number.isInteger(qty) || qty < 1 || qty > 100) return fail()
      const pick = paired(
        [{ exact, qty, dish: a.dish, include: a.include, protein: a.protein }],
        { ...set, restaurant: v },
        now
      )
      if (!pick || pick.venue !== v || pick.lines.some((x) => item(x.id).conflict)) {
        const alt = menu
          .filter(
            (f) =>
              f.venue === v &&
              safe(f, set) &&
              matches(f, a.dish === 'cake' ? 'cheesecake' : 'dessert') &&
              !f.conflict
          )
          .sort((a, b) => a.price_kzt - b.price_kzt)[0]
        if (!alt || !isOpen(v, now)) return fail()
        return answer(
          l(
            'В ' + venues[v].name + ' точного совпадения нет. Возможная замена — ',
            'Мына мейрамханада нақты сәйкестік жоқ. Балама — '
          ) +
            alt.name +
            ' · ' +
            money(alt.price_kzt) +
            l(
              '. Корзину не меняю. Укажите замену в общем запросе.',
              '. Себет өзгермеді. Жаңа таңдауды бірге жазыңыз.'
            )
        )
      }
      set.basket.push(...pick.lines)
    }
    const gs = groups(set.basket)
    if (gs.length !== fragments.length) return fail()
    set.venue = gs.find((g) => venues[g.v].branches.length > 1)?.v ?? gs[0].v
    const soon = commonSlot(set, now).time
    if (
      (set.time !== undefined && set.time > now + 10080) ||
      commonSlot(set, now, set.time).time !== (set.time ?? now + 60)
    ) {
      return answer(
        l('Вместе можно заказать с ', 'Бірге тапсырыс беруге болады ') +
          displayTime(soon, now, s.lang === 'kk') +
          l('. Укажите это время в запросе.', '. Осы уақытты көрсетіңіз.')
      )
    }
    set.step = 'offer'
    const over = limitWarning(set)
    set.alternative = !!over
    return say(
      set,
      [
        l(
          'Общая корзина. Доставка считается отдельно для каждого ресторана.',
          'Ортақ себет. Әр мейрамхананың жеткізу ақысы бөлек есептеледі.'
        ),
        set.zone ? deliveryText(set) : '',
        balance(set),
        over
          ? l('Сверх бюджета на ', 'Бюджеттен артық ') + money(over)
          : l('Оформляем?', 'Рәсімдейік пе?'),
      ]
        .filter(Boolean)
        .join('\n'),
      over
        ? [
            l('Согласен на превышение', 'Артық сомаға келісемін'),
            l('Изменить бюджет', 'Бюджетті өзгерту'),
          ]
        : [l('Оформить', 'Рәсімдеу'), l('Новый заказ', 'Жаңа тапсырыс')],
      show(set.basket)
    )
  }
  if (availability && !miss) {
    const options = menu
      .filter(
        (f) =>
          (p.restaurant === undefined || f.venue === p.restaurant) &&
          (p.exact ? f.title === item(p.exact).title : matches(f, 'khachapuri')) &&
          safe(f, {
            avoid: [...(s.avoid || []), ...p.avoid],
            spice: s.spice === 'mild' ? 'mild' : undefined,
          }) &&
          isOpen(f.venue, now) &&
          nextSlot(f.venue, now, s.mode).time === now + delivery.min_minutes
      )
      .sort(
        (a, b) => Number(b.venue === s.venue) - Number(a.venue === s.venue) || a.price_kzt - b.price_kzt
      )
    if (options.length)
      return answer(
        [
          l('Да, есть в меню.', 'Иә, мәзірде бар.'),
          ...options.map((f) => f.restaurant + ' · ' + f.name + ' — ' + money(f.price_kzt)),
        ].join('\n'),
        options.map((f) => l('Хочу ', 'Маған ') + f.name + ' · ' + f.restaurant)
      )
  }
  // Prefer the current venue, without treating it as a constraint on the requested title.
  if (
    s.basket.length &&
    s.venue !== undefined &&
    p.restaurant === undefined &&
    (p.dish || p.exact) &&
    !changeVenue
  )
    p.restaurant = s.venue
  const changes =
    counts.people !== undefined ||
    counts.budget !== undefined ||
    counts.kids !== undefined ||
    p.cheap ||
    p.spice ||
    p.avoid.length ||
    p.include.length ||
    p.dish ||
    p.exact ||
    p.cuisine ||
    p.mood ||
    p.protein ||
    p.restaurant !== undefined ||
    !!miss ||
    changeVenue ||
    another
  if (
    s.basket.length &&
    !changes &&
    (hasGeo ||
      isYes ||
      /начать оформ|перейти к оформ|хочу заказ|заказываю|оформить|заказать|перейти к заказу|оплатить|продолжим|тапсырыс беру/.test(
        t
      ))
  )
    return checkout(s, ms, id)
  if (s.basket.length && s.step === 'extras' && !changes)
    return answer(l('Добавить предложенную позицию?', 'Ұсынылған тағамды қосайын ба?'), consent(s))
  if (s.basket.length && s.step !== 'offer' && !changes && !/хочу|хотим|керек|закаж/.test(t))
    return checkout(s, ms, id)
  if (
    s.basket.length &&
    p.spice === 'mild' &&
    !p.avoid.length &&
    !p.dish &&
    !p.cuisine &&
    !p.mood &&
    !p.exact &&
    !p.protein &&
    counts.people === undefined &&
    counts.budget === undefined &&
    s.basket.every((l) => !item(l.id).hot && !item(l.id).risk)
  ) {
    s.spice = 'mild'
    return answer(
      mildText(s, s.basket) +
        ' ' +
        l(
          'Попрошу оператора проверить при оформлении.',
          'Рәсімдегенде оператордан нақтылауды сұраймын.'
        ),
      buttons(s)
    )
  }
  if (hasGeo && !s.basket.length && !changes && !s.people && !s.cuisine && !s.dish) {
    const soon = times.time !== undefined && times.time < now + delivery.min_minutes
    const earliest = Math.min(...venues.map((_, v) => nextSlot(v, now, s.mode).time))
    const msg =
      soon || times.asap || (s.mode === 'delivery' && times.time !== undefined)
        ? l(
            `На заказ нужно от ${delivery.min_minutes} минут. Ближайший вариант — ${displayTime(earliest, now)}, точное время зависит от ресторана.`,
            `Кемінде ${delivery.min_minutes} минут керек. Ең жақын уақыт — ${displayTime(earliest, now, true)}, мейрамханаға байланысты.`
          )
        : ''
    if (soon) delete s.time
    s.step = 'people'
    return answer(msg + ' ' + l('На сколько человек подобрать блюда?', 'Неше адамға таңдаймыз?'), [
      '1',
      '2',
      '3',
      '4',
    ])
  }
  // A new open-ended meal search replaces the old dish, unlike a price correction.
  const broadMeal =
    !p.dish &&
    !p.exact &&
    !p.cuisine &&
    p.restaurant === undefined &&
    /(?:^| )(?:блюда|блюдо|блюд|еду|еда|поесть|покушать|что нибудь|что то|обед|ужин|тамак[а-я]*|тагам[а-я]*|бирдене|предложи|посоветуй|подбери)(?: |$)/.test(
      t
    ) &&
    (changeVenue || counts.budget !== undefined)
  if (broadMeal) {
    delete s.dish
    delete s.exact
    delete s.parts
    delete s.requestedQty
    delete s.include
    delete s.cuisine
    delete s.mood
    delete s.protein
    delete s.variation
    delete s.restaurant
    delete s.branch
  }
  const fullSwitch =
    (p.dish || p.exact || p.cuisine || p.restaurant !== undefined || p.mood) &&
    s.basket.length &&
    !another
  if (fullSwitch) {
    if (!/напит|сусын/.test(norm(raw))) delete s.mealDrink
    delete s.exact
    delete s.dish
    delete s.requestedQty
    delete s.include
    delete s.parts
    if (p.cuisine || p.restaurant !== undefined || p.dish) {
      delete s.cuisine
      delete s.restaurant
      delete s.mood
      delete s.protein
    }
    if (counts.people !== undefined && counts.budget === undefined && p.cuisine) {
      delete s.budget
      delete s.budgetPerHead
    }
    delete s.variation
  }
  if (parts && !miss) s.parts = parts
  if (p.restaurant !== undefined) s.restaurant = p.restaurant
  if (p.exact) {
    s.exact = p.exact
    if (literal && !s.people) {
      s.requestedQty = 1
      const f = item(p.exact)
      if (f.serves > 1) s.people = f.serves
    }
  }
  if (p.cuisine) s.cuisine = p.cuisine
  if (p.dish) s.dish = p.dish
  if (p.mood) s.mood = p.mood
  if (p.protein) s.protein = p.protein
  if (p.spice) s.spice = p.spice
  if (p.include.length) s.include = p.include
  if (p.avoid.length) {
    s.avoid = [...new Set([...(s.avoid || []), ...p.avoid])]
    if (s.avoid.includes(s.protein || '')) delete s.protein
  }
  if (counts.kids !== undefined) {
    s.kids = counts.kids
    if (s.kids && s.spice !== 'hot') s.spice = 'mild'
  }
  if (counts.people !== undefined) {
    s.people = counts.people
    delete s.requestedQty
    if (!parts && s.parts) s.parts = s.parts.map((x) => ({ ...x, qty: undefined }))
  }
  if (!parts && counts.qty !== undefined && (p.dish || p.exact) && (!counts.people || p.exact)) {
    s.people = counts.people ?? counts.qty
    s.requestedQty = counts.qty
  }
  if (counts.budget !== undefined) {
    s.budget = counts.budget
    delete s.approvedLimit
    delete s.cheap
    if (counts.perHead) s.budgetPerHead = counts.budget / (s.people || 1)
    else delete s.budgetPerHead
  }
  if (s.people && s.budgetPerHead) s.budget = s.people * s.budgetPerHead
  if (
    /включая достав|с учетом достав|вместе с достав|с доставкой в сумме|доставка входит|жеткизу(мен|ди кос)/.test(
      t
    )
  )
    s.budgetAll = true
  if (s.people && s.kids && s.kids > s.people)
    return answer(l('Сколько взрослых и детей будет всего?', 'Барлығы қанша ересек пен бала болады?'))
  if (p.cheap) {
    s.cheap = true
    delete s.variation
  }
  if (another) {
    s.variation = (s.variation || 0) + 1
    delete s.exact
  }
  if (changeVenue && s.venue !== undefined) {
    const old = s.venue
    delete s.restaurant
    delete s.exact
    delete s.branch
    const candidate = recommend({ ...s, excludeVenue: old }, now)
    const next =
      candidate && !candidate.issue
        ? candidate.venue
        : ranking(s).find(
            (v) =>
              v !== old &&
              isOpen(v, now) &&
              (!s.dish || menu.some((f) => f.venue === v && matches(f, s.dish!)))
          )
    if (next === undefined)
      return answer(
        l(
          'Другого подходящего открытого ресторана не нашёл. Изменим блюдо?',
          'Басқа ашық мейрамхана табылмады. Тағамды өзгертеміз бе?'
        ),
        [l('Новый заказ', 'Жаңа тапсырыс')]
      )
    s.restaurant = next
  }
  if (/без напит|не предлагай|не надо дополн|сусын керек емес|допродаж не надо/.test(t))
    s.disallowUpsell = true
  if (isQuestion.test(t) && (p.exact || p.dish)) {
    const found = p.exact
      ? [item(p.exact)]
      : menu.filter(
          (f) =>
            (p.restaurant === undefined || f.venue === p.restaurant) && matches(f, p.dish!) && safe(f, p)
        )
    if (found.length && !miss && !found[0].conflict) {
      const first = found.sort((a, b) => a.price_kzt - b.price_kzt)[0]
      const list = found
        .slice(0, 3)
        .map(
          (f) =>
            f.restaurant +
            ' · ' +
            f.name +
            ' — ' +
            money(f.price_kzt) +
            (isOpen(f.venue, now) ? '' : l(' (закрыт)', ' (жабық)'))
        )
      return answer(
        list.join('\n') +
          '\n' +
          l('Итоговую цену подтвердит оператор.', 'Нақты бағасын оператор растайды.'),
        [l('Хочу ', 'Маған ') + first.name, l('Новый заказ', 'Жаңа тапсырыс')]
      )
    }
  }
  const vague =
    /что нибудь|что то|что поесть|поесть|еда|еды|покуш|посовет|подбер|голод|ужин|кушать|тамак|жегим|бирдене|ас керек|любое|не знаю|на твой вкус|сам выбери|баска|бари бир|барибир|без огранич|на ваше усмотрение|бюджет неважен|подбор|сам реши|хз/.test(
      t
    )
  if (
    !changes &&
    !vague &&
    !miss &&
    !s.basket.length &&
    /^(а |что |как |кто |зачем |почему |расскажи|сколько |напиши|погода|покажи |помоги|ты |помощь)/.test(
      t
    )
  )
    return greeting(s)
  if (!changes && !vague && !miss && s.basket.length)
    return answer(
      l(
        'Не понял, что поменять. Продолжим с текущей корзиной?',
        'Нені өзгерту керек екенін түсінбедім. Осы себетпен жалғастырамыз ба?'
      ),
      buttons(s)
    )
  const unknown = !changes && !vague && !miss && !s.basket.length
  const forced = !!(
    s.basket.length ||
    (s.step === 'taste' && (vague || p.spice)) ||
    p.exact ||
    p.dish ||
    (s.people && s.step === 'people' && !s.budget) ||
    changeVenue ||
    another
  )
  return offer(s, ms, id, '', miss || (unknown ? 'unknown' : ''), forced, s.parts)
}
