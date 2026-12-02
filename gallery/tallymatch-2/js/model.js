// The hero's model: one real week of a bistro in early access (data/week.csv), checked the way
// Tallymatch checks it. Every figure the hero shows comes from check(tolerance) below.
// tools/check-hero.mjs fails when WEEK differs from data/week.csv or the page's HTML from render().

// supplier, item, unit, delivered, invoiced, agreed price (null: none on file), invoiced price, invoice
export const WEEK = [
  ['Riverside Produce', 'Shallots', 'kg', '10', '10', '3.20', '3.20', 'RP-4471'],
  ['Riverside Produce', 'Lemons', 'each', '40', '48', '0.35', '0.35', 'RP-4471'],
  ['Riverside Produce', 'Flat parsley', 'bunch', '12', '12', '0.90', '0.95', 'RP-4471'],
  ['Riverside Produce', 'Heritage tomatoes', 'kg', '6', '6', null, '6.80', 'RP-4471'],
  ['Hollin Dairy', 'Double cream 1L', 'litre', '8', '8', '4.10', '4.10', 'HD-0912'],
  ['Hollin Dairy', 'Unsalted butter', 'kg', '5', '5', '9.40', '9.58', 'HD-0912'],
  ['Hollin Dairy', 'Eggs tray of 30', 'tray', '4', '4', '8.20', '8.20', 'HD-0912'],
  ['Hollin Dairy', 'Eggs tray of 30', 'tray', '0', '4', '8.20', '8.20', 'HD-0912'],
  ['Baxter Meats', 'Chicken thighs', 'kg', '12', '12.6', '7.90', '7.90', 'BM-2203'],
  ['Baxter Meats', 'Beef shin', 'kg', '8', '8', '11.50', '12.40', 'BM-2203'],
  ['Baxter Meats', 'Pork belly', 'kg', '6', '6.1', '9.80', '9.80', 'BM-2203'],
  ['Coastline Fish', 'Hake fillet', 'kg', '4', '4', '18.50', '18.50', 'CF-1180'],
  ['Coastline Fish', 'Mussels', 'kg', '10', '10', '4.60', '5.20', 'CF-1180'],
  ['Northgate Wholesale', 'Olive oil 5L', 'tin', '2', '2', '38.00', '38.00', 'NW-7731'],
  ['Northgate Wholesale', 'Flour T55 25kg', 'sack', '3', '3', '21.00', '21.50', 'NW-7731'],
]

/** The control: tolerance in percent, 0 to 5 in steps of 0.1. The page rests at REST. */
export const MIN = 0
export const MAX = 5
export const STEP = 0.1
export const REST = 2

// Quantities in tenths and prices in cents, so every comparison is exact.
const tenths = (s) => Math.round(Number(s) * 10)
const cents = (s) => (s == null ? null : Math.round(Number(s) * 100))

const LINES = WEEK.map(([supplier, item, unit, del, inv, agreed, price, invoice], i) => ({
  i,
  supplier,
  item,
  unit,
  invoice,
  del: tenths(del),
  inv: tenths(inv),
  agreed: cents(agreed),
  price: cents(price),
}))

// A line charged twice: an earlier line on the same invoice bills the same item, quantity and price.
for (const l of LINES) {
  l.twice = LINES.some((e) => e.i < l.i && e.invoice === l.invoice && e.item === l.item && e.inv === l.inv && e.price === l.price)
}

/**
 * Every line at one tolerance (t10 = tolerance x 10, an integer 0 to 50).
 * status: 'ok' | 'within' (off, but at or below the tolerance) | 'short' | 'price' | 'twice' | 'noprice'
 * over: euro cents the restaurant would pay too much on this line if it is flagged.
 * pct: how far off the line is, in percent (one decimal), for 'short', 'price' and 'within'.
 */
function judge(l, t10) {
  if (l.twice) return { status: 'twice', over: Math.round((l.inv * l.price) / 10) }
  if (l.agreed == null) return { status: 'noprice', over: 0 }
  const checks = []
  if (l.inv > l.del) {
    // Off by more than the tolerance: (inv - del) / del > t, kept in integers.
    const flagged = l.del === 0 || (l.inv - l.del) * 1000 > t10 * l.del
    checks.push({ kind: 'short', flagged, pct: l.del ? ((l.inv - l.del) * 100) / l.del : Infinity, over: Math.round(((l.inv - l.del) * l.price) / 10) })
  }
  if (l.price > l.agreed) {
    const flagged = (l.price - l.agreed) * 1000 > t10 * l.agreed
    checks.push({ kind: 'price', flagged, pct: ((l.price - l.agreed) * 100) / l.agreed, over: Math.round((l.inv * (l.price - l.agreed)) / 10) })
  }
  if (!checks.length) return { status: 'ok', over: 0 }
  const hit = checks.filter((c) => c.flagged)
  if (!hit.length) return { status: 'within', over: 0, pct: Math.max(...checks.map((c) => c.pct)), off: checks.reduce((s, c) => s + c.over, 0) }
  hit.sort((a, b) => b.over - a.over)
  return { status: hit[0].kind, over: hit.reduce((s, c) => s + c.over, 0), pct: hit[0].pct }
}

