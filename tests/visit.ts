import { expect, type Page } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
export async function visit(page: Page) {
  if (process.env.MK_OFFLINE !== '1') {
    await page.goto('/')
    return
  }
  const attempted: string[] = []
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) attempted.push(r.url())
  })
  page.on('pageerror', (err) => console.error('Page error', err.message))
  await page.context().setOffline(true)
  await page.clock.setFixedTime(new Date('2026-12-27T13:00:00+05:00'))
  await page.goto(pathToFileURL(resolve('portable/index.html')).href)
  await expect(page.locator('.hero h1')).toBeVisible()
  expect(attempted).toEqual([])
}
