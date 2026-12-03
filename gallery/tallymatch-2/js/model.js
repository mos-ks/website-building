// The hero's model: one real, anonymised week of invoice lines from a bistro in early access
// (data/week.csv, copied here verbatim because the site has no build step), judged the way
// Tallymatch judges them. Money is counted in integers (tenths of a cent) so no total drifts.
//
// A line is judged against the signed delivery note and the agreed price:
//   expected = delivered quantity x agreed price, invoiced = invoiced quantity x invoiced price.
//   excess = invoiced - expected. The line is flagged when excess / expected is above the
//   tolerance; at or below it counts as rounding or weight. A second line for the same item on the
//   same invoice with nothing delivered is a line charged twice and is always flagged.
//   A line without an agreed price is not judged ("no agreed price").

const CSV = `supplier,item,unit,delivered_qty,invoiced_qty,agreed_price_eur,invoiced_price_eur,invoice_no
Riverside Produce,Shallots,kg,10,10,3.20,3.20,RP-4471
Riverside Produce,Lemons,each,40,48,0.35,0.35,RP-4471
Riverside Produce,Flat parsley,bunch,12,12,0.90,0.95,RP-4471
Riverside Produce,Heritage tomatoes,kg,6,6,,6.80,RP-4471
Hollin Dairy,Double cream 1L,litre,8,8,4.10,4.10,HD-0912
Hollin Dairy,Unsalted butter,kg,5,5,9.40,9.58,HD-0912
Hollin Dairy,Eggs tray of 30,tray,4,4,8.20,8.20,HD-0912
Hollin Dairy,Eggs tray of 30,tray,0,4,8.20,8.20,HD-0912
Baxter Meats,Chicken thighs,kg,12,12.6,7.90,7.90,BM-2203
Baxter Meats,Beef shin,kg,8,8,11.50,12.40,BM-2203
Baxter Meats,Pork belly,kg,6,6.1,9.80,9.80,BM-2203
Coastline Fish,Hake fillet,kg,4,4,18.50,18.50,CF-1180
Coastline Fish,Mussels,kg,10,10,4.60,5.20,CF-1180
Northgate Wholesale,Olive oil 5L,tin,2,2,38.00,38.00,NW-7731
Northgate Wholesale,Flour T55 25kg,sack,3,3,21.00,21.50,NW-7731`

/** The slider: tolerance in percent. It rests at 2%, where weight noise drops out and every real overcharge stays. */
export const TOLERANCE = { min: 0, max: 5, step: 0.5, rest: 2 }

const cents = (s) => (s === '' ? null : Math.round(Number(s) * 100))
const tenths = (s) => Math.round(Number(s) * 10)

export const LINES = (() => {
  const [, ...rows] = CSV.trim().split('\n')
  const seen = new Set()
  return rows.map((row, index) => {
    const [supplier, item, unit, del, inv, agreed, price, invoice] = row.split(',')
    const line = {
      index, supplier, item, unit, invoice,
      delivered: Number(del), invoiced: Number(inv),
      agreedCents: cents(agreed), priceCents: cents(price),
    }
    const key = invoice + '|' + item
    const repeat = seen.has(key)
    seen.add(key)
    if (line.agreedCents === null) return { ...line, kind: 'noprice', excess: 0, expected: 0 }
    // Tenths of a cent: quantity in tenths x price in cents.
    const expected = tenths(del) * line.agreedCents
    const billed = tenths(inv) * line.priceCents
    const excess = billed - expected
    let kind = 'match'
    if (repeat && line.delivered === 0) kind = 'twice'
    else if (excess > 0) kind = line.invoiced > line.delivered ? 'short' : 'price'
    return { ...line, kind, excess, expected }
  })
})()

export const SUPPLIERS = [...new Set(LINES.map((l) => l.supplier))].map((name) => ({
  name,
  invoice: LINES.find((l) => l.supplier === name).invoice,
}))

/** Lines the hero lists: every line that differs, and the one without an agreed price. */
export const SHOWN = LINES.filter((l) => l.kind !== 'match')
export const MATCHED = LINES.filter((l) => l.kind === 'match').length

