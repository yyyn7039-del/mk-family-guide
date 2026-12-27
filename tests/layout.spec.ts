import { visit } from './visit'
import { test, expect } from '@playwright/test'
for (const [width, height] of [
  [1440, 900],
  [1366, 768],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [360, 720],
]) {
  test('Экран ' + width, async ({ page }) => {
    const errs: string[] = []
    page.on('pageerror', (e) => errs.push(e.message))
    await page.setViewportSize({ width, height })
    await visit(page)
    await expect(page.locator('.hero h1')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await expect
      .poll(() =>
        page.evaluate(() =>
          Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0)
        )
      )
      .toBe(true)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('.sample').last()).toBeInViewport()
    await page.screenshot({ path: 'test-results/home-' + width + '.png' })
    const sizes = await page
      .locator('body,.sidebar,.restList,.introScroll,.hero')
      .evaluateAll((els) =>
        els.map((e) => [e.className, e.clientWidth, e.scrollWidth, e.clientHeight, e.scrollHeight])
      )
    console.log(width, JSON.stringify(sizes))
    expect(sizes.every((e) => e[1] >= e[2])).toBeTruthy()
    expect(errs).toEqual([])
  })
}
