// The hero's model: for every day ahead (1 to 14), what Shelfwise reports for each product.
// Everything comes from STOCK (generated from data/stock.csv by tools/prerender.mjs) and the
// rules in product.md. The page computes nothing else.
import { STOCK } from './stock.js'

/** Shelfwise looks up to 14 days ahead. */
export const HORIZON = 14
/** With fewer days of sales than this, Shelfwise shows no estimate. */
export const MIN_HISTORY = 7
/** The setting the page rests at and the server renders: a weekly order. */
export const REST_DAYS = 7

/**
 * How many days a product's stock lasts: at average sales, at high sales (the earliest it can run
 * out) and at low sales (the latest). `null` with too little history.
 */
export function lasts(p) {
  if (p.days_history < MIN_HISTORY || !(p.avg_daily_sales > 0)) return null
  return {
    avg: p.stock_today / p.avg_daily_sales,
    early: p.stock_today / p.high_daily,
    late: p.low_daily > 0 ? p.stock_today / p.low_daily : Infinity,
  }
}

/** A product counts as out by day d when its stock lasts d days or less. */
const by = (x, d) => x <= d + 1e-9

/** 'out' | 'maybe' | 'ok' | 'history' for a product, d days ahead. */
export function status(p, d) {
  const l = lasts(p)
  if (!l) return 'history'
  if (by(l.late, d)) return 'out'
  if (by(l.early, d)) return 'maybe'
  return 'ok'
}

/** The day on which stock runs out, as a whole day; past the horizon, null. */
export function wholeDay(x) {
  const day = Math.ceil(x - 1e-9)
  return day > HORIZON ? null : day
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

/** The run-out range in words, as the product shows it. */
export function whenText(p) {
  const l = lasts(p)
  if (!l) return 'not enough history'
  const a = wholeDay(l.early)
  const b = wholeDay(l.late)
  if (a === null) return `after ${HORIZON} days`
  if (b === null) return `in ${a} to over ${HORIZON} days`
  if (a === b) return `in ${plural(a, 'day', 'days')}`
  return `in ${a}–${b} days`
}

export const VERDICT = { out: 'Out', maybe: 'May be out', ok: 'In stock', history: 'No estimate' }

/** Suppliers in the order they first appear, each with its products sorted by average run-out. */
export function groups() {
  const out = new Map()
  for (const p of STOCK) {
    if (!out.has(p.supplier)) out.set(p.supplier, [])
    out.get(p.supplier).push(p)
  }
  const key = (p) => (lasts(p) ? lasts(p).avg : Infinity)
  return [...out].map(([supplier, items]) => ({ supplier, items: items.sort((x, y) => key(x) - key(y)) }))
}

/** The reorder list for day d: every product out or maybe out, grouped by supplier. */
export function reorder(d) {
  return groups()
    .map((g) => ({ supplier: g.supplier, items: g.items.filter((p) => ['out', 'maybe'].includes(status(p, d))) }))
    .filter((g) => g.items.length)
}

export function counts(d) {
  const c = { out: 0, maybe: 0, ok: 0, history: 0 }
  for (const p of STOCK) c[status(p, d)]++
  return c
}

/** The reorder list as the CSV Shelfwise writes. */
export function reorderCsv(d) {
  const q = (s) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)
  const lines = ['supplier,product,stock_today,runs_out_in_days,status']
  for (const g of reorder(d))
    for (const p of g.items) {
      const l = lasts(p)
      const a = wholeDay(l.early)
      const b = wholeDay(l.late)
      const days = a === b ? String(a) : `${a}-${b === null ? `${HORIZON}+` : b}`
      lines.push([g.supplier, p.product, String(p.stock_today), days, VERDICT[status(p, d)]].map(q).join(','))
    }
  return lines.join('\n') + '\n'
}

export { STOCK }
