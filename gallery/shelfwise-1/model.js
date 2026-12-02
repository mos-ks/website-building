// The model the hero reads. Every figure on the hero comes from here, and everything here comes from
// data/stock.csv: a real, anonymised export from a deli in the Shelfwise beta. The rules are the ones
// in the product brief: estimates from the last 28 days, a low and a high estimate, a forecast up to
// 14 days ahead, and no estimate with fewer than 7 days of sales history.

export const PRODUCTS = [
  { product: 'Sourdough loaf', supplier: 'Hart Bakery', stock: 18, avg: 9.0, low: 7.5, high: 10.5, days: 28 },
  { product: 'Oat milk 1L', supplier: 'Northgate Wholesale', stock: 24, avg: 3.2, low: 2.6, high: 3.8, days: 28 },
  { product: 'Free-range eggs 6', supplier: 'Ashby Farm', stock: 30, avg: 4.1, low: 3.5, high: 4.8, days: 28 },
  { product: 'Aged cheddar 200g', supplier: 'Ashby Farm', stock: 14, avg: 1.6, low: 1.1, high: 2.2, days: 28 },
  { product: 'Olive oil 500ml', supplier: 'Northgate Wholesale', stock: 11, avg: 0.7, low: 0.4, high: 1.0, days: 28 },
  { product: 'Espresso beans 250g', supplier: 'Lantern Roasters', stock: 9, avg: 1.3, low: 0.9, high: 1.8, days: 28 },
  { product: 'Butter 250g', supplier: 'Ashby Farm', stock: 16, avg: 2.4, low: 2.0, high: 2.9, days: 28 },
  { product: 'Hummus 200g', supplier: 'Northgate Wholesale', stock: 12, avg: 2.9, low: 1.8, high: 4.1, days: 21 },
  { product: 'Chilli jam', supplier: 'Hart Bakery', stock: 7, avg: 0.3, low: 0.1, high: 0.6, days: 28 },
  { product: 'Smoked salmon 100g', supplier: 'Coastline Fish', stock: 8, avg: 1.9, low: 0.8, high: 3.1, days: 14 },
  { product: 'Kombucha ginger', supplier: 'Northgate Wholesale', stock: 20, avg: 1.1, low: 0.7, high: 1.6, days: 28 },
  { product: 'Seasonal pie', supplier: 'Hart Bakery', stock: 6, avg: 2.0, low: null, high: null, days: 4 },
]

/** The forecast reaches this many days ahead, and no further. */
export const HORIZON = 14
/** Fewer days of sales than this: no estimate, "not enough history". */
export const MIN_HISTORY = 7
/** The setting the page rests at: a weekly order. */
export const REST_DAY = 7

/** How many days the stock lasts: at average sales, at the high estimate (fast) and at the low one (slow). */
export function lasts(p) {
  if (p.days < MIN_HISTORY || p.low == null || p.high == null) return null
  return { avg: p.stock / p.avg, fast: p.stock / p.high, slow: p.stock / p.low }
}

/** What the list says about a product for a delivery in `d` days. */
export function state(p, d) {
  const l = lasts(p)
  if (!l) return 'none'
  if (l.avg <= d) return 'reorder'
  if (l.fast <= d) return 'maybe'
  return 'lasts'
}

export const VERDICT = { reorder: 'Reorder', maybe: 'May run out', lasts: 'Lasts', none: 'No estimate' }

const one = (n) => n.toLocaleString('en', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** How long the stock lasts, as the list prints it. */
export function figure(p) {
  const l = lasts(p)
  if (!l) return `only ${p.days} days of sales`
  if (l.avg > HORIZON) return `beyond ${HORIZON} days`
  const slow = l.slow > HORIZON ? `beyond ${HORIZON}` : one(l.slow)
  return `${one(l.avg)} days (${one(l.fast)}–${slow})`
}

export const dayText = (d) => (d === 1 ? '1 day' : `${d} days`)
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

/** The line under the list: what goes on the order for a delivery in `d` days. */
export function summary(d) {
  const reorder = PRODUCTS.filter((p) => state(p, d) === 'reorder')
  const maybe = PRODUCTS.filter((p) => state(p, d) === 'maybe')
  const suppliers = new Set(reorder.map((p) => p.supplier)).size
  let s = reorder.length
    ? `Delivery in ${dayText(d)}: reorder ${count(reorder.length, 'product')} from ${count(suppliers, 'supplier')}.`
    : `Delivery in ${dayText(d)}: nothing runs out before it.`
  if (maybe.length) s += ` ${maybe.length} more may run out if sales run high.`
  return s
}

/** The list's order: suppliers A to Z, and within each the product that runs out first on top. */
export function groups() {
  const by = new Map()
  PRODUCTS.forEach((p, i) => {
    if (!by.has(p.supplier)) by.set(p.supplier, [])
    by.get(p.supplier).push(i)
  })
  const key = (i) => lasts(PRODUCTS[i])?.avg ?? Infinity
  return [...by.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([supplier, items]) => ({ supplier, items: items.sort((a, b) => key(a) - key(b)) }))
}

/** One row's marks on the 0 to 14 day scale, 10 units a day. */
export function marks(p) {
  const l = lasts(p)
  const at = (days) => Math.round(Math.min(days, HORIZON) * 100) / 10
  if (!l) return null
  return { end: at(l.avg), from: at(l.fast), to: at(l.slow), tick: l.avg <= HORIZON ? at(l.avg) : null }
}
