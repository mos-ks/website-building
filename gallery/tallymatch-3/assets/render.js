// Turns the model at one tolerance into the hero's HTML. The same function wrote the prerendered
// block in index.html (tools/check-site.mjs fails when they drift apart) and redraws it in the
// browser when the slider moves. No inline styles: bars are SVG with width attributes.
import { MAX, SCALE, percentOver } from './model.js'

const money = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' })
const one = new Intl.NumberFormat('en-IE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const qty = new Intl.NumberFormat('en-IE', { maximumFractionDigits: 2 })

export const euros = (c) => money.format(c / 100)
export const percent = (t) => `${one.format(t / 10)}%`

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

const per = (unit) => (unit === 'each' ? 'each' : `a ${unit}`)
const amount = (n, unit) => {
  if (unit === 'each') return qty.format(n)
  if (unit === 'kg') return `${qty.format(n)} kg`
  return `${qty.format(n)} ${unit}${n === 1 ? '' : 's'}`
}
const price = (l) => `${money.format(l.price)} ${per(l.unit)}, agreed ${money.format(l.agreed)}`

function why(l) {
  if (l.kind === 'noprice') return `${money.format(l.price)} ${per(l.unit)}, no agreed price on file`
  if (l.kind === 'twice') return `Second line for the same ${amount(l.invoiced, l.unit)}, none delivered`
  const short = `Invoiced ${amount(l.invoiced, l.unit)}, delivered ${amount(l.delivered, l.unit)}`
  if (l.kind === 'short') return short
  if (l.kind === 'price') return price(l)
  return `${short}, ${price(l)}`
}

function verdict(l) {
  if (l.kind === 'noprice') return 'not judged'
  if (l.on) return `+${euros(l.overCents)}`
  return `${euros(l.overCents)} left out`
}

function how(l) {
  if (l.kind === 'noprice') return ''
  if (l.kind === 'twice') return 'charged twice'
  return `${one.format(percentOver(l))}% over`
}

function bar(l, t) {
  if (l.kind === 'noprice') return ''
  const p = percentOver(l)
  const w = Number.isFinite(p) ? Math.min(p, SCALE) * (100 / SCALE) : 100
  return (
    `<svg class="bar" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true" focusable="false">` +
    `<rect class="bar-track" x="0" y="3.5" width="100" height="1"/>` +
    `<rect class="bar-fill" x="0" y="1" width="${+w.toFixed(2)}" height="6"/>` +
    `<line class="bar-tol" x1="${t * (10 / SCALE)}" x2="${t * (10 / SCALE)}" y1="0" y2="8" vector-effect="non-scaling-stroke"/>` +
    `</svg>`
  )
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

export function summary(view) {
  return (
    `<span class="sum-total">${euros(view.claimCents)}</span>` +
    `<span class="sum-text">to claim: ${plural(view.claimLines, 'line')} over ${percent(view.t)}, ` +
    `${plural(view.claims, 'claim email')}</span>`
  )
}

export function claims(view) {
  return view.suppliers
    .map((s) => {
      const head = s.claimLines
        ? `<span class="claim-sum">${euros(s.claimCents)}</span>`
        : `<span class="claim-sum is-none">No claim</span>`
      const meta = s.claimLines ? [`Claim email for ${plural(s.claimLines, 'line')}`] : []
      meta.push(`Invoice ${esc(s.invoice)}`)
      if (s.matches) meta.push(`${s.matches} more ${s.matches === 1 ? 'line matches' : 'lines match'}`)
      const lines = s.shown
        .map((l) => {
          const state = l.kind === 'noprice' ? 'is-noprice' : l.on ? 'is-on' : 'is-off'
          return (
            `<li class="line ${state}">` +
            `<p class="line-top"><span class="line-item">${esc(l.item)}</span><span class="line-verdict">${verdict(l)}</span></p>` +
            `<p class="line-why"><span>${why(l)}</span>${how(l) ? `<span class="line-pct">${how(l)}</span>` : ''}</p>` +
            bar(l, view.t) +
            `</li>`
          )
        })
        .join('')
      return (
        `<li class="claim${s.claimLines ? '' : ' is-empty'}">` +
        `<p class="claim-head"><span class="claim-to">${esc(s.name)}</span>${head}</p>` +
        `<p class="claim-meta">${meta.join(' · ')}</p>` +
        `<ul class="lines">${lines}</ul>` +
        `</li>`
      )
    })
    .join('')
}

export const valueText = (view) =>
  `Tolerance ${one.format(view.t / 10)} percent: ${plural(view.claimLines, 'line')}, ${euros(view.claimCents)} to claim from ${plural(view.claims, 'supplier')}`

export { MAX }
