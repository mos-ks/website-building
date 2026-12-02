import { check, renderTotals, renderGroups, tol, MIN, MAX, REST } from './model.js'

// ---- Theme: one button. The default follows the system and stores nothing; a press switches to the
// other theme and stores it; a press back to the system's theme clears the stored choice.
const root = document.documentElement
const systemDark = window.matchMedia('(prefers-color-scheme: dark)')
for (const btn of document.querySelectorAll('[data-theme-toggle]')) {
  btn.addEventListener('click', () => {
    const dark = !root.classList.contains('dark')
    root.classList.toggle('dark', dark)
    root.classList.toggle('light', !dark)
    try {
      if (dark === systemDark.matches) localStorage.removeItem('site-theme')
      else localStorage.setItem('site-theme', dark ? 'dark' : 'light')
    } catch (e) {}
  })
}

// ---- Hero: the tolerance slider re-checks the week. The server's HTML already shows REST.
const hero = document.querySelector('[data-hero]')
if (hero) {
  const range = hero.querySelector('input[type=range]')
  const value = hero.querySelector('[data-value]')
  const totals = hero.querySelector('[data-totals]')
  const groups = hero.querySelector('[data-groups]')
  const play = hero.querySelector('[data-play]')
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  let shown = -1
  let raf = 0

  const show = (t) => {
    const r = check(t)
    range.style.setProperty('--fill', ((r.t10 / 10 - MIN) / (MAX - MIN)) * 100 + '%')
    if (r.t10 === shown) return
    shown = r.t10
    value.textContent = tol(r.t10)
    range.setAttribute('aria-valuetext', `${tol(r.t10)} tolerance: ${r.flagged} lines flagged, ${(r.over / 100).toFixed(2)} euros to claim`)
    totals.innerHTML = renderTotals(r)
    groups.innerHTML = renderGroups(r)
  }

  const stop = () => {
    cancelAnimationFrame(raf)
    raf = 0
    play.textContent = 'Play 0 to 5%'
    play.setAttribute('aria-pressed', 'false')
  }

  range.addEventListener('input', () => {
    if (raf) stop()
    show(Number(range.value))
  })

  // Play runs the slider once from 0 to 5% and stays there. No loop.
  play.addEventListener('click', () => {
    if (raf) return stop()
    if (reduce.matches) {
      range.value = MAX
      return show(MAX)
    }
    const ms = 4500
    const start = performance.now()
    play.textContent = 'Pause'
    play.setAttribute('aria-pressed', 'true')
    const tick = (now) => {
      const k = Math.min(1, (now - start) / ms)
      const t = Math.round(MIN + (MAX - MIN) * k * 10) / 10
      range.value = t
      show(t)
      if (k < 1) raf = requestAnimationFrame(tick)
      else {
        stop()
        play.textContent = 'Play again'
      }
    }
    range.value = MIN
    show(MIN)
    raf = requestAnimationFrame(tick)
  })

  range.value = REST
  show(REST)
}

// ---- Access form: posts to /api/access. Without script the browser posts the form itself.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
for (const form of document.querySelectorAll('form[data-access]')) {
  const input = form.querySelector('input[type=email]')
  const error = form.querySelector('[data-error]')
  const done = form.querySelector('[data-done]')
  const button = form.querySelector('button[type=submit]')

  const fail = (msg) => {
    error.textContent = msg
    input.setAttribute('aria-invalid', 'true')
    input.focus()
  }
  input.addEventListener('input', () => {
    error.textContent = ''
    input.removeAttribute('aria-invalid')
  })

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const email = input.value.trim()
    if (!email) return fail('Enter your email address.')
    if (email.length > 254 || !EMAIL.test(email)) return fail('This does not look like an email address. Check it and try again.')
    button.disabled = true
    try {
      const res = await fetch(form.action, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
        body: new URLSearchParams(new FormData(form)),
      })
      if (res.status === 429) return fail('Too many requests from this connection. Try again in an hour.')
      if (res.status === 400 || res.status === 422) return fail('This does not look like an email address. Check it and try again.')
      if (!res.ok) throw new Error(String(res.status))
      form.classList.add('is-done')
      done.textContent = `Thank you. We will write to ${email} within 3 working days with a slot for a 20-minute setup call.`
      done.focus()
    } catch (err) {
      fail('Your request did not reach us. Try again in a few minutes.')
    } finally {
      button.disabled = false
    }
  })
}
