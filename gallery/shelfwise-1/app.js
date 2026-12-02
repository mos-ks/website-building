import { HORIZON, PRODUCTS, REST_DAY, VERDICT, dayText, state, summary } from './model.js'

const root = document.documentElement

/* ---------- Theme: one button; the default follows the system and stores nothing. ---------- */
const themeButton = document.querySelector('[data-theme-toggle]')
const systemDark = window.matchMedia('(prefers-color-scheme: dark)')
const applyTheme = (dark) => {
  root.classList.toggle('dark', dark)
  root.classList.toggle('light', !dark)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#151412' : '#f7f5f0')
  themeButton?.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme')
}
if (themeButton) {
  themeButton.hidden = false
  applyTheme(root.classList.contains('dark'))
  themeButton.addEventListener('click', () => {
    const dark = !root.classList.contains('dark')
    applyTheme(dark)
    try {
      if (dark === systemDark.matches) localStorage.removeItem('site-theme')
      else localStorage.setItem('site-theme', dark ? 'dark' : 'light')
    } catch {}
  })
  systemDark.addEventListener('change', (e) => {
    let stored = null
    try {
      stored = localStorage.getItem('site-theme')
    } catch {}
    if (!stored) applyTheme(e.matches)
  })
}

/* ---------- Hero: the reorder list for the delivery day the visitor picks. ---------- */
const hero = document.querySelector('[data-hero]')
if (hero) {
  const panel = hero.querySelector('.panel')
  const slider = hero.querySelector('#delivery')
  const out = hero.querySelector('[data-day-out]')
  const summaryEl = hero.querySelector('[data-summary]')
  const play = hero.querySelector('[data-play]')
  const rows = [...hero.querySelectorAll('.row[data-i]')].map((el) => ({
    el,
    p: PRODUCTS[Number(el.dataset.i)],
    verdict: el.querySelector('.verdict'),
  }))

  const show = (d) => {
    slider.value = String(d)
    panel.style.setProperty('--d', String(d))
    slider.style.setProperty('--fill', `${((d - 1) / (HORIZON - 1)) * 100}%`)
    const text = `in ${dayText(d)}`
    out.textContent = text
    slider.setAttribute('aria-valuetext', text)
    for (const r of rows) {
      const s = state(r.p, d)
      if (r.el.dataset.state !== s) {
        r.el.dataset.state = s
        r.verdict.textContent = VERDICT[s]
      }
    }
    summaryEl.textContent = summary(d)
  }

  // Playing: the delivery day moves from 1 to 14 once, then stays. Any touch of the controls stops it.
  let timer = 0
  const stop = () => {
    clearTimeout(timer)
    timer = 0
    play.removeAttribute('data-playing')
    play.setAttribute('aria-label', 'Play: move the delivery from 1 to 14 days')
  }
  const run = () => {
    let d = Number(slider.value) >= HORIZON ? 1 : Number(slider.value)
    show(d)
    play.setAttribute('data-playing', '')
    play.setAttribute('aria-label', 'Pause')
    const step = () => {
      d += 1
      show(d)
      if (d < HORIZON) timer = setTimeout(step, d < 5 ? 520 : 380)
      else stop()
    }
    timer = setTimeout(step, 600)
  }

  slider.disabled = false
  play.disabled = false
  slider.addEventListener('input', () => {
    if (timer) stop()
    show(Number(slider.value))
  })
  slider.addEventListener('pointerdown', () => timer && stop())
  play.addEventListener('click', () => (timer ? stop() : run()))
  show(REST_DAY)
}

/* ---------- Access request: posts to /api/access; works without script as a plain form. ---------- */
const messages = {
  empty: 'Enter your email address.',
  invalid: 'This email address looks incomplete. Please check it.',
  limited: 'Too many requests from this connection. Please try again in an hour.',
  failed: 'Your request did not go through. Please try again in a few minutes.',
}

for (const form of document.querySelectorAll('form.access')) {
  form.noValidate = true
  const input = form.elements.namedItem('email')
  const error = form.querySelector('.error')
  const button = form.querySelector('button[type="submit"]')
  const fail = (text) => {
    error.textContent = text
    error.hidden = false
    input.setAttribute('aria-invalid', 'true')
    input.focus()
  }
  input.addEventListener('input', () => {
    if (!error.hidden) {
      error.hidden = true
      input.removeAttribute('aria-invalid')
    }
  })
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    const email = input.value.trim()
    input.value = email
    if (!email) return fail(messages.empty)
    if (email.length > 254 || !input.checkValidity() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(messages.invalid)
    button.disabled = true
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new URLSearchParams(new FormData(form)),
      })
      if (response.status === 429) return fail(messages.limited)
      if (!response.ok) return fail(messages.failed)
      const done = document.createElement('p')
      done.className = 'done'
      done.setAttribute('role', 'status')
      done.textContent = `Thank you. We have your request for ${email} and will reply by email within 2 working days.`
      form.replaceWith(done)
    } catch {
      fail(messages.failed)
    } finally {
      button.disabled = false
    }
  })
}

// "Request access" in the header and footer: go to the hero's form and put the cursor in it.
for (const link of document.querySelectorAll('[data-to-form]')) {
  link.addEventListener('click', (event) => {
    const field = document.getElementById('email-hero')
    if (!field) return
    event.preventDefault()
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    field.closest('form').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' })
    field.focus({ preventScroll: true })
  })
}
