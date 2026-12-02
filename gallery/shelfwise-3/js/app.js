// The page's script: the theme button, the reorder list's slider and play button, the access forms.
// Everything here improves a page that is already complete without it.
import { HORIZON, REST_DAY, sliderText, summary } from './model.js'
import { listHTML } from './render.js'

/* Theme: one button. A press switches to the other theme and stores it; a press back to the
   system's theme clears the stored choice. */
function theme() {
  const button = document.querySelector('[data-theme-toggle]')
  if (!button) return
  const system = () => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  const apply = (mode) => {
    const root = document.documentElement
    root.classList.toggle('dark', mode === 'dark')
    root.classList.toggle('light', mode !== 'dark')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mode === 'dark' ? '#151412' : '#f8f7f3')
    button.setAttribute('aria-label', mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme')
  }
  apply(document.documentElement.classList.contains('dark') ? 'dark' : 'light')
  button.addEventListener('click', () => {
    const next = document.documentElement.classList.contains('dark') ? 'light' : 'dark'
    try {
      if (next === system()) localStorage.removeItem('site-theme')
      else localStorage.setItem('site-theme', next)
    } catch {}
    apply(next)
  })
}

/* The reorder list. Rests at REST_DAY, the state index.html already holds. Moves only when the
   visitor moves the slider or presses play; play runs day 1 to 14 once. */
function hero() {
  const slider = document.getElementById('delivery')
  const list = document.querySelector('[data-list]')
  const text = document.querySelector('[data-day-text]')
  const sum = document.querySelector('[data-summary]')
  const play = document.querySelector('[data-play]')
  if (!slider || !list) return

  let shown = REST_DAY
  const show = (d) => {
    slider.value = String(d)
    slider.style.setProperty('--fill', `${((d - 1) / (HORIZON - 1)) * 100}%`)
    if (d === shown) return
    shown = d
    const words = sliderText(d)
    text.textContent = words
    slider.setAttribute('aria-valuetext', words)
    sum.textContent = summary(d)
    list.innerHTML = listHTML(d)
  }

  let timer = 0
  const stop = () => {
    clearTimeout(timer)
    timer = 0
    play.removeAttribute('data-playing')
    play.setAttribute('aria-label', 'Play days 1 to 14')
  }
  const run = () => {
    let d = Number(slider.value) >= HORIZON ? 1 : Number(slider.value)
    play.setAttribute('data-playing', '')
    play.setAttribute('aria-label', 'Pause')
    const step = () => {
      show(d)
      if (d >= HORIZON) return stop()
      d++
      // The first days change the list most, so they get the most time.
      timer = setTimeout(step, d <= 8 ? 520 : 340)
    }
    step()
  }

  slider.addEventListener('input', () => {
    if (timer) stop()
    show(Number(slider.value))
  })
  play.hidden = false
  play.addEventListener('click', () => (timer ? stop() : run()))
  show(Number(slider.value) || REST_DAY)
}

/* Access forms: checked here and again on the server. Posts the same fields the form posts
   without script, so /api/access handles one format. */
function forms() {
  for (const form of document.querySelectorAll('form.access')) {
    const email = form.querySelector('input[type=email]')
    const error = form.querySelector('[data-error]')
    const next = form.querySelector('[data-next]')
    const button = form.querySelector('button[type=submit]')
    const say = (message) => {
      error.textContent = message
      email.setAttribute('aria-invalid', message ? 'true' : 'false')
    }
    email.addEventListener('input', () => error.textContent && say(''))
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      email.value = email.value.trim()
      if (!email.value) return say('Enter your email address.'), email.focus()
      if (!email.checkValidity()) return say('Enter an email address like name@yourshop.com.'), email.focus()
      say('')
      button.disabled = true
      try {
        const response = await fetch(form.action, {
          method: 'POST',
          headers: { Accept: 'application/json' },
          body: new URLSearchParams(new FormData(form)),
        })
        if (response.status === 429) throw new Error('Too many requests from this connection. Please try again in an hour.')
        if (!response.ok) throw new Error('The request could not be sent. Please try again later.')
        form.classList.add('access-done')
        form.querySelector('.access-row').hidden = true
        form.querySelector('.access-label').hidden = true
        next.textContent = `Thank you. We read every request and reply to ${email.value} within 2 working days.`
        next.setAttribute('role', 'status')
      } catch (e) {
        say(e instanceof TypeError ? 'The request could not be sent. Please check your connection and try again.' : e.message)
      } finally {
        button.disabled = false
      }
    })
  }
}

theme()
hero()
forms()
