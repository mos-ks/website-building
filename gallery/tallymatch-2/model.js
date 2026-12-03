// The hero's model: one real week from a bistro in early access (data/week.csv), checked the way
// Tallymatch checks it. Every figure on the hero comes from here; tools/check-model.mjs compares
// LINES with the CSV and the prerendered page with checkWeek(REST).
//
// Rules (product.md):
// - short delivery: more invoiced than delivered. Off by (invoiced - delivered) / delivered.
// - price above agreed: invoiced price over the agreed one. Off by (invoiced - agreed) / agreed.
// - charged twice: a line repeating an earlier line of the same invoice (same item) with nothing
//   delivered against it. Always claimed: the whole line is too much.
// - no agreed price: not judged, Tallymatch asks for one.
// A difference at or below the tolerance is rounding or weight and is not flagged.

/** supplier, item, unit, delivered, invoiced, agreed €, invoiced €, invoice no: as in data/week.csv. */
export const LINES = [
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
  ['Northgate Wholesale', 'Olive oil 5L', 'tin', 2, 2, 38.0, 38.0, 'NW-7731'],
  ['Northgate Wholesale', 'Flour T55 25kg', 'sack', 3, 3, 21.0, 21.5, 'NW-7731'],
].map(([supplier, item, unit, delivered, invoiced, agreed, price, invoice], index) => ({
  index, supplier, item, unit, delivered, invoiced, agreed, price, invoice,
}))

/** The slider: tolerance in percent, 0 to 5 in tenths. The page rests at REST. */
export const MIN = 0
export const MAX = 5
export const STEP = 0.1
export const REST = 2

/** Cents, so sums are exact. */
const cents = (euros) => Math.round(euros * 100)

/**
 * What a line is before any tolerance: its kind, how far it is off in percent, and what is too
 * much in cents. Kinds: 'match', 'short', 'price', 'twice', 'unpriced'.
 */
export function judge(line, lines = LINES) {
  if (line.agreed == null) return { kind: 'unpriced', off: null, over: 0 }
  const earlier = lines.find(
    (o) => o.index < line.index && o.invoice === line.invoice && o.item === line.item && o.unit === line.unit,
  )
  if (earlier && line.delivered === 0 && line.invoiced > 0) {
    return { kind: 'twice', off: null, over: cents(line.invoiced * line.price) }
  }
  const paid = cents(line.invoiced * line.price)
  if (line.invoiced > line.delivered) {
    const off = ((line.invoiced - line.delivered) / line.delivered) * 100
    return { kind: 'short', off, over: paid - cents(line.delivered * line.price) }
  }
  if (line.price > line.agreed) {
    const off = ((line.price - line.agreed) / line.agreed) * 100
    return { kind: 'price', off, over: paid - cents(line.invoiced * line.agreed) }
  }
  return { kind: 'match', off: 0, over: 0 }
}

/** Is a judged line flagged at this tolerance (percent)? Rounded to a thousandth of a percent, so 5.000 at 5 is not. */
export function flagged(j, tolerance) {
  if (j.kind === 'twice') return true
  if (j.kind === 'short' || j.kind === 'price') return Math.round(j.off * 1000) > Math.round(tolerance * 1000)
  return false
}

/** The whole week at one tolerance: per supplier its lines and its claim, and the totals. */
export function checkWeek(tolerance, lines = LINES) {
  const suppliers = []
  for (const line of lines) {
    let s = suppliers.find((x) => x.name === line.supplier)
    if (!s) suppliers.push((s = { name: line.supplier, invoice: line.invoice, lines: [], matched: 0, claim: 0, claimed: 0 }))
    const j = judge(line, lines)
    const flag = flagged(j, tolerance)
    s.lines.push({ ...line, ...j, flag })
    if (j.kind === 'match') s.matched++
    if (flag) {
      s.claim += j.over
      s.claimed++
    }
  }
  const total = suppliers.reduce((a, s) => a + s.claim, 0)
  const claimed = suppliers.reduce((a, s) => a + s.claimed, 0)
  const emails = suppliers.filter((s) => s.claimed > 0).length
  const unpriced = suppliers.reduce((a, s) => a + s.lines.filter((l) => l.kind === 'unpriced').length, 0)
  return { tolerance, suppliers, total, claimed, emails, unpriced, count: lines.length }
}

// Words and numbers as the page prints them (English, euros).
const two = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const one = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const qty = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 })

export const euros = (c) => `€${two.format(c / 100)}`
export const percent = (p) => `${one.format(p)}%`
export const plural = (n, one_, many) => `${n} ${n === 1 ? one_ : many}`

/** The detail beside a line's name: what the documents say. */
export function detail(l) {
  const u = l.unit === 'each' ? '' : ` ${l.unit}`
  if (l.kind === 'unpriced') return `${qty.format(l.invoiced)}${u} at €${two.format(l.price)}`
  if (l.kind === 'twice') return `repeated, ${qty.format(l.delivered)} delivered`
  if (l.kind === 'short') return `${qty.format(l.invoiced)}${u} billed, ${qty.format(l.delivered)} delivered`
  if (l.kind === 'price') return `€${two.format(l.price)} a ${l.unit}, agreed €${two.format(l.agreed)}`
  return ''
}

/** The verdict at the right of a line: what it is off by and whether it is claimed. */
export function verdict(l) {
  if (l.kind === 'unpriced') return 'no agreed price'
  if (l.kind === 'twice') return 'charged twice'
  const off = `+${percent(l.off)}`
  return l.flag ? off : `${off}, within`
}

export function amount(l) {
  if (l.kind === 'unpriced') return 'ask'
  return l.flag ? euros(l.over) : '–'
}

export function claimText(s) {
  return s.claimed > 0 ? `claim ${euros(s.claim)}` : 'no claim'
}

export function matchedText(s) {
  return s.matched > 0 ? `${plural(s.matched, 'more line matches', 'more lines match')}` : 'no other lines'
}

export function totalSub(w) {
  return `${plural(w.claimed, 'line', 'lines')} · ${plural(w.emails, 'claim email', 'claim emails')}`
}

export function lineClass(l) {
  return `line${l.flag ? ' is-flag' : ''}${l.kind === 'unpriced' ? ' is-ask' : ''}`
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * The panel's groups as HTML at one tolerance: what the page ships prerendered between its
 * hero markers (tools/render-hero.mjs writes it). Lines that match at any tolerance are folded into
 * their supplier's line; every line that can be flagged keeps its row, so the panel's height stays.
 */
export function renderGroups(w) {
  return w.suppliers
    .map((s) => {
      const rows = s.lines
        .filter((l) => l.kind !== 'match')
        .map(
          (l) =>
            `<li class="${lineClass(l)}" data-line="${l.index}"><span class="line-name">${esc(l.item)} <span class="line-detail">${esc(detail(l))}</span></span><span class="line-verdict">${esc(verdict(l))}</span><span class="line-amount">${esc(amount(l))}</span></li>`,
        )
        .join('')
      return `<li class="group" data-supplier="${esc(s.name)}"><p class="group-head"><span class="group-name">${esc(s.name)}</span><span class="group-meta"><span class="mono">${esc(s.invoice)}</span> · ${esc(matchedText(s))}</span><span class="claim${s.claimed ? '' : ' is-none'}">${esc(claimText(s))}</span></p><ul class="lines">${rows}</ul></li>`
    })
    .join('\n')
}
