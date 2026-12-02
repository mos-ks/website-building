// The hero's model: for every delivery day on the slider, which products run out by then.
// Data: data/stock.csv, a real anonymised export from a deli in the beta (copied here unchanged;
// tools/check-model.mjs fails when the two differ). Rules from product.md:
// - a forecast up to 14 days ahead,
// - a range from the low and high daily sales estimate,
// - fewer than 7 days of sales history: no estimate, "not enough history".

export const HORIZON = 14
export const MIN_HISTORY = 7
/** The slider rests here: a weekly order, and every state of a row appears. */
export const REST_DAY = 7

export const PRODUCTS = [
  { name: 'Sourdough loaf', supplier: 'Hart Bakery', stock: 18, avg: 9.0, low: 7.5, high: 10.5, history: 28 },
  { name: 'Oat milk 1L', supplier: 'Northgate Wholesale', stock: 24, avg: 3.2, low: 2.6, high: 3.8, history: 28 },
  { name: 'Free-range eggs 6', supplier: 'Ashby Farm', stock: 30, avg: 4.1, low: 3.5, high: 4.8, history: 28 },
  { name: 'Aged cheddar 200g', supplier: 'Ashby Farm', stock: 14, avg: 1.6, low: 1.1, high: 2.2, history: 28 },
  { name: 'Olive oil 500ml', supplier: 'Northgate Wholesale', stock: 11, avg: 0.7, low: 0.4, high: 1.0, history: 28 },
  { name: 'Espresso beans 250g', supplier: 'Lantern Roasters', stock: 9, avg: 1.3, low: 0.9, high: 1.8, history: 28 },
  { name: 'Butter 250g', supplier: 'Ashby Farm', stock: 16, avg: 2.4, low: 2.0, high: 2.9, history: 28 },
  { name: 'Hummus 200g', supplier: 'Northgate Wholesale', stock: 12, avg: 2.9, low: 1.8, high: 4.1, history: 21 },
  { name: 'Chilli jam', supplier: 'Hart Bakery', stock: 7, avg: 0.3, low: 0.1, high: 0.6, history: 28 },
  { name: 'Smoked salmon 100g', supplier: 'Coastline Fish', stock: 8, avg: 1.9, low: 0.8, high: 3.1, history: 14 },
  { name: 'Kombucha ginger', supplier: 'Northgate Wholesale', stock: 20, avg: 1.1, low: 0.7, high: 1.6, history: 28 },
  { name: 'Seasonal pie', supplier: 'Hart Bakery', stock: 6, avg: 2.0, low: null, high: null, history: 4 },
]

/** The first day (counted from today) on which the stock reaches zero at `perDay` sales. */
const dayOut = (stock, perDay) => Math.ceil(stock / perDay - 1e-9)

/**
 * A product's run-out days: `day` at average sales, `early` at the high estimate, `late` at the
 * low one. Null with fewer than MIN_HISTORY days of sales, as the product reports it.
 */
export function runOut(p) {
  if (p.history < MIN_HISTORY || !(p.avg > 0)) return null
  return {
    day: dayOut(p.stock, p.avg),
    early: p.high > 0 ? dayOut(p.stock, p.high) : dayOut(p.stock, p.avg),
    late: p.low > 0 ? dayOut(p.stock, p.low) : dayOut(p.stock, p.avg),
  }
}

/**
 * What a row says for a delivery in `d` days:
 * out    the estimate runs out by day d (on the reorder list),
 * could  only the high sales estimate runs out by day d,
 * lasts  lasts past day d,
 * none   not enough history.
 */
export function state(p, d) {
  const r = runOut(p)
  if (!r) return 'none'
  if (r.day <= d) return 'out'
  if (r.early <= d) return 'could'
  return 'lasts'
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`
/** A day count as the product shows it: beyond the horizon it says so. */
const days = (n) => (n > HORIZON ? `${HORIZON}+ days` : plural(n, 'day', 'days'))

export function verdict(p, d) {
  const s = state(p, d)
  if (s === 'none') return 'Not enough history'
  if (s === 'out') return `Out in ${days(runOut(p).day)}`
  if (s === 'could') return 'Could run out'
  return `Lasts past day ${d}`
}

/** The range in days, with its unit: "3–10 days", "11–14+ days", "14+ days". */
export function rangeText(p) {
  const r = runOut(p)
  if (!r) return `${plural(p.history, 'day', 'days')} of sales`
  if (r.early > HORIZON) return `${HORIZON}+ days`
  if (r.early === r.late) return days(r.early)
  return `${r.early}–${r.late > HORIZON ? `${HORIZON}+` : r.late} days`
}

/** Suppliers in the order their first product runs out; products by run-out day, no estimate last. */
export function groups() {
  const key = (p) => runOut(p)?.day ?? Infinity
  const bySupplier = new Map()
  for (const p of [...PRODUCTS].sort((a, b) => key(a) - key(b))) {
    if (!bySupplier.has(p.supplier)) bySupplier.set(p.supplier, [])
    bySupplier.get(p.supplier).push(p)
  }
  return [...bySupplier].map(([supplier, products]) => ({ supplier, products }))
}

export function summary(d) {
  let out = 0
  let could = 0
  const suppliers = new Set()
  for (const p of PRODUCTS) {
    const s = state(p, d)
    if (s === 'out') {
      out++
      suppliers.add(p.supplier)
    }
    if (s === 'could') could++
  }
  const head =
    out === 0
      ? 'Nothing runs out'
      : `${plural(out, 'product', 'products')} from ${plural(suppliers.size, 'supplier', 'suppliers')} ${out === 1 ? 'runs' : 'run'} out`
  const tail = could === 0 ? '' : `; ${plural(could, 'more could', 'more could')} on busy days`
  return `By day ${d}: ${head}${tail}.`
}

export function sliderText(d) {
  return d === 1 ? 'Tomorrow' : `In ${d} days`
}

/** The strip under each row: 10 units a day, today at 0, the horizon at 140, past it up to 150. */
export const UNIT = 10
export const WIDTH = (HORIZON + 1) * UNIT
const x = (day) => Math.min(day, HORIZON + 1) * UNIT

/** SVG attributes for a row's marks; null for a mark that is not drawn. */
export function marks(p) {
  const r = runOut(p)
  if (!r) return { range: null, tick: null }
  const from = x(r.early - 1)
  const to = x(r.late)
  return {
    range: { x: from, width: Math.max(UNIT, to - from) },
    tick: r.day > HORIZON ? null : { x: x(r.day) - 1 },
  }
}

export const dayLineX = (d) => x(d) - 1
