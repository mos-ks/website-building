// The hero's model: one real week of invoice lines from a bistro in early access (data/week.csv,
// copied verbatim below), judged the way Tallymatch judges them, for any tolerance from 0 to 5 percent.
//
// Rules, from product.md:
// - Short delivery: more invoiced than the signed delivery note shows.
// - Price above agreed: invoiced unit price above the agreed price list.
// - Charged twice: the same item, quantity and price on the same invoice again, with nothing delivered.
// - A difference at or below the tolerance counts as rounding or weight and is not flagged.
// - A line with no agreed price on file is not judged: "no agreed price", and a price is asked for.
//
// Money is counted in cents and percentages in basis points, so 12.6 kg against 12 kg is exactly
// 5.00 percent and is not flagged at a 5 percent tolerance.
//
// The same module renders the panel's rows for the browser (hero.js) and for tools/render-hero.mjs,
// which writes the finished state into index.html, so the page without script shows these figures.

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

/** The control: tolerance in percent. The panel rests at REST, the setting the server renders. */
export const MIN = 0
export const MAX = 5
export const STEP = 0.5
export const REST = 2

const cents = (s) => Math.round(parseFloat(s) * 100)

export function parseWeek(csv = WEEK_CSV) {
  const [head, ...rows] = csv.trim().split(/\r?\n/)
  const keys = head.split(',')
  return rows.map((row, index) => {
    const v = Object.fromEntries(row.split(',').map((x, i) => [keys[i], x]))
    return {
      index,
      supplier: v.supplier,
      item: v.item,
      unit: v.unit,
      delivered: parseFloat(v.delivered_qty),
      invoiced: parseFloat(v.invoiced_qty),
      agreed: v.agreed_price_eur === '' ? null : cents(v.agreed_price_eur),
      price: cents(v.invoiced_price_eur),
      invoice: v.invoice_no,
    }
  })
}

export const LINES = parseWeek()

/** What each line is, independent of the tolerance: its kind, how far off it is, and the euros at stake. */
function assess(line, lines) {
  if (line.agreed === null) return { kind: 'no-price', bp: null, cents: 0 }
  const twin = lines.find(
    (o) =>
      o.index < line.index &&
      o.invoice === line.invoice &&
      o.item === line.item &&
      o.invoiced === line.invoiced &&
      o.price === line.price,
  )
  if (twin && line.delivered === 0) return { kind: 'twice', bp: null, cents: Math.round(line.invoiced * line.price) }
  const short = line.invoiced > line.delivered
  const over = line.price > line.agreed
  if (short) {
    const bp = Math.round(((line.invoiced - line.delivered) / line.delivered) * 10000)
    return { kind: 'short', bp, cents: Math.round((line.invoiced - line.delivered) * line.price) }
  }
  if (over) {
    const bp = Math.round(((line.price - line.agreed) / line.agreed) * 10000)
    return { kind: 'price', bp, cents: Math.round(line.invoiced * (line.price - line.agreed)) }
  }
  return { kind: 'match', bp: 0, cents: 0 }
}

const ASSESSED = LINES.map((l) => ({ ...l, ...assess(l, LINES) }))

/** The week judged at a tolerance in percent: per supplier its rows, its claim, and the totals. */
export function judge(tolerance) {
  const tolBp = Math.round(tolerance * 100)
  const suppliers = []
  for (const line of ASSESSED) {
    let s = suppliers.find((x) => x.name === line.supplier)
    if (!s) {
      s = { name: line.supplier, invoice: line.invoice, rows: [], matched: 0, claim: 0, flagged: 0 }
      suppliers.push(s)
    }
    if (line.kind === 'match') {
      s.matched++
      continue
    }
    const flagged = line.kind === 'twice' || ((line.kind === 'short' || line.kind === 'price') && line.bp > tolBp)
    const state = line.kind === 'no-price' ? 'ask' : flagged ? 'flag' : 'within'
    if (flagged) {
      s.claim += line.cents
      s.flagged++
    }
    s.rows.push({ ...line, state })
  }
  const flagged = suppliers.reduce((n, s) => n + s.flagged, 0)
  const claim = suppliers.reduce((n, s) => n + s.claim, 0)
  const emails = suppliers.filter((s) => s.flagged > 0).length
  const invoiced = ASSESSED.reduce((n, l) => n + Math.round(l.invoiced * l.price), 0)
  return { tolerance, suppliers, flagged, claim, emails, invoiced, lines: ASSESSED.length }
}

