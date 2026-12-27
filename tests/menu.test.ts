import { describe, test, expect } from 'vitest'
import data from '../data/menu.json'
import { menu, menus, venues, subtotal, cards, item, merge } from '../src/core/catalog'
import {
  day,
  parseHM,
  formatHM,
  isOpen,
  nextSlot,
  shipping,
  validSlot,
  deliveryOpen,
  localMinute,
  midnight,
} from '../src/core/clock'
const day1 = day * 20000
const at = (s: string) => day1 + parseHM(s)
describe('Воспроизводимость исходного меню', () => {
  test.each(data.menu)('$id · $restaurant · $name', (f) => {
    const food = item(f.id)
    expect(food.restaurant).toBe(f.restaurant)
    expect(food.name).toBe(f.name)
    expect(food.hot).toBe(f.spiciness === 'острое')
    expect(menus[food.venue]).toContain(food)
    const lines = [{ id: f.id, qty: 3 }]
    expect(subtotal(lines)).toBe(f.price_kzt * 3)
    expect(cards(lines)[0]).toMatchObject({ price: f.price_kzt, name: f.name, qty: 3 })
  })
  test('Контроль ограничений', () => {
    expect(new Set(menu.map((f) => f.id)).size).toBe(763)
    expect(menu.filter((f) => f.hot)).toHaveLength(46)
    expect(item('MK009').conflict).toBe(true)
    expect(item('MK194').conflict).toBe(true)
    expect(item('MK010').risk).toBe(true)
    expect(merge([{ id: 'MK023', qty: 2 }], { id: 'MK023', qty: 1 })).toEqual([{ id: 'MK023', qty: 3 }])
    expect(() =>
      subtotal([
        { id: 'MK005', qty: 1 },
        { id: 'MK100', qty: 1 },
      ])
    ).toThrow()
    expect(() => subtotal([{ id: 'FAKE', qty: 1 }])).toThrow()
  })
  test.each([0, -1, 101, Infinity, NaN, 1.02])('Количество %s недопустимо', (qty) =>
    expect(() => subtotal([{ id: 'MK001', qty }])).toThrow()
  )
})
describe('Актобе UTC+5', () => {
  test('смена суток', () =>
    expect(formatHM(localMinute(Date.parse('2026-12-27T20:05:00Z')))).toBe('01:05'))
  for (const [v, r] of venues.entries())
    for (const [i, b] of r.branches.entries()) {
      test(r.name + ' / ' + b.address, () => {
        expect(isOpen(v, at(b.opens) - 1, i)).toBe(false)
        expect(isOpen(v, at(b.opens), i)).toBe(true)
        expect(isOpen(v, at(b.closes) - 1, i)).toBe(true)
        expect(isOpen(v, at(b.closes), i)).toBe(false)
      })
      for (const mode of ['delivery', 'pickup'] as const)
        test(r.name + ' #' + i + ' · ' + mode + ' · каждые 5 мин', () => {
          for (let m = 0; m < day; m += 5) {
            const now = day1 + m
            const { time, branch } = nextSlot(v, now, mode, i)
            if (!(
              branch === i &&
              time >= now + 60 &&
              time < now + day + 60 &&
              isOpen(v, time, i) &&
              isOpen(v, time - 60, i) &&
              validSlot(v, now, mode, time, i) &&
              (mode === 'pickup' || deliveryOpen(time))
            ))
              throw new Error([now, time].map(formatHM).join(' -> '))
          }
        })
    }
  test('две кофейни', () => {
    expect(isOpen(7, at('01:10'), 0)).toBe(false)
    expect(isOpen(7, at('01:10'), 1)).toBe(true)
  })
  test('18:50 / 19:00', () =>
    expect(nextSlot(1, at('18:50'), 'delivery', 0, at('19:00')).time).toBe(at('19:50')))
  test('ночная доставка', () =>
    expect(nextSlot(6, at('23:15'), 'delivery').time).toBe(day + at('12:00')))
  test('ночной самовывоз', () => expect(nextSlot(6, at('23:15'), 'pickup').time).toBe(day + at('00:15')))
  test('00:00', () => expect(midnight(at('24:00'))).toBe(day + day1))
  for (const [zone, min] of [
    ['city', 7000],
    ['suburb', 15000],
  ] as const)
    for (const sum of [0, 500, min - 1, min, min + 1, min * 2])
      test(zone + ' ' + sum, () =>
        expect(shipping(sum, 'delivery', zone)).toMatchObject({
          floor: sum < min ? 600 : 0,
          gap: Math.max(0, min - sum),
          free: sum >= min,
        })
      )
  test('самовывоз', () => expect(shipping(100, 'pickup', 'suburb').floor).toBe(0))
})
