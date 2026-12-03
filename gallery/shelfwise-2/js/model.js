// The hero's model: for every day of the slider, the reorder list Shelfwise would write from the
// deli export in data.js. Used by the browser (hero.js) and by tools/prerender.mjs, which writes the
// resting state into index.html, so the page without script shows the same figures.
//
// Days left = stock today / daily sales. The average gives the estimate, the high daily sales give the
// earliest day, the low daily sales the latest. A product "runs out" by day d when the average says so,
// and "may run out" when only the high sales estimate does. Under 7 days of history: no estimate.
import { PRODUCTS } from './data.js'

export const HORIZON = 14
export const MIN_HISTORY = 7
export const REST_DAY = 7
export const FIRST_DAY = 1

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

/** Days the stock lasts: average, earliest (high sales) and latest (low sales). Null without enough history. */
export function daysLeft(p) {
  if (p.history < MIN_HISTORY || !(p.avg > 0)) return null
  const mid = p.stock / p.avg
  const low = p.high > 0 ? p.stock / p.high : mid
  const high = p.low > 0 ? p.stock / p.low : Infinity
  return { mid, low, high }
}

export const clampDay = (d) => {
  const n = Number(d)
  return Number.isFinite(n) ? Math.min(HORIZON, Math.max(FIRST_DAY, Math.round(n))) : REST_DAY
}

export function listAt(day) {
  const d = clampDay(day)
  const bySupplier = new Map()
  const later = []
  const noHistory = []
  for (const p of PRODUCTS) {
    const left = daysLeft(p)
    if (!left) {
      noHistory.push(p)
      continue
    }
    const verdict = left.mid <= d ? 'out' : left.low <= d ? 'may' : null
    if (!verdict) {
      later.push(p)
      continue
    }
    if (!bySupplier.has(p.supplier)) bySupplier.set(p.supplier, [])
    bySupplier.get(p.supplier).push({ ...p, left, verdict })
  }
  const groups = [...bySupplier.entries()]
    .map(([supplier, rows]) => ({ supplier, rows: rows.sort((a, b) => a.left.mid - b.left.mid) }))
    .sort((a, b) => a.rows[0].left.mid - b.rows[0].left.mid)
  const count = groups.reduce((n, g) => n + g.rows.length, 0)
  return { day: d, groups, later, noHistory, count }
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`
export const dayText = (d) => plural(d, 'day', 'days')
export const totalText = (list) =>
  list.count === 0 ? 'Nothing to reorder' : `${plural(list.count, 'product', 'products')}, ${plural(list.groups.length, 'supplier', 'suppliers')}`

const one = (n) => n.toFixed(1)
const midText = (v) => (v > HORIZON ? `after ${HORIZON} days` : `${one(v)} days`)
const highText = (v) => (v > HORIZON ? `&gt;${HORIZON}` : one(v))

/** A 14-day strip: the delivery day as a line, the low to high estimate as a bar, the average as a tick. */
function strip(left, d) {
  const x = (v) => Math.round(Math.min(v, HORIZON) * 1000) / 100
  const from = x(left.low)
  const width = Math.max(1, x(left.high) - from).toFixed(2)
  const mid = left.mid <= HORIZON ? `<line class="strip-mid" x1="${x(left.mid)}" y1="1" x2="${x(left.mid)}" y2="13"/>` : ''
  return (
    `<svg class="strip" viewBox="0 0 140 14" preserveAspectRatio="none" aria-hidden="true" focusable="false">` +
    `<line class="strip-axis" x1="0" y1="7" x2="140" y2="7"/>` +
    `<line class="strip-day" x1="${x(d)}" y1="0" x2="${x(d)}" y2="14"/>` +
    `<rect class="strip-range" x="${from}" y="4" width="${width}" height="6"/>` +
    mid +
    `</svg>`
  )
}

function row(r, d) {
  const verdict = r.verdict === 'out' ? 'Runs out' : 'May run out'
  return (
    `<li class="row is-${r.verdict}">` +
    `<span class="row-name">${esc(r.product)}</span> <span class="row-stock">${r.stock} in stock</span>` +
    strip(r.left, d) +
    `<span class="row-verdict">${verdict}</span>` +
    `<span class="row-when"><span class="row-mid">${midText(r.left.mid)}</span> ` +
    `<span class="row-range"><span class="sr-only">range </span>${one(r.left.low)}–${highText(r.left.high)}</span></span>` +
    `</li>`
  )
}

/** The list as HTML, for the panel. Only data.js goes in, escaped. */
export function renderList(day) {
  const list = listAt(day)
  const d = list.day
  let html = ''
  if (list.count === 0) html += `<li class="empty">Nothing runs out within ${dayText(d)}.</li>`
  for (const g of list.groups) {
    html += `<li class="group"><p class="group-name">${esc(g.supplier)}</p><ul class="rows">${g.rows.map((r) => row(r, d)).join('')}</ul></li>`
  }
  if (list.later.length) {
    html += `<li class="fold">${plural(list.later.length, 'more product lasts', 'more products last')} past day ${d}</li>`
  }
  for (const p of list.noHistory) {
    html += `<li class="fold">${esc(p.product)}: not enough history (${dayText(p.history)} of sales, needs ${MIN_HISTORY})</li>`
  }
  return html
}

/** The list as the CSV a shop owner would take to the phone or the order form. */
export function csvAt(day) {
  const list = listAt(day)
  const cell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))
  const lines = [['supplier', 'product', 'stock_today', 'verdict', 'days_left', 'days_left_low', 'days_left_high'].join(',')]
  for (const g of list.groups) {
    for (const r of g.rows) {
      const high = r.left.high > HORIZON ? `>${HORIZON}` : one(r.left.high)
      const mid = r.left.mid > HORIZON ? `>${HORIZON}` : one(r.left.mid)
      lines.push([g.supplier, r.product, r.stock, r.verdict === 'out' ? 'runs out' : 'may run out', mid, one(r.left.low), high].map(cell).join(','))
    }
  }
  return lines.join('\n') + '\n'
}
