// Theme button, the hero's tolerance control, and the access forms. The page is complete without
// this file: the hero is prerendered at 2% and the forms post natively to /api/access.
import { MIN, MAX, STEP, REST, rowsHtml, totalHtml, pct } from './model.js'

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// ---- Theme: one button; follows the system until pressed; a press back to the system's theme clears it.
function setupTheme() {
  const btn = document.querySelector('[data-theme-toggle]')
  if (!btn) return
  const root = document.documentElement
  const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches
  const label = () => btn.setAttribute('aria-label', root.classList.contains('dark') ? 'Switch to light theme' : 'Switch to dark theme')
  label()
  btn.addEventListener('click', () => {
    const dark = !root.classList.contains('dark')
    root.classList.toggle('dark', dark)
    root.classList.toggle('light', !dark)
    try {
      if (dark === systemDark()) localStorage.removeItem('site-theme')
      else localStorage.setItem('site-theme', dark ? 'dark' : 'light')
    } catch (e) {}
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', dark ? '#121317' : '#fafaf9')
    label()
  })
}

// ---- Hero: the visitor moves the tolerance; play runs it once from 0 to 5%; it never moves by itself.
function setupHero() {
  const range = document.querySelector('[data-hero-range]')
  const rows = document.querySelector('[data-hero-rows]')
  const total = document.querySelector('[data-hero-total]')
  const value = document.querySelector('[data-hero-value]')
  const play = document.querySelector('[data-hero-play]')
  const playLabel = document.querySelector('[data-hero-play-label]')
  if (!range || !rows || !total || !value || !play) return

  let shown = REST
  let timer = null

  const show = (t) => {
    range.style.setProperty('--fill', ((t - MIN) / (MAX - MIN)) * 100 + '%')
    range.setAttribute('aria-valuetext', t.toFixed(1) + ' percent')
    value.textContent = pct(t)
    if (t === shown) return
    shown = t
    rows.innerHTML = rowsHtml(t)
    total.innerHTML = totalHtml(t)
  }

  const stop = () => {
    if (timer === null) return
    clearTimeout(timer)
    timer = null
    play.classList.remove('playing')
    playLabel.textContent = 'Play again'
  }

  const run = () => {
    if (timer !== null) return stop()
    let t = MIN
    range.value = String(t)
    show(t)
    play.classList.add('playing')
    playLabel.textContent = 'Pause'
    const tick = () => {
      t = Math.round((t + STEP) * 10) / 10
      if (t > MAX) {
        timer = null
        play.classList.remove('playing')
        playLabel.textContent = 'Play again'
        return
      }
      range.value = String(t)
      show(t)
      timer = setTimeout(tick, reduced() ? 600 : 380)
    }
    timer = setTimeout(tick, reduced() ? 600 : 500)
  }

  range.disabled = false
  play.hidden = false
  show(parseFloat(range.value))
  range.addEventListener('input', () => {
    stop()
    show(parseFloat(range.value))
  })
  play.addEventListener('click', run)
}

// ---- Access forms: validate beside the field, post to /api/access, say what happens next.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function setupForms() {
  for (const form of document.querySelectorAll('[data-access]')) {
    const input = form.querySelector('input[name="email"]')
    const error = form.querySelector('.access-error')
    const button = form.querySelector('button[type="submit"]')
    form.noValidate = true

    const fail = (msg) => {
      error.textContent = msg
      input.setAttribute('aria-invalid', 'true')
    }
    input.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid') === 'true' && EMAIL.test(input.value.trim())) {
        error.textContent = ''
        input.removeAttribute('aria-invalid')
      }
    })

    form.addEventListener('submit', async (e) => {
      e.preventDefault()
      const email = input.value.trim()
      if (!email) return fail('Enter your email address.')
      if (email.length > 254 || !EMAIL.test(email)) return fail('Enter an email address like name@yourkitchen.com.')
      error.textContent = ''
      input.removeAttribute('aria-invalid')
      button.disabled = true
      button.textContent = 'Sending'
      try {
        const res = await fetch(form.action, {
          method: 'POST',
          headers: { Accept: 'application/json' },
          body: new URLSearchParams(new FormData(form)),
        })
        if (res.status === 429) throw new Error('rate')
        if (res.status === 400 || res.status === 422) {
          button.disabled = false
          button.textContent = 'Request access'
          return fail('Enter an email address like name@yourkitchen.com.')
        }
        if (!res.ok) throw new Error(String(res.status))
        const done = document.createElement('p')
        done.className = 'access-done'
        done.setAttribute('role', 'status')
        done.textContent = `Thank you. We have your request for ${email} and reply within 3 working days with a slot for a 20-minute setup call.`
        form.replaceChildren(done)
        done.setAttribute('tabindex', '-1')
        done.focus()
      } catch (err) {
        button.disabled = false
        button.textContent = 'Request access'
        error.textContent =
          err.message === 'rate'
            ? 'Too many requests from this connection. Please try again in an hour.'
            : 'Your request did not reach us. Please try again in a few minutes.'
      }
    })
  }
}

setupTheme()
setupHero()
setupForms()