// ---- Words and formats -------------------------------------------------------------------------

export const euro = (c) => '€' + (c / 100).toFixed(2)
const qty = (n) => String(Math.round(n * 100) / 100)
export const pct = (t) => t.toFixed(1) + '%'
const PER = { kg: 'a kg', each: 'each', bunch: 'a bunch', tray: 'a tray', sack: 'a sack', tin: 'a tin', litre: 'a litre' }
const UNIT = { kg: ' kg', each: '', bunch: ' bunches', tray: ' trays', sack: ' sacks', tin: ' tins', litre: ' litres' }
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

function verdict(row, tolerance) {
  if (row.state === 'ask') return 'No agreed price'
  if (row.state === 'within') return 'Within ' + pct(tolerance)
  return { short: 'Short delivery', price: 'Above agreed price', twice: 'Charged twice' }[row.kind]
}

function detail(row) {
  if (row.kind === 'no-price') return `${euro(row.price)} ${PER[row.unit]}, add a price`
  if (row.kind === 'twice') return `${qty(row.invoiced)}${UNIT[row.unit]} again, none delivered`
  if (row.kind === 'short')
    return `${qty(row.invoiced)}${UNIT[row.unit]} invoiced, ${qty(row.delivered)} delivered`
  return `${euro(row.price)} ${PER[row.unit]}, agreed ${euro(row.agreed)}`
}

function rowHtml(row, tolerance) {
  const off = row.bp === null ? '' : '+' + (row.bp / 100).toFixed(1) + '%'
  const amount =
    row.state === 'flag' ? euro(row.cents) : row.state === 'within' ? 'not claimed' : 'not judged'
  return (
    `<li class="row is-${row.state}">` +
    `<span class="row-item">${esc(row.item)}</span>` +
    `<span class="row-verdict">${esc(verdict(row, tolerance))}</span>` +
    `<span class="row-detail">${esc(detail(row))}</span>` +
    `<span class="row-off">${off}</span>` +
    `<span class="row-eur">${amount}</span>` +
    `</li>`
  )
}

/** The supplier groups, as HTML. */
export function rowsHtml(tolerance) {
  const w = judge(tolerance)
  return w.suppliers
    .map(
      (s) =>
        `<li class="sup${s.flagged ? ' has-claim' : ''}">` +
        `<div class="sup-head">` +
        `<span class="sup-name">${esc(s.name)}</span>` +
        `<span class="sup-inv mono">${esc(s.invoice)}</span>` +
        `<span class="sup-matched">${s.matched} matched</span>` +
        `<span class="sup-claim">${s.flagged ? 'Claim ' + euro(s.claim) : 'No claim'}</span>` +
        `</div>` +
        `<ul class="rows">${s.rows.map((r) => rowHtml(r, tolerance)).join('')}</ul>` +
        `</li>`,
    )
    .join('')
}

/** The total line: what the owner takes away at this tolerance. */
export function totalHtml(tolerance) {
  const w = judge(tolerance)
  return (
    `<span class="total-eur">${euro(w.claim)}</span>` +
    `<span class="total-words">to claim on ${plural(w.flagged, 'line', 'lines')}, ` +
    `${plural(w.emails, 'claim email', 'claim emails')} drafted</span>`
  )
}

export function summaryText() {
  const w = judge(REST)
  return `${w.lines} invoice lines from ${w.suppliers.length} suppliers, ${euro(w.invoiced)} invoiced`
}
