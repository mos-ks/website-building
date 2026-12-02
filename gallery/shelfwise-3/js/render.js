// The reorder list's markup for one delivery day. The same function wrote the finished state into
// index.html (tools/prerender.mjs) and redraws the list in the browser, so both always agree.
// No inline styles: marks are placed with SVG attributes.
import { WIDTH, dayLineX, groups, marks, rangeText, state, verdict } from './model.js'

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

function strip(p, d) {
  const m = marks(p)
  const parts = [`<rect class="strip-base" x="0" y="5.5" width="${WIDTH}" height="1"/>`]
  if (m.range) parts.push(`<rect class="strip-range" x="${m.range.x}" y="3" width="${m.range.width}" height="6"/>`)
  if (m.tick) parts.push(`<rect class="strip-tick" x="${m.tick.x}" y="0" width="2" height="12"/>`)
  parts.push(`<rect class="strip-day" x="${dayLineX(d)}" y="0" width="2" height="12"/>`)
  return `<svg class="strip" viewBox="0 0 ${WIDTH} 12" preserveAspectRatio="none" aria-hidden="true" focusable="false">${parts.join('')}</svg>`
}

export function listHTML(d) {
  return groups()
    .map(
      ({ supplier, products }) =>
        `<li class="supplier"><p class="supplier-name">${esc(supplier)}</p><ul class="rows">${products
          .map(
            (p) =>
              `<li class="row" data-state="${state(p, d)}"><span class="row-name">${esc(p.name)}</span><span class="row-verdict">${esc(verdict(p, d))}</span>${strip(p, d)}<span class="row-range">${esc(rangeText(p))}</span></li>`,
          )
          .join('')}</ul></li>`,
    )
    .join('')
}
