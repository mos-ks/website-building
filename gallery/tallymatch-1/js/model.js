// The hero's model: one real week of invoice lines from a bistro in early access (data/week.csv),
// judged the way Tallymatch judges them, for every tolerance from 0 to 5 percent.
// The page computes nothing else; tools/render-hero.mjs prerenders the same view into index.html and
// tools/test.mjs checks this copy of the data against data/week.csv.
//
// Money is held in cents and quantities in tenths, so every comparison is exact integer arithmetic:
// a line is claimed when its overcharge is more than the tolerance times what it should cost.

/** supplier, item, unit, delivered, invoiced, agreed €/unit (null: none on file), invoiced €/unit, invoice. */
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
  ['Northgate Wholesale', 'Olive oil 5L', 'tin', 2, 2, 38, 38, 'NW-7731'],
  ['Northgate Wholesale', 'Flour T55 25kg', 'sack', 3, 3, 21, 21.5, 'NW-7731'],
].map(([supplier, item, unit, delivered, invoiced, agreed, price, invoice]) => ({
  supplier, item, unit, delivered, invoiced, agreed, price, invoice,
}))

/** The control: tolerance in tenths of a percent, 0 to 50. The page rests at 2.0 percent. */
export const MIN = 0
export const MAX = 50
export const REST = 20

const cents = (euros) => Math.round(euros * 100)
const tenths = (qty) => Math.round(qty * 10)

/** What each line is, independent of the tolerance. */
export const JUDGED = LINES.map((line, i) => {
  const billed = tenths(line.invoiced) * cents(line.price) // cents x 10
  if (line.agreed === null) return { ...line, kind: 'no-price', over: 0, expected: 0, billed }
  const expected = tenths(line.delivered) * cents(line.agreed)
  const over = billed - expected
  // Charged twice: the same item, quantity and price already billed on an earlier line of the same invoice.
  const twice = LINES.slice(0, i).some(
    (o) => o.invoice === line.invoice && o.item === line.item && o.invoiced === line.invoiced && o.price === line.price,
  )
  let kind = 'match'
  if (over > 0) {
    if (twice) kind = 'twice'
    else if (line.invoiced > line.delivered) kind = 'short'
    else kind = 'price'
  }
  return { ...line, kind, over, expected, billed }
})

/** A line's difference from what it should cost, in percent; Infinity when nothing was due. */
export const percentOf = (l) => (l.expected === 0 ? Infinity : (l.over / l.expected) * 100)

/** Claimed at tolerance t (tenths of a percent): off by more than t. At or below t is rounding or weight. */
export const claimed = (l, t) => l.over > 0 && (l.expected === 0 || l.over * 1000 > t * l.expected)

const euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' })
export const money = (c10) => euro.format(c10 / 1000)
const qty = (n) => new Intl.NumberFormat('en-IE', { maximumFractionDigits: 1 }).format(n)
const pct = (p) => `+${p.toFixed(1)}%`
export const tolerance = (t) => `${(t / 10).toFixed(1)}%`

const UNIT = { each: '', kg: ' kg', litre: ' l', tray: ' trays', bunch: ' bunches', tin: ' tins', sack: ' sacks' }

function note(l) {
  const per = l.unit === 'each' ? '' : `/${l.unit}`
  switch (l.kind) {
    case 'short':
      return `${qty(l.invoiced)}${UNIT[l.unit]} invoiced, ${qty(l.delivered)} delivered, ${pct(percentOf(l))}`
    case 'price':
      return `${euro.format(l.price)}${per}, agreed ${euro.format(l.agreed)}, ${pct(percentOf(l))}`
    case 'twice':
      return `${qty(l.invoiced)}${UNIT[l.unit]} billed again, none delivered`
    case 'no-price':
      return `${euro.format(l.price)}${per}, no price on file`
    default:
      return ''
  }
}

const VERDICT = { short: 'Short delivery', price: 'Above agreed price', twice: 'Charged twice', 'no-price': 'No agreed price' }

/** Everything the panel shows at tolerance t. */
export function view(t) {
  const groups = []
  for (const l of JUDGED) {
    let g = groups.find((x) => x.supplier === l.supplier)
    if (!g) groups.push((g = { supplier: l.supplier, invoice: l.invoice, matched: 0, claim: 0, rows: [] }))
    if (l.kind === 'match') {
      g.matched++
      continue
    }
    const on = claimed(l, t)
    const state = l.kind === 'no-price' ? 'no-price' : on ? 'claim' : 'within'
    if (on) g.claim += l.over
    g.rows.push({
      item: l.item,
      note: note(l),
      verdict: state === 'within' ? `Within ${tolerance(t)}` : VERDICT[l.kind],
      amount: on ? money(l.over) : '–',
      state,
    })
  }
  const rows = groups.flatMap((g) => g.rows)
  const lines = rows.filter((r) => r.state === 'claim').length
  const total = groups.reduce((s, g) => s + g.claim, 0)
  const emails = groups.filter((g) => g.claim > 0).length
  return { t, groups, lines, total, emails }
}

/** Lines whose difference is 5 percent or less: one tick each on the tolerance scale. */
export const TICKS = JUDGED.filter((l) => l.over > 0 && percentOf(l) <= MAX / 10).map((l) => ({
  item: l.item,
  x: (percentOf(l) / (MAX / 10)) * 1000,
  line: l,
}))
export const OVER_SCALE = JUDGED.filter((l) => l.over > 0 && percentOf(l) > MAX / 10).length

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

/** The panel's supplier groups as HTML: the same markup the server file holds at rest. */
export function renderGroups(v) {
  return v.groups
    .map(
      (g) => `<li class="group">
<p class="group-head"><span class="group-name">${esc(g.supplier)}</span> <span class="group-meta"><span class="mono">${esc(g.invoice)}</span>${
        g.matched ? ` <span>${plural(g.matched, 'line', 'lines')} matched</span>` : ''
      }</span><span class="group-claim${g.claim ? '' : ' is-none'}">${g.claim ? `Claim ${money(g.claim)}` : 'No claim'}</span></p>
<ul class="lines">${g.rows
        .map(
          (r) =>
            `<li class="line is-${r.state}"><span class="line-name">${esc(r.item)}</span><span class="line-note">${esc(r.note)}</span><span class="line-verdict">${esc(r.verdict)}</span><span class="line-amount">${esc(r.amount)}</span></li>`,
        )
        .join('')}</ul>
</li>`,
    )
    .join('\n')
}

/** The panel's result: what the owner takes away at this tolerance. */
export function renderResult(v) {
  return `<span class="result-emails">${plural(v.emails, 'claim email', 'claim emails')}</span><span class="result-detail">${plural(v.lines, 'line', 'lines')} claimed, ${money(v.total)}</span>`
}

/** The slider's value text for screen readers. */
export const valueText = (v) =>
  `${tolerance(v.t)} tolerance: ${plural(v.lines, 'line', 'lines')} claimed, ${money(v.total)}, ${plural(v.emails, 'claim email', 'claim emails')}`
