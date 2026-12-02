// The hero's model: one real week of invoice lines from a bistro in early access (data/week.csv),
// checked the way Tallymatch checks them. Used by the page (hero.js) and by the tests (tools/test.mjs),
// which also confirm that WEEK matches the CSV and that the HTML the server sends shows check(DEFAULT).
//
// Money is held in cents and deviations in basis points, so 5.00 % is exactly 500 and a line exactly
// at the tolerance is never flagged by a rounding error.

/** supplier, item, unit, delivered, invoiced, agreed price (null: none on file), invoiced price, invoice */
export const WEEK = [
  ['Riverside Produce', 'Shallots', 'kg', 10, 10, 3.2, 3.2, 'RP-4471'],
  ['Riverside Produce', 'Lemons', 'each', 40, 48, 0.35, 0.35, 'RP-4471'],
  ['Riverside Produce', 'Flat parsley', 'bunch', 12, 12, 0.9, 0.95, 'RP-4471'],
  ['Riverside Produce', 'Heritage tomatoes', 'kg', 6, 6, null, 6.8, 'RP-4471'],
  ['Hollin Dairy', 'Double cream 1L', 'litre', 8, 8, 4.1, 4.1, 'HD-0912'],
  ['Hollin Dairy', 'Unsalted butter', 'kg', 5, 5, 9.4, 9.58, 'HD-0912'],
  ['Hollin Dairy', 'Eggs tray of 30', 'tray', 4, 4, 8.2, 8.2, 'HD-0912'],
  ['Hollin Dairy', 'Eggs tray of 30', 'tray', 0, 4, 8.2, 8.2, 'HD-0912'],
  ['Baxter Meats', 'Chicken thighs', 'kg', 12, 12.6, 7.9, 7.9, 'BM-2203'],
  ['Baxter Meats', 'Beef shin', 'kg', 8, 8, 11.5, 12.4, 'BM-2203'],
  ['Baxter Meats', 'Pork belly', 'kg', 6, 6.1, 9.8, 9.8, 'BM-2203'],
  ['Coastline Fish', 'Hake fillet', 'kg', 4, 4, 18.5, 18.5, 'CF-1180'],
  ['Coastline Fish', 'Mussels', 'kg', 10, 10, 4.6, 5.2, 'CF-1180'],
  ['Northgate Wholesale', 'Olive oil 5L', 'tin', 2, 2, 38, 38, 'NW-7731'],
  ['Northgate Wholesale', 'Flour T55 25kg', 'sack', 3, 3, 21, 21.5, 'NW-7731'],
]

/** The slider runs over the product's range, 0 to 5 %, in tenths of a percent. */
export const MIN = 0
export const MAX = 50
/** The setting the server renders and the page rests at: 2.0 %. */
export const DEFAULT = 20

const cents = (x) => Math.round(x * 100)

/**
 * One line, judged once. kind: 'ok' (matches), 'none' (no agreed price: not judged), 'twice' (the same
 * item on the same invoice again, with nothing delivered against it), 'short' (more invoiced than
 * delivered) or 'price' (above the agreed price). bp: how far the line is off, in basis points.
 */
function judge(row, index, all) {
  const [supplier, item, unit, delivered, invoiced, agreed, price, invoice] = row
  const line = { index, supplier, item, unit, delivered, invoiced, agreed, price, invoice }
  if (agreed === null) return { ...line, kind: 'none', over: 0, bp: 0 }
  const due = cents(delivered * agreed)
  const billed = cents(invoiced * price)
  const over = billed - due
  if (over <= 0) return { ...line, kind: 'ok', over: 0, bp: 0 }
  const repeated = all.some((r, j) => j < index && r[0] === supplier && r[1] === item && r[7] === invoice)
  if (repeated && delivered === 0) return { ...line, kind: 'twice', over, bp: Infinity }
  const kind = invoiced > delivered ? 'short' : 'price'
  return { ...line, kind, over, bp: Math.round((over / due) * 10000) }
}

export const LINES = WEEK.map((row, i, all) => judge(row, i, all))

/**
 * Everything the hero shows for one tolerance (in tenths of a percent). A difference at or below the
 * tolerance is rounding or weight and is not flagged; a line charged twice is flagged at every setting.
 */
