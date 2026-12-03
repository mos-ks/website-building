// The hero's model: one real week of invoice lines from a bistro in early access (data/week.csv),
// checked the way Tallymatch checks them. The page computes nothing else; every figure in the hero
// comes from here. Works in the browser and in Node (tools/check-site.mjs renders it to compare
// with the prerendered HTML).

// A copy of data/week.csv. If the CSV changes, paste it here again; tools/check-site.mjs fails when
// the two differ.
export const WEEK_CSV = `supplier,item,unit,delivered_qty,invoiced_qty,agreed_price_eur,invoiced_price_eur,invoice_no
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
Northgate Wholesale,Flour T55 25kg,sack,3,3,21.00,21.50,NW-7731
`

/** The tolerance the page rests at, in tenths of a percent (20 = 2.0%). */
export const REST = 20
/** The slider runs from 0 to 5.0% in steps of 0.1%, as the product does (0 to 5 percent). */
export const MAX = 50
/** Bars run from 0 to 10% over; a line further over fills the bar and says its figure. */
export const SCALE = 10

const cents = (x) => Math.round(x * 100)

export function parse(csv) {
  const [head, ...rows] = csv.trim().split(/\r?\n/)
  const keys = head.split(',')
  return rows.map((row) => {
    const v = row.split(',')
    const o = Object.fromEntries(keys.map((k, i) => [k, v[i]]))
    return {
      supplier: o.supplier,
      item: o.item,
      unit: o.unit,
      delivered: Number(o.delivered_qty),
      invoiced: Number(o.invoiced_qty),
      agreed: o.agreed_price_eur === '' ? null : Number(o.agreed_price_eur),
      price: Number(o.invoiced_price_eur),
      invoice: o.invoice_no,
    }
  })
}

/**
 * Each line judged once, independent of the tolerance:
 * - kind 'match': nothing to claim.
 * - kind 'noprice': no agreed price on file; not judged.
 * - kind 'twice': the same item, quantity and price already on this invoice, and nothing delivered
 *   for this line. Flagged at every tolerance.
 * - kind 'short' / 'price' / 'both': overCents is what the invoice charges beyond what was delivered
 *   at the agreed price; fairCents is that fair amount, the base of the percentage.
 */
export function judge(lines) {
  return lines.map((l, i) => {
    const charged = cents(l.invoiced * l.price)
    if (l.agreed === null) return { ...l, kind: 'noprice', charged, overCents: 0, fairCents: 0 }
    const twice =
      l.delivered === 0 &&
      lines.slice(0, i).some((o) => o.invoice === l.invoice && o.item === l.item && o.invoiced === l.invoiced && o.price === l.price)
    if (twice) return { ...l, kind: 'twice', charged, overCents: charged, fairCents: 0 }
    const fairCents = cents(Math.min(l.delivered, l.invoiced) * l.agreed)
    const overCents = Math.max(0, charged - fairCents)
    const short = l.invoiced > l.delivered
    const dear = l.price > l.agreed
    const kind = overCents === 0 ? 'match' : short && dear ? 'both' : short ? 'short' : 'price'
    return { ...l, kind, charged, overCents, fairCents }
  })
}

/** Over by more than the tolerance (t in tenths of a percent)? At or below it is rounding or weight. */
export function flagged(line, t) {
  if (line.kind === 'twice') return true
  if (line.overCents === 0 || line.fairCents === 0) return false
  // overCents / fairCents > t / 1000, in whole numbers so 5.0% exactly is not above 5.0%.
  return line.overCents * 1000 > t * line.fairCents
}

/** Percent over, for the bar and the label. */
export const percentOver = (line) => (line.fairCents ? (line.overCents / line.fairCents) * 100 : Infinity)

export const LINES = judge(parse(WEEK_CSV))

/** What the hero shows at tolerance t: per supplier its claim, and the totals. */
export function at(t) {
  const suppliers = []
  for (const line of LINES) {
    let s = suppliers.find((x) => x.name === line.supplier)
    if (!s) suppliers.push((s = { name: line.supplier, invoice: line.invoice, shown: [], matches: 0, claimCents: 0, claimLines: 0 }))
    if (line.kind === 'match') {
      s.matches++
      continue
    }
    const on = flagged(line, t)
    s.shown.push({ ...line, on })
    if (on) {
      s.claimCents += line.overCents
      s.claimLines++
    }
  }
  const claims = suppliers.filter((s) => s.claimLines > 0)
  return {
    t,
    suppliers,
    lines: LINES.length,
    claims: claims.length,
    claimLines: claims.reduce((a, s) => a + s.claimLines, 0),
    claimCents: claims.reduce((a, s) => a + s.claimCents, 0),
  }
}