/** Is the line flagged at tolerance t (percent)? At or below the tolerance is not flagged. */
export function flagged(line, t) {
  if (line.kind === 'twice') return true
  if (line.kind === 'match' || line.kind === 'noprice') return false
  // excess / expected > t / 100, in integers: t in tenths of a percent.
  return line.excess * 1000 > Math.round(t * 10) * line.expected
}

/** Deviation in percent, for display; null for a line charged twice or not judged. */
export function deviation(line) {
  if (line.kind === 'twice' || line.kind === 'noprice' || !line.expected) return null
  return (line.excess / line.expected) * 100
}

/** The euros a line adds to the claim (tenths of a cent to euros). */
export const euros = (tenthsOfCent) => tenthsOfCent / 1000

/** Everything the hero shows for one tolerance. */
export function stateAt(t) {
  const lines = SHOWN.map((l) => ({ line: l, flagged: flagged(l, t) }))
  const suppliers = SUPPLIERS.map((s) => {
    const own = lines.filter((x) => x.line.supplier === s.name && x.flagged)
    return { ...s, count: own.length, total: own.reduce((sum, x) => sum + x.line.excess, 0) }
  })
  const hit = lines.filter((x) => x.flagged)
  return {
    t,
    lines,
    suppliers,
    count: hit.length,
    total: hit.reduce((sum, x) => sum + x.line.excess, 0),
    claimed: suppliers.filter((s) => s.count > 0).length,
  }
}

// Words and number formats, shared by the server-side markup (tools/render-hero.mjs) and the browser.
const money = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' })
const qty = new Intl.NumberFormat('en-IE', { maximumFractionDigits: 1 })
const pct1 = new Intl.NumberFormat('en-IE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const pctT = new Intl.NumberFormat('en-IE', { maximumFractionDigits: 1 })

export const fmt = {
  money: (tenthsOfCent) => money.format(euros(tenthsOfCent)),
  priceCents: (c) => money.format(c / 100),
  tol: (t) => pctT.format(t) + '%',
  dev: (d) => pct1.format(d) + '% over',
}

const UNIT = { kg: 'kg', each: '', bunch: 'bunch', litre: 'litre', tray: 'tray', tin: 'tin', sack: 'sack' }
const amount = (n, unit) => (unit === 'kg' ? `${qty.format(n)} kg` : qty.format(n))

/** Why a line is listed, in the words of the claim. */
export function reason(line) {
  if (line.kind === 'noprice') return 'No agreed price on file'
  if (line.kind === 'twice') return `Charged twice, ${line.delivered} delivered`
  if (line.kind === 'short') return `${amount(line.invoiced, line.unit)} invoiced, ${amount(line.delivered, line.unit)} delivered`
  const per = UNIT[line.unit] ? ` a ${UNIT[line.unit]}` : ' each'
  return `${fmt.priceCents(line.priceCents)}${per}, agreed ${fmt.priceCents(line.agreedCents)}`
}

/** The verdict at the right of a line. */
export function verdict(line, isFlagged, t) {
  if (line.kind === 'noprice') return 'Not judged'
  if (isFlagged) return fmt.money(line.excess)
  return `Within ${fmt.tol(t)}`
}

export function supplierVerdict(s) {
  return s.count > 0 ? fmt.money(s.total) : 'No claim'
}

export function supplierNote(s) {
  return s.count === 0 ? 'Nothing over the tolerance' : s.count === 1 ? 'Claim email, 1 line' : `Claim email, ${s.count} lines`
}

export function summary(st) {
  const lines = st.count === 1 ? '1 line' : `${st.count} lines`
  const sup = st.claimed === 1 ? '1 supplier' : `${st.claimed} suppliers`
  return `${lines} over ${fmt.tol(st.t)}, in claim emails to ${sup}`
}

/** Where a line's tick sits on the strip, 0 to 100: 0 to 5% on the first 84, over 5% in the bin. */
export const AXIS = 84
export function tickX(line, slot) {
  const d = deviation(line)
  if (d !== null && d <= 5) return (d / 5) * AXIS
  return 89 + slot * 2.5
}
export const ruleX = (t) => (t / 5) * AXIS
