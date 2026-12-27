import { norm, venues } from '../core/catalog'
import { catalogSearch } from '../core/recommend'
import { isOpen, localMinute } from '../core/clock'

/** The menu drawer has identical content on the server and in the single-file demo. */
export function listFood(params: URLSearchParams, ms: number) {
  const q = norm((params.get('q') || '').slice(0, 80)),
    v = params.get('v'),
    category = params.get('category')
  const venue = v && /^[0-7]$/.test(v) ? Number(v) : undefined
  const now = localMinute(ms)
  const offset = Math.floor(Math.min(800, Math.max(0, Number(params.get('offset')) || 0)))
  const rows = catalogSearch(q, venue).filter((f) => params.get('mild') !== '1' || (!f.risk && !f.hot))
  const filtered = rows.filter((f) => !category || f.category === category)
  return {
    venues: venues.map((r, i) => ({ ...r, open: isOpen(i, now) })),
    categories: [...new Set(rows.map((f) => f.category))],
    count: filtered.length,
    items: filtered
      .slice(offset, offset + 24)
      .map((f) => ({
        id: f.id,
        venue: f.venue,
        name: f.name,
        price: f.price_kzt,
        portion: f.portion,
        category: f.category,
        hot: f.hot,
        note: f.spiciness_note,
        composition: f.conflict ? '' : f.composition,
        description: f.conflict ? '' : f.description || f.composition,
        conflict: f.conflict,
      })),
  }
}
