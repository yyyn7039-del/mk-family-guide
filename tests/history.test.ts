import { test, expect } from 'vitest'
import { respond, resetChat, move } from '../src/server/runtime'
import { newDemo, type Demo } from '../src/server/db'
import { subtotal } from '../src/core/catalog'
const noon = Date.parse('2026-12-27T13:00:00+05:00')
function send(d: Demo, text: string, time = noon) {
  respond(d, { text }, time, crypto.randomUUID())
  return d.last!
}
function sample() {
  const d = newDemo(noon)
  for (const message of [
    'Азиатское на двоих до 7000',
    'Доставка к 19:00',
    'Город',
    'Нет',
    'Демо, дом 1',
    'Kaspi',
    'Подтверждаю заказ',
  ])
    send(d, message)
  expect(d.orders.length).toBe(1)
  resetChat(d)
  return d
}
test.each([
  'Как в прошлый раз',
  'Повтори заказ',
  'Өткен жолғыдай',
  'как обычно',
  'Соңғы тапсырысты қайтала',
])('%s', (text) => {
  const d = sample()
  send(d, text)
  expect(subtotal(d.state.basket)).toBe(5980)
  expect(d.state.step).toBe('offer')
  for (const k of ['address', 'pay', 'time', 'zone', 'mode', 'approvedLimit'])
    expect(d.state).not.toHaveProperty(k)
  expect(d.orders).toHaveLength(1)
})
test('Цена пересчитывается заново', () => {
  const d = sample()
  d.orders[0].lines[0].price = 1
  d.orders[0].subtotal = 2
  const msg = send(d, 'Как в прошлый раз до 3000')
  expect(msg.subtotal).toBe(5980)
  expect(d.state.alternative).toBe(true)
  expect(send(d, 'Доставка').receipt).toBeUndefined()
})
test('Отменённые заказы не повторяются', () => {
  const d = sample()
  move(d, d.orders[0].id, 'cancelled')
  expect(send(d, 'Как в прошлый раз').text).toContain('ещё нет')
  expect(d.state.basket).toEqual([])
})
test('Рекомендации опираются на историю одного гостя', () => {
  const d = sample()
  expect(send(d, 'Подобрать по истории').text).toContain('Сомян')
  expect(d.state.venue).toBe(1)
  expect(send(newDemo(noon), 'Подобрать по истории').text).toContain('ещё нет')
})
test('Закрытый ресторан проверяется повторно', () => {
  const d = sample()
  expect(send(d, 'Как в прошлый раз', noon + 14 * 3600000).text).toContain('11:00')
  expect(d.orders).toHaveLength(1)
})
