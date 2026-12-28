import { test, expect } from 'vitest'
import { reply } from '../src/core/dialogue'
import { initial } from '../src/core/types'
const go = (text: string, s = initial()) => reply(s, { text }, Date.parse('2026-12-28T10:37Z'))
const base = go('Предложи блюда за 30к для 10 человек', { ...initial(), spice: 'any' }).state
test('quantity correction keeps original cart', () => {
  const r = go('10', go('Можно еще махито для 1х', base).state)
  expect(r.message.cards?.map((c) => c.qty)).toEqual([10])
  expect(r.state.basket).toEqual(base.basket)
})
test('partial order is only the exact requested food', () => {
  const r = go('Давай 10 донер сэндвич с курицей и 10 махито классический', base)
  expect(r.message.subtotal).toBe(15900)
  expect(r.state.basket).toEqual(base.basket)
})
test('budget warning before switching', () => {
  const r = go('10 сэндвич с курицей и 10 мохито', base)
  expect(r.message.text).toContain('Выше бюджета')
  expect(r.state.basket).toEqual(base.basket)
})
test('menu link', () => {
  for (const t of ['менб', 'можно меню', 'мәзір']) expect(go(t).message.text).toContain('/#menu')
})
