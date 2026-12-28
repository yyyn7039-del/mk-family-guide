import { test, describe, expect } from 'vitest'
import { reply, sensitive } from '../src/core/dialogue'
import { initial } from '../src/core/types'
import { menu, item, subtotal, covers, venues, delivery } from '../src/core/catalog'
import { readCounts } from '../src/core/numbers'
import { formatHM, localMinute, validSlot } from '../src/core/clock'
import { safe, extraFor, recommend } from '../src/core/recommend'

const clock = (s = '13:00') => Date.parse('2026-12-27T' + s + ':00+05:00')
function ask(conversation: string, at = '13:00') {
  let current = initial()
  return conversation
    .split('|')
    .map((text) => {
      const r = reply(current, { text }, clock(at), 'TEST123')
      current = r.state
      return r
    })
    .at(-1)!
}
describe('Названия и цены в диалоге', () => {
  test.each(menu)('Запрос по названию и ресторану · $id', (f) => {
    const r = ask('Хочу ' + f.name + ' из ' + f.restaurant)
    if (f.conflict) {
      expect(r.message.ticket).toBeTruthy()
      expect(r.state.basket).toEqual([])
      return
    }
    expect(r.state.basket).toHaveLength(1)
    const card = r.message.cards![0]
    expect(card.name).toBe(f.name)
    expect(r.message.restaurant).toBe(f.restaurant)
    expect(card.qty).toBe(1)
    // The same title in one venue can represent multiple distinct serving sizes.
    const source = menu.find((row) => row.id === card.id)!
    expect(card.price).toBe(source.price_kzt)
    expect(card.portion).toBe(source.portion)
  })
  test.each(['MK356', 'MK357', 'MK358', 'MK359', 'MK360', 'MK361', 'MK362', 'MK363'])(
    'Размер порции · %s',
    (id) => {
      const f = item(id)
      const r = ask(f.name + ' ' + f.weight_g + ' г из ' + f.restaurant)
      expect(r.state.basket).toEqual([{ id, qty: 1 }])
      expect(r.message.subtotal).toBe(f.price_kzt)
    }
  )
})
describe('Дети, предпочтения и группы', () => {
  test.each([
    'Трое взрослых и ребенок, до 15 тысяч',
    '2 взрослых и 2 ребенка, 12к',
    '2 ересек және 2 бала, 12 мың',
  ])('%s', (text) => {
    const s = ask(text).state
    expect(s.people).toBe(4)
    expect(covers(s.basket)).toBe(4)
    expect(covers(s.basket.filter((l) => item(l.id).kind === 'kids'))).toBe(s.kids)
  })
  test.each([
    'Нас 12, офисный обед 40к, двое не любят острое',
    'Біз төртеуміз, ащы тамақ жемейміз, 15 мың',
    'трое не едят острое, нас 6 человек',
    'не слишком острое на троих',
    'острое нельзя, нас 3',
    'екі адамға, ащы болмасын',
  ])('%s', (text) => {
    const s = ask(text).state
    expect(s.spice).toBe('mild')
    expect(covers(s.basket)).toBe(s.people)
    expect(s.basket.every((x) => safe(item(x.id), { spice: 'mild' }))).toBe(true)
  })
  test('Снижение бюджета со сменой ресторана требует согласия', () => {
    const original = ask('тамак керек|2')
    const proposal = ask('тамак керек|2|до 3000')
    expect(proposal.state.basket).toEqual(original.state.basket)
    expect(proposal.message.subtotal).toBeLessThanOrEqual(3000)
    expect(proposal.state.pendingSwitch?.venue).not.toBe(original.state.venue)
    const r = ask('тамак керек|2|до 3000|Да, сменить')
    expect(r.state.venue).toBe(proposal.state.pendingSwitch?.venue)
    expect(covers(r.state.basket)).toBe(2)
    expect(subtotal(r.state.basket)).toBeLessThanOrEqual(3000)
  })
  test('Без лука - ограничение, не удаление блюда', () => {
    const r = ask('Донер|убери лук')
    expect(r.state.avoid).toContain('onion')
    expect(r.state.basket).toHaveLength(1)
    expect(r.message.text).toContain('оператором')
  })
  test('Два дополнения по одному ресторану', () => {
    const r = ask('Закажи 1 сомян 2 колы')
    expect(r.state.basket).toEqual([
      { id: 'MK068', qty: 1 },
      { id: 'MK098', qty: 2 },
    ])
    expect(r.message.subtotal).toBe(5090)
  })
  test('Заказ двух названий с количеством', () => {
    const r = ask('2 донера и 2 айрана')
    expect(r.state.basket).toEqual([
      { id: 'MK023', qty: 2 },
      { id: 'MK044', qty: 2 },
    ])
    expect(r.message.subtotal).toBe(4560)
  })
  test('Без молочного и с сохранением двух категорий', () => {
    const r = ask('Кофе и десерт|а без молока')
    expect(r.state.basket.map((l) => item(l.id).kind)).toEqual(['drink', 'dessert'])
    expect(r.state.basket.every((l) => safe(item(l.id), { avoid: ['milk'] }))).toBe(true)
    expect(r.message.text).toContain('Полного состава нет')
  })
  test('Проверка ингредиентов', () => {
    const a = ask('Кофе на миндальном молоке')
    expect(a.message.cards![0].name).toMatch(/миндал/)
    const b = ask('Капучино на овсяном молоке')
    expect(b.message.text).toContain('не нашёл подтверждения')
  })
  test('Блокировка любых добавлений после сообщения об аллергии', () => {
    const r = ask('Плов|аллергия на орехи')
    const changed = reply(r.state, { action: { type: 'add', id: 'MK302' } }, clock())
    expect(changed.state).toEqual(r.state)
    expect(changed.message.receipt).toBeUndefined()
  })
  test('Домашнее не является адресом', () => expect(sensitive('хочу домашнее на двоих')).toBe(false))
  test.each([
    ['до полутора тысяч', 1500],
    ['за 6 тыщ на пару человек', 6000],
    ['полторы тысячи', 1500],
    ['четверо, по 3к на каждого', 12000],
  ] as const)('%s', (text, budget) => expect(readCounts(text).budget).toBe(budget))
  test('Нет добавления несуществующего блюда', () => {
    const initial = ask('плов')
    const next = ask('плов|добавь рябчиков')
    expect(next.state.basket).toEqual(initial.state.basket)
    expect(next.message.text).toMatch(/Не нашёл/)
  })
})
describe('Границы доступности', () => {
  for (const [v, place] of venues.entries()) {
    test(place.name + ' · ближайший рабочий час и допродажа из своего меню', () => {
      const ms = clock()
      const p = recommend({ restaurant: v, people: 2 }, localMinute(ms))!
      expect(p.venue).toBe(v)
      const s = { ...initial(), venue: v, basket: p.lines }
      const extra = extraFor(s)
      expect(extra?.venue).toBe(v)
      expect(extraFor({ ...s, declined: true })).toBeUndefined()
      for (let h = 0; h < 24; h++) {
        const now = localMinute(clock(String(h).padStart(2, '0') + ':40'))
        for (const mode of ['pickup', 'delivery'] as const) {
          const chosen = recommend({ restaurant: v, people: 2, mode }, now)!
          expect(validSlot(chosen.venue, now, mode, chosen.next ?? now + delivery.min_minutes)).toBe(
            true
          )
        }
      }
    })
  }
  test('Срочный запрос содержит рабочий вариант до ввода адреса', () => {
    const r = ask('Азия на двоих до 7000|привезите через 10 минут', '18:50')
    expect(r.message.text).toContain('19:50')
    expect(r.message.text).toContain('60 минут')
  })
  test('Ближайшее время при повторном запросе', () => {
    const r = ask('Азия на двоих до 7000|доставка в город к 19:00|Да', '18:50')
    expect(formatHM(r.state.time!)).toBe('19:50')
  })
  test('Готовый набор с суммой и доставкой', () => {
    const r = ask('Хочу что-то азиатское, нас двое. Бюджет 7000 вместе с доставкой по городу')
    expect(r.state.venue).toBe(1)
    expect(r.state.budgetAll).toBe(true)
    expect(subtotal(r.state.basket) + 600).toBeLessThanOrEqual(7000)
  })
})
