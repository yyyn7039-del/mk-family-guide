import { menu, venues, menus, updated } from '../src/core/catalog'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const hash = createHash('sha256').update(readFileSync('data/menu.json')).digest('hex')
assert.equal(hash, '1d72016796a246cfe8f02686dea69078bb4b7b04b08c622dcb59cbb5408cedae')
assert.equal(menu.length, 763)
assert.equal(new Set(menu.map((f) => f.id)).size, menu.length)
assert.ok(
  menu.every(
    (f) =>
      f.venue >= 0 &&
      f.name &&
      Number.isSafeInteger(f.price_kzt) &&
      f.price_kzt > 0 &&
      f.hot === (f.spicy === 'да')
  )
)
venues.forEach((v, i) => assert.equal(menus[i].length, v.positions))
console.log(
  JSON.stringify(
    {
      updated,
      hash,
      rows: menu.length,
      restaurants: venues.length,
      branches: venues.flatMap((v) => v.branches).length,
      spicy: menu.filter((f) => f.hot).length,
      notesNotSpicy: menu.filter((f) => !f.hot && f.risk).length,
      uncertain: menu.filter((f) => f.conflict).map((f) => f.id),
      missing: menu.filter((f) => f.missing).map((f) => f.id),
      derivedProtein: menu.filter((f) => f.proteins.length).length,
      explicitGroups: menu.filter((f) => f.serves > 1).length,
    },
    null,
    2
  )
)