export function check(tenths) {
  const t = Math.min(MAX, Math.max(MIN, Math.round(tenths)))
  const limit = t * 10
  const lines = LINES.map((l) => {
    let verdict = l.kind
    if ((l.kind === 'short' || l.kind === 'price') && l.bp <= limit) verdict = 'within'
    return { ...l, verdict, flagged: verdict === 'short' || verdict === 'price' || verdict === 'twice' }
  })
  const suppliers = []
  for (const l of lines) {
    let s = suppliers.find((x) => x.name === l.supplier)
    if (!s) suppliers.push((s = { name: l.supplier, invoice: l.invoice, lines: [], claim: 0, flagged: 0 }))
    s.lines.push(l)
    if (l.flagged) {
      s.claim += l.over
      s.flagged += 1
    }
  }
  const flagged = lines.filter((l) => l.flagged)
  return {
    tenths: t,
    lines,
    suppliers,
    flagged: flagged.length,
    total: flagged.reduce((a, l) => a + l.over, 0),
    emails: suppliers.filter((s) => s.flagged > 0).length,
    unjudged: lines.filter((l) => l.verdict === 'none').length,
  }
}

// Words and numbers, in the page's one language (English, euros).
export const euro = (c) => '€' + (c / 100).toFixed(2)
export const pct = (bp) => (bp / 100).toFixed(1) + ' %'
export const tol = (tenths) => (tenths / 10).toFixed(1) + ' %'
const PLURAL = { each: '', kg: 'kg', litre: 'litres', tray: 'trays', bunch: 'bunches', tin: 'tins', sack: 'sacks' }
const SINGULAR = { each: '', kg: 'kg', litre: 'litre', tray: 'tray', bunch: 'bunch', tin: 'tin', sack: 'sack' }
/** "12.6 kg", "4 trays", "48" (items counted each). */
const qty = (n, unit) => [String(n), (n === 1 ? SINGULAR : PLURAL)[unit] ?? unit].filter(Boolean).join(' ')
const per = (unit) => (unit === 'each' ? 'each' : `per ${SINGULAR[unit] ?? unit}`)

/** The short verdict at the right of a row, and the detail under or beside the item's name. */
export function words(l, tenths) {
  const at = `${euro(cents(l.price))} ${per(l.unit)}`
  switch (l.verdict) {
    case 'none':
      return { verdict: 'No agreed price', detail: `${qty(l.invoiced, l.unit)} at ${at}, not judged` }
    case 'ok':
      return { verdict: 'Matches', detail: '' }
    case 'twice':
      return { verdict: euro(l.over), detail: `Charged twice: ${qty(l.invoiced, l.unit)} again, none delivered` }
    case 'short':
      return { verdict: euro(l.over), detail: `Short: ${qty(l.invoiced, l.unit)} invoiced, ${qty(l.delivered, l.unit)} delivered, +${pct(l.bp)}` }
    case 'price':
      return { verdict: euro(l.over), detail: `Price: ${at}, ${euro(cents(l.agreed))} agreed, +${pct(l.bp)}` }
    case 'within': {
      const what = l.kind === 'short' ? `${qty(l.invoiced, l.unit)} invoiced, ${qty(l.delivered, l.unit)} delivered` : `${at}, ${euro(cents(l.agreed))} agreed`
      return { verdict: `Within ${tol(tenths)}`, detail: `${what}, +${pct(l.bp)}` }
    }
  }
}

/** The bar on the 0 to 10 % scale: its length in percent of the track, and whether it runs past the end. */
export const SCALE_BP = 1000
export function bar(l) {
  if (l.kind === 'none') return null
  if (l.kind === 'ok') return { length: 0, past: false }
  const past = l.bp > SCALE_BP
  return { length: past ? 100 : (l.bp / SCALE_BP) * 100, past }
}

/** The panel's summary line. */
export function summary(r) {
  if (r.flagged === 0) return 'No lines over the tolerance'
  return `${r.flagged} ${r.flagged === 1 ? 'line' : 'lines'} flagged, ${euro(r.total)} in ${r.emails} claim ${r.emails === 1 ? 'email' : 'emails'}`
}
export const claimWords = (s) => (s.flagged ? `Claim ${euro(s.claim)}` : 'No claim')
