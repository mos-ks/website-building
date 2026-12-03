// The page's script: the tolerance slider over the week, the theme button and the access forms.
// The page is complete without it: the server's HTML shows the week at 2.0% and the forms post as
// plain forms to /api/access.
import { checkWeek, verdict, amount, claimText, totalSub, lineClass, euros, MIN, MAX, STEP, REST } from './model.js'

const $ = (sel, root = document) => root.querySelector(sel)
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]
const one = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

// ---------- The week, at the tolerance the visitor sets ----------
const slider = $('#tolerance')
const play = $('.play')
const outs = Object.fromEntries($$('[data-out]').map((el) => [el.dataset.out, el]))

function show(t) {
  const w = checkWeek(t)
  for (const s of w.suppliers) {
    const group = $(`[data-supplier="${CSS.escape(s.name)}"]`)
    if (!group) continue
    const claim = $('.claim', group)
    claim.textContent = claimText(s)
    claim.classList.toggle('is-none', s.claimed === 0)
    for (const l of s.lines) {
      const row = $(`[data-line="${l.index}"]`, group)
      if (!row) continue
      row.className = lineClass(l)
      $('.line-verdict', row).textContent = verdict(l)
      $('.line-amount', row).textContent = amount(l)
    }
  }
  const p = `${one.format(t)}%`
  outs.tolerance.textContent = p
  outs['tolerance-words'].textContent = p
  outs.total.textContent = euros(w.total)
  outs.sub.textContent = totalSub(w)
  slider.setAttribute('aria-valuetext', `${one.format(t)} percent`)
  slider.style.setProperty('--fill', `${((t - MIN) / (MAX - MIN)) * 100}%`)
}

let frame = 0
function stop() {
  cancelAnimationFrame(frame)
  frame = 0
  play.setAttribute('aria-pressed', 'false')
  play.setAttribute('aria-label', 'Play from 0% to 5%')
}

/** Runs the tolerance once from where it stands (or from 0 at the end) to 5%, then rests there. */
function run() {
  const steps = Math.round((MAX - MIN) / STEP)
  let at = Math.round((Number(slider.value) - MIN) / STEP)
  if (at >= steps) at = 0
  const perStep = 4500 / steps
  let last = performance.now() - perStep
  play.setAttribute('aria-pressed', 'true')
  play.setAttribute('aria-label', 'Pause')
  const tick = (now) => {
    if (now - last >= perStep) {
      last = now
      const t = Math.round((MIN + at * STEP) * 10) / 10
      slider.value = String(t)
      show(t)
      at++
      if (at > steps) {
        stop()
        return
      }
    }
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
}

if (slider && play) {
  slider.value = String(REST)
  show(REST)
  slider.addEventListener('input', () => {
    if (frame) stop()
    show(Number(slider.value))
  })
  slider.addEventListener('pointerdown', () => frame && stop())
  play.addEventListener('click', () => (frame ? stop() : run()))
}

// ---------- Theme: one button; a press goes to the other theme, a press back to the system's clears the choice ----------
const toggle = $('.theme-toggle')
const system = window.matchMedia('(prefers-color-scheme: dark)')
function labelToggle() {
  const dark = document.documentElement.classList.contains('dark')
  toggle.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme')
  $('meta[name="theme-color"]')?.setAttribute('content', dark ? '#141415' : '#fafaf9')
}
if (toggle) {
  labelToggle()
  toggle.addEventListener('click', () => {
    const root = document.documentElement
    const dark = !root.classList.contains('dark')
    root.classList.toggle('dark', dark)
    root.classList.toggle('light', !dark)
    try {
      if (dark === system.matches) localStorage.removeItem('site-theme')
      else localStorage.setItem('site-theme', dark ? 'dark' : 'light')
    } catch {}
    labelToggle()
  })
}

// ---------- Access forms: POST /api/access, the answer shown beside the field ----------
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

for (const form of $$('form.access')) {
  form.noValidate = true
  const input = $('input[type=email]', form)
  const error = $('.form-error', form)
  const status = $('.form-status', form)
  const button = $('button[type=submit]', form)

  const fail = (text) => {
    error.textContent = text
    input.setAttribute('aria-invalid', 'true')
    input.focus()
  }
  input.addEventListener('input', () => {
    if (input.getAttribute('aria-invalid')) {
      input.removeAttribute('aria-invalid')
      error.textContent = ''
    }
  })

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    error.textContent = ''
    status.textContent = ''
    status.classList.remove('is-sent')
    const email = input.value.trim()
    if (!email) return fail('Enter your email address.')
    if (!EMAIL.test(email) || email.length > 254) return fail('Enter an email address like name@restaurant.com.')

    button.disabled = true
    button.textContent = 'Sending'
    try {
      const body = new URLSearchParams(new FormData(form))
      body.set('email', email)
      const res = await fetch(form.action, { method: 'POST', body, headers: { Accept: 'application/json' } })
      if (res.ok) {

        status.classList.add('is-sent')
        status.textContent = `Thank you. We have your request for ${email} and reply within 3 working days with a slot for a 20 minute setup call.`
        input.value = ''
      } else if (res.status === 400 || res.status === 422) {
        let text = 'This address was not accepted. Check it and try again.'
        try {
          const data = await res.json()
          if (data && typeof data.error === 'string') text = data.error
        } catch {}
        fail(text)
      } else if (res.status === 429) {
        error.textContent = 'Too many requests from here. Try again in a few minutes.'
      } else {
        error.textContent = 'Your request did not reach us. Try again in a minute.'
      }
    } catch {
      error.textContent = 'Your request did not reach us. Check your connection and try again.'
    } finally {
      button.disabled = false
      button.textContent = 'Request access'
    }
  })
}