export function check(tolerance) {
  const t10 = Math.round(Math.min(MAX, Math.max(MIN, tolerance)) * 10)
  const groups = []
  for (const l of LINES) {
    let g = groups.find((x) => x.supplier === l.supplier)
    if (!g) groups.push((g = { supplier: l.supplier, invoice: l.invoice, lines: [], over: 0, flagged: 0 }))
    const v = { ...l, ...judge(l, t10) }
    g.lines.push(v)
    if (v.over) {
      g.over += v.over
      g.flagged += 1
    }
  }
  const flagged = groups.reduce((s, g) => s + g.flagged, 0)
  const over = groups.reduce((s, g) => s + g.over, 0)
  const emails = groups.filter((g) => g.flagged).length
  const noprice = LINES.filter((l) => l.agreed == null && !l.twice).length
  return { t10, groups, flagged, over, emails, noprice, lines: LINES.length }
}

// ---- Words. English, euros. ----

export const euro = (c) => '€' + (c / 100).toFixed(2)
const qty = (t) => (t % 10 ? (t / 10).toFixed(1) : String(t / 10))
// A quantity with its unit: "4 trays", "12 bunches", "12.6 kg", "48 each".
const amount = (t, unit) => {
  const n = qty(t)
  if (unit === 'kg' || unit === 'each' || t === 10) return `${n} ${unit}`
  return `${n} ${unit === 'bunch' ? 'bunches' : unit + 's'}`
}
const pct = (p) => '+' + (Math.round(p * 10) / 10).toFixed(1) + '%'
export const tol = (t10) => (t10 / 10).toFixed(1) + '%'

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

const VERDICT = {
  ok: 'Matches',
  within: 'Within tolerance',
  short: 'Short delivery',
  price: 'Above agreed price',
  twice: 'Charged twice',
  noprice: 'No agreed price',
}

function detail(v) {
  const per = `a ${v.unit === 'each' ? 'piece' : v.unit}`
  switch (v.status) {
    case 'twice':
      return `Second line for ${amount(v.inv, v.unit)} on the same invoice, nothing more delivered`
    case 'noprice':
      return `Invoiced ${euro(v.price)} ${per}. Not judged until a price is on file`
    case 'short':
      return `Invoiced ${amount(v.inv, v.unit)}, delivered ${amount(v.del, v.unit)} (${pct(v.pct)})`
    case 'price':
      return `<s class="struck">${euro(v.price)}</s> ${per}, agreed ${euro(v.agreed)} (${pct(v.pct)})`
    case 'within':
      return v.inv > v.del
        ? `Invoiced ${amount(v.inv, v.unit)}, delivered ${amount(v.del, v.unit)} (${pct(v.pct)})`
        : `${euro(v.price)} ${per}, agreed ${euro(v.agreed)} (${pct(v.pct)})`
    default:
      return `${amount(v.inv, v.unit)} at ${euro(v.price)} ${per}, as delivered and agreed`
  }
}

/** The figures above the list. */
export function renderTotals(r) {
  return (
    `<div class="total"><span class="total-n">${r.flagged}</span> <span class="total-u">of ${r.lines} lines flagged</span></div>` +
    `<div class="total"><span class="total-n total-over">${euro(r.over)}</span> <span class="total-u">to claim back</span></div>` +
    `<div class="total"><span class="total-n">${r.emails}</span> <span class="total-u">claim email${r.emails === 1 ? '' : 's'} drafted</span></div>`
  )
}

/** One block per supplier: the claim email's subject line, then its invoice lines. */
export function renderGroups(r) {
  return r.groups
    .map((g) => {
      const head = g.flagged
        ? `<span class="claim">Claim email: ${g.flagged} line${g.flagged === 1 ? '' : 's'}, ${euro(g.over)}</span>`
        : `<span class="claim claim-none">No claim</span>`
      const rows = g.lines
        .map((v) => {
          const sum = v.over ? euro(v.over) : v.status === 'within' ? `${euro(v.off)} not flagged` : ''
          return (
            `<li class="line is-${v.status}">` +
            `<span class="line-item">${esc(v.item)}</span>` +
            `<span class="line-verdict">${VERDICT[v.status]}</span>` +
            `<span class="line-detail">${detail(v)}</span>` +
            `<span class="line-amount">${sum}</span>` +
            `</li>`
          )
        })
        .join('')
      return (
        `<section class="supplier${g.flagged ? ' has-claim' : ''}" aria-label="${esc(g.supplier)}">` +
        `<h3 class="supplier-head"><span class="supplier-name">${esc(g.supplier)} <span class="mono">${esc(g.invoice)}</span></span>${head}</h3>` +
        `<ul class="lines">${rows}</ul></section>`
      )
    })
    .join('')
}
