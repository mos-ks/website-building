// The page's script. The HTML is complete without it: the hero is sent at its resting tolerance and
// the forms post to /api/access. With it: the tolerance slider recomputes the week (model.js), the
// play button runs the slider once from 0 to 5 %, the theme button switches theme, and the forms send
// without leaving the page.
import { MAX, MIN, check, claimWords, summary, tol, words } from './model.js'

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// ---------- Hero ----------
function hero() {
  const input = document.getElementById('tolerance')
  if (!input) return
  const out = document.getElementById('tolerance-value')
  const sum = document.getElementById('summary')
  const play = document.querySelector('[data-play]')
  const rows = new Map([...document.querySelectorAll('.row[data-i]')].map((el) => [Number(el.dataset.i), el]))
  const groups = [...document.querySelectorAll('.group[data-g]')]
  let shown = -1

  function render(tenths) {
    if (tenths === shown) return
    shown = tenths
    const r = check(tenths)
    const label = tol(r.tenths)
    out.textContent = label
    input.setAttribute('aria-valuetext', label)
    input.style.setProperty('--fill', ((tenths - MIN) / (MAX - MIN)) * 100 + '%')
    sum.textContent = summary(r)
    for (const l of r.lines) {
      const el = rows.get(l.index)
      if (!el) continue
      const w = words(l, r.tenths)
      el.dataset.verdict = l.verdict
      el.querySelector('.row-verdict').textContent = w.verdict
      const detail = el.querySelector('.row-detail')
      if (detail) detail.textContent = w.detail
      const line = el.querySelector('.bar-tol')
      if (line) {
        line.setAttribute('x1', String(r.tenths))
        line.setAttribute('x2', String(r.tenths))
      }
    }
    r.suppliers.forEach((s, i) => {
      const g = groups[i]
      if (!g) return
      g.toggleAttribute('data-claim', s.flagged > 0)
      g.querySelector('.group-claim').textContent = claimWords(s)
    })
  }

  // Playing: 0 to 5 % once, slow at first, then picking up, settling on the last step. Any touch of the
  // controls stops it.
  let raf = 0
  let playing = false
  function stop() {
    if (!playing) return
    playing = false
    cancelAnimationFrame(raf)
    play.setAttribute('aria-pressed', 'false')
    play.setAttribute('aria-label', 'Play the tolerance from 0 to 5 %')
  }
  function start() {
    if (reduced()) {
      input.value = String(MAX)
      render(MAX)
      return
    }
    const duration = 4200
    const t0 = performance.now()
    playing = true
    play.setAttribute('aria-pressed', 'true')
    play.setAttribute('aria-label', 'Pause')
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / duration)
      const eased = p < 0.85 ? (p / 0.85) ** 1.4 * 0.96 : 0.96 + 0.04 * (1 - (1 - (p - 0.85) / 0.15) ** 2)
      const v = Math.round(MIN + (MAX - MIN) * eased)
      input.value = String(v)
      render(v)
      if (p < 1) raf = requestAnimationFrame(tick)
      else stop()
    }
    raf = requestAnimationFrame(tick)
  }

  input.addEventListener('input', () => {
    stop()
    render(Number(input.value))
  })
  input.addEventListener('pointerdown', stop)
  input.addEventListener('keydown', stop)
  play.addEventListener('click', () => (playing ? stop() : start()))
  play.hidden = false
  play.setAttribute('aria-pressed', 'false')
  document.addEventListener('visibilitychange', () => document.hidden && stop())

  // The page may come back from the cache with the slider moved.
  shown = -1
  render(Number(input.value))
}

// ---------- Theme ----------
function themeButton() {
  const btn = document.querySelector('[data-theme-toggle]')
  if (!btn) return
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const label = () => {
    const dark = document.documentElement.classList.contains('dark')
    btn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme')
  }
  const apply = (dark) => {
    const root = document.documentElement
    root.classList.toggle('dark', dark)
    root.classList.toggle('light', !dark)
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', dark ? '#161412' : '#faf8f4')
    label()
  }
  btn.addEventListener('click', () => {
    const dark = !document.documentElement.classList.contains('dark')
    try {
      // Back to what the system wants: forget the choice. Otherwise remember it.
      if (dark === media.matches) localStorage.removeItem('site-theme')
      else localStorage.setItem('site-theme', dark ? 'dark' : 'light')
    } catch (e) {}
    apply(dark)
  })
  media.addEventListener('change', () => {
    let stored = null
    try {
      stored = localStorage.getItem('site-theme')
    } catch (e) {}
    if (!stored) apply(media.matches)
  })
  label()
}

// ---------- Access forms ----------
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const TEXT = {
  empty: 'Enter your email address.',
  invalid: 'This does not look like an email address. Check it and try again.',
  sending: 'Sending…',
  ok: 'Thank you. We reply within 3 working days with a slot for a 20-minute setup call.',
  busy: 'Too many requests from this connection. Try again in an hour.',
  failed: 'Your request did not reach us. Try again in a few minutes.',
}

function accessForms() {
  for (const form of document.querySelectorAll('form[data-access]')) {
    const field = form.querySelector('input[name="email"]')
    const msg = form.querySelector('.form-msg')
    const button = form.querySelector('button[type="submit"]')
    form.noValidate = true
    const say = (text, state) => {
      msg.textContent = text
      if (state) msg.dataset.state = state
      else delete msg.dataset.state
    }
    field.addEventListener('input', () => {
      if (field.getAttribute('aria-invalid') === 'true' && EMAIL.test(field.value.trim())) {
        field.removeAttribute('aria-invalid')
        say('')
      }
    })
    form.addEventListener('submit', async (e) => {
      e.preventDefault()
      const email = field.value.trim()
      if (!email || email.length > 254 || !EMAIL.test(email)) {
        field.setAttribute('aria-invalid', 'true')
        say(email ? TEXT.invalid : TEXT.empty, 'error')
        field.focus()
        return
      }
      field.removeAttribute('aria-invalid')
      say(TEXT.sending)
      button.disabled = true
      try {
        const body = new URLSearchParams(new FormData(form))
        body.set('email', email)
        const res = await fetch(form.action, {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
          body,
          credentials: 'same-origin',
        })
        if (res.ok) {
          say(TEXT.ok, 'ok')
          form.reset()
        } else if (res.status === 422 || res.status === 400) {
          field.setAttribute('aria-invalid', 'true')
          say(TEXT.invalid, 'error')
        } else if (res.status === 429) {
          say(TEXT.busy, 'error')
        } else {
          say(TEXT.failed, 'error')
        }
      } catch {
        say(TEXT.failed, 'error')
      } finally {
        button.disabled = false
      }
    })
  }
}

hero()
themeButton()
accessForms()
