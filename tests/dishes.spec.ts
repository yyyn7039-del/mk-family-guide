import { test, expect } from '@playwright/test'
import { visit } from './visit'
import menu from '../data/menu.json' with { type: 'json' }
import tiles from '../src/ui/dish-index.json' with { type: 'json' }

test('Every dish has an illustration', () => {
  expect(menu.menu.filter((dish) => !Object.hasOwn(tiles, dish.id))).toEqual([])
  expect(Math.min(...Object.values(tiles))).toBeGreaterThanOrEqual(0)
  expect(Math.max(...Object.values(tiles))).toBeLessThan(108)
})
for (const width of [320, 390, 1280]) {
  test('Dish information ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await visit(page)
    if (width < 600) await page.locator('.hamburger').click()
    await page.locator('.rest:visible').first().click({ timeout: 3500 })
    await page.getByRole('searchbox').fill('Обед с дурумом')
    const meal = page.locator('.foodRow').filter({ hasText: 'Обед с дурумом' }).first()
    await meal.locator('.foodText').click()
    await expect(meal.locator('.dishInfo')).toContainText('дурум из курицы, фри, кола')
    await expect(meal.locator('figure .dishPhoto')).toHaveCSS('background-image', /url\(/)
    await page.screenshot({ path: 'test-results/meal' + width + '.png' })
    expect(await meal.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1)
    await meal.locator('.add').click()
    await page.locator('.basketCard .dishToggle').first().click()
    await expect(page.locator('.basketCard .dishInfo')).toContainText('Состав набора')
    await page.locator('.cartBtn').click()
    await page.locator('.drawer .dishToggle').first().click()
    await expect(page.locator('.drawer .dishInfo')).toContainText('При аллергии')
    await page.screenshot({ path: 'test-results/cartDish' + width + '.png' })
  })
}
