// Everything the page does in the browser: the theme button, the hero's tolerance slider and play
// button, and the access forms. The page is complete without it.
import { at, MAX, REST } from './model.js'
import { claims, percent, summary, valueText } from './render.js'

/* ---------- Theme: one button; a press back to the system's theme clears the stored choice. ---------- */

const root = document.documentElement
const systemDark = window.matchMedia('(prefers-color-scheme: dark)')

function applyTheme(dark) {
  root.classList.toggle('light', !dark)
  root.classList.toggle('dark', dark)
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', dark ? '#141415' : '#fafaf9')
  for (const b of document.querySelectorAll('[data-theme-toggle]')) {
    b.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme')
  }
}

for (const b of document.querySelectorAll('[data-theme-toggle]')) {
  b.addEventListener('click', () => {
    const dark = !root.classList.contains('dark')
    try {
      if (dark === systemDark.matches) localStorage.removeItem('site-theme')
      else localStorage.setItem('site-theme', dark ? 'dark' : 'light')
    } catch {}
    applyTheme(dark)
  })
}
applyTheme(root.classList.contains('dark'))
systemDark.addEventListener('change', (e) => {
  let stored = null
  try {
    stored = localStorage.getItem('site-theme')
  } catch {}
  if (!stored) applyTheme(e.matches)
})

/* ---------- Hero: the tolerance slider redraws the claims; play runs it 0 to 5% once. ---------- */

const slider = document.getElementById('tolerance')
if (slider) {
  const out = document.getElementById('tolerance-out')
  const sum = document.getElementById('hero-sum')
  const list = document.getElementById('hero-claims')
  const playBtn = document.getElementById('hero-play')
  let shown = -1
  let frame = 0

  const show = (t) => {
    if (t === shown) return
    shown = t
    const view = at(t)
    slider.value = String(t)
    slider.setAttribute('aria-valuetext', valueText(view))
    slider.style.setProperty('--fill', `${(t / MAX) * 100}%`)
    out.textContent = percent(t)
    sum.innerHTML = summary(view)
    list.innerHTML = claims(view)
  }

  const stop = () => {
    cancelAnimationFrame(frame)
    frame = 0
    playBtn.setAttribute('aria-pressed', 'false')
    playBtn.setAttribute('aria-label', 'Play: move the tolerance from 0 to 5%')
  }

  // About 3.5 seconds from 0 to 5%, a short hold at 0 first so the full list registers.
  const play = () => {
    cancelAnimationFrame(frame)
    const from = Number(slider.value) >= MAX ? 0 : Number(slider.value)
    const start = performance.now() + (from === 0 ? 500 : 0)
    const perStep = 3500 / MAX
    show(from)
    playBtn.setAttribute('aria-pressed', 'true')
    playBtn.setAttribute('aria-label', 'Pause')
    const tick = (now) => {
      const t = Math.min(MAX, from + Math.max(0, Math.floor((now - start) / perStep)))
      show(t)
      if (t < MAX) frame = requestAnimationFrame(tick)
      else stop()
    }
    frame = requestAnimationFrame(tick)
  }

  slider.addEventListener('input', () => {
    if (frame) stop()
    show(Number(slider.value))
  })
  slider.addEventListener('pointerdown', () => frame && stop())
  playBtn.addEventListener('click', () => (frame ? stop() : play()))
  shown = REST
  slider.value = String(REST)
  slider.style.setProperty('--fill', `${(REST / MAX) * 100}%`)
}

/* ---------- Access forms: post to /api/access; errors beside the field. ---------- */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

for (const form of document.querySelectorAll('form[data-access]')) {
  const input = form.querySelector('input[type="email"]')
  const error = form.querySelector('.form-error')
  const button = form.querySelector('button[type="submit"]')
  form.noValidate = true

  const fail = (message) => {
    error.textContent = message
    input.setAttribute('aria-invalid', 'true')
    input.focus()
  }

  input.addEventListener('input', () => {
    if (input.getAttribute('aria-invalid') === 'true') {
      input.removeAttribute('aria-invalid')
      error.textContent = ''
    }
  })

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const email = input.value.trim()
    if (!email) return fail('Enter your email address.')
    if (email.length > 254 || !EMAIL.test(email)) return fail('Enter an email address like name@restaurant.com.')
    error.textContent = ''
    button.disabled = true
    try {
      const res = await fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new URLSearchParams(new FormData(form)),
      })
      if (res.ok) {
        const done = document.createElement('p')
        done.className = 'form-done'
        done.setAttribute('role', 'status')
        done.textContent = `Thank you. We reply to ${email} within 3 working days with a slot for a 20-minute setup call.`
        form.replaceWith(done)
        return
      }
      let message = 'We could not send your request. Please try again in a few minutes.'
      try {
        const body = await res.json()
        if (body && typeof body.error === 'string') message = body.error
      } catch {}
      if (res.status === 429) message = 'Too many requests from this address. Please try again in an hour.'
      fail(message)
    } catch {
      fail('We could not send your request. Check your connection and try again.')
    } finally {
      button.disabled = false
    }
  })
}
