import {test,expect} from '@playwright/test'
import {visit} from './visit'
test('direct menu link',async({page})=>{
 await visit(page)
 await page.goto(page.url()+'#menu')
 await expect(page.getByRole('searchbox')).toBeVisible()
 await page.reload()
 await expect(page.getByRole('searchbox')).toBeVisible()
})
