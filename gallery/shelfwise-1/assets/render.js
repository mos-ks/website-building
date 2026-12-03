// HTML for the hero's changing parts, used twice: by tools/prerender.mjs to write the finished
// state into index.html, and by hero.js when the visitor moves the slider. No inline styles: marks
// are placed with SVG attributes, colour comes from classes.
import { HORIZON, groups, lasts, status, whenText, VERDICT, counts, reorder } from './model.js'

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

/** Days to the bar's scale: 20 units a day, 0 to 14 days, and one more day for "beyond". */
const X = (days) => Math.round(Math.min(days, HORIZON + 1) * 20 * 10) / 10
const W = X(HORIZON + 1)

function bar(p, d) {
  const l = lasts(p)
  const day = `<line class="day" x1="${X(d)}" x2="${X(d)}" y1="0" y2="14" vector-effect="non-scaling-stroke"/>`
  const scale = `<rect class="track" x="0" y="6.5" width="${X(HORIZON)}" height="1"/><rect class="beyond" x="${X(HORIZON)}" y="6.5" width="${W - X(HORIZON)}" height="1"/>`
  if (!l) {
    // Nothing known: the whole range, drawn as unknown.
    return `<svg class="bar" viewBox="0 0 ${W} 14" preserveAspectRatio="none" aria-hidden="true">${scale}<line class="unknown" x1="0" x2="${W}" y1="7" y2="7" vector-effect="non-scaling-stroke"/>${day}</svg>`
  }
  const a = X(l.early)
  const b = X(l.late)
  return `<svg class="bar" viewBox="0 0 ${W} 14" preserveAspectRatio="none" aria-hidden="true">${scale}<rect class="range" x="${a}" y="3" width="${Math.max(b - a, 2)}" height="8"/><rect class="avg" x="${X(l.avg) - 1.5}" y="1" width="3" height="12"/>${day}</svg>`
}

export function rowsHtml(d) {
  return groups()
    .map(
      (g) =>
        `<li class="group"><p class="supplier">${esc(g.supplier)}</p><ul class="rows">${g.items
          .map((p) => {
            const s = status(p, d)
            return `<li class="row is-${s}"><span class="name">${esc(p.product)}</span><span class="when">${esc(whenText(p))}</span><span class="verdict">${VERDICT[s]}</span>${bar(p, d)}</li>`
          })
          .join('')}</ul></li>`,
    )
    .join('')
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

export function summaryText(d) {
  const c = counts(d)
  const parts = [`${c.out} out`, `${c.maybe} may be out`, `${c.ok} in stock`]
  if (c.history) parts.push(`${c.history} without enough history`)
  return `In ${plural(d, 'day', 'days')}: ${parts.join(', ')}.`
}

export function downloadText(d) {
  const list = reorder(d)
  const n = list.reduce((a, g) => a + g.items.length, 0)
  if (!n) return `Nothing to reorder within ${plural(d, 'day', 'days')}`
  return `Download the reorder list: ${plural(n, 'product', 'products')} from ${plural(list.length, 'supplier', 'suppliers')} (CSV)`
}

export const fileName = (d) => `reorder-list-${d}-days.csv`
