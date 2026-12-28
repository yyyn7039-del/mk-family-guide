import { test, expect } from 'vitest'
import { reply } from '../src/core/dialogue'
import { initial, type Order } from '../src/core/types'
import { asText } from '../src/server/whatsapp'
import { freight } from '../src/core/grouping'
function chat() {
  let state = initial()
  const orders: Order[] = []
  return (text: string) => {
    const r = reply(state, { text }, Date.parse('2026-12-28T10:30Z'), 'ABC123', orders)
    state = r.state
    if (r.message.receipt) orders.push(r.message.receipt)
    return r
  }
}
const two = 'Плов из AFSONA и чизкейк из NAN'
test('compare on WhatsApp then choose the quoted set', () => {
  const send = chat()
  const r = send('Хочу плов на двоих до 9000')
  expect(asText(r.message)).toMatch(/Вариант 2.*6 780/)
  expect(r.message.text).toContain('1 720')
  expect(send('Выбрать вариант 2').message.subtotal).toBe(6780)
})
test('joint order delivery, refusal, checkout and history', () => {
  const send = chat()
  const a = send(two)
  expect(a.message.subtotal).toBe(5680)
  expect(send('Доставка в Заречный к 19:00').message.text).toContain('6 880')
  send('Нет, спасибо')
  send('Заречный, демо 7')
  expect(send('Картой').message.text).toContain('12 710')
  expect(send('Подтверждаю заказ').message.receipt).toMatchObject({
    deliveryFloor: 1200,
    subtotal: 5680,
  })
  expect(send('Как в прошлый раз').state.basket).toEqual(a.state.basket)
})
test('threshold applied independently', () => {
  const s = chat()(two).state
  s.mode = 'delivery'
  s.zone = 'city'
  s.basket[0].qty = 3
  expect(freight(s).floor).toBe(600)
  s.basket[1].qty = 4
  expect(freight(s).free).toBe(true)
  s.zone = 'suburb'
  expect(freight(s).floor).toBe(1200)
})
test('none of the restaurants can be closed at requested time', () => {
  expect(chat()(two + ' к 02:30').state.basket).toHaveLength(0)
})
test('Kazakh with shared vocabulary', () => {
  expect(chat()('Екі адамға ет керек, бюджет 18000 теңге').state.lang).toBe('kk')
})
test('missing cake never silently becomes cheesecake', () => {
  const r = chat()('Плов из AFSONA и торт из NAN')
  expect(r.state.basket).toHaveLength(0)
  expect(r.message.text).toMatch(/чизкейк/i)
})
