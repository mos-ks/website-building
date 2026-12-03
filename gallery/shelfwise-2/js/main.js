// The access forms and the hero (the theme button comes from page.js). The page is complete without this file: the server's
// HTML holds the hero at day 7 and the forms post to /api/access as plain forms.
import './page.js'
import { csvAt, dayText, listAt, renderList, totalText, clampDay, FIRST_DAY, HORIZON } from './model.js'

/* Access forms: checked here and again on the server. Without script they post as plain forms. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
function accessForms() {
  for (const form of document.querySelectorAll('form[data-access]')) {
    form.noValidate = true
    const input = form.querySelector('input[name="email"]')
    const error = form.querySelector('.access-error')
    const sent = form.querySelector('.access-sent')
    const button = form.querySelector('button[type="submit"]')
    const describe = input.getAttribute('aria-describedby')
    const fail = (text) => {
      error.textContent = text
      error.hidden = false
      input.setAttribute('aria-invalid', 'true')
      input.setAttribute('aria-describedby', `${error.id} ${describe}`)
    }
    const clear = () => {
      error.hidden = true
      input.removeAttribute('aria-invalid')
      input.setAttribute('aria-describedby', describe)
    }
    input.addEventListener('input', () => !error.hidden && EMAIL.test(input.value.trim()) && clear())
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      const email = input.value.trim()
      if (!email) return fail('Enter your email address.'), input.focus()
      if (email.length > 254 || !EMAIL.test(email)) return fail('This does not look like an email address. Check it and try again.'), input.focus()
      clear()
      button.disabled = true
      try {
        const body = new URLSearchParams(new FormData(form))
        body.set('email', email)
        const res = await fetch(form.action, {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
          body,
        })
        if (res.status === 429) throw new Error('Too many requests from this address. Please try again in an hour.')
        if (res.status === 400 || res.status === 422) throw new Error('The server did not accept this address. Check it and try again.')
        if (!res.ok) throw new Error('The request did not go through. Please try again in a few minutes.')
        sent.textContent = `Request received for ${email}. We read every request and reply by email within 2 working days.`
        sent.hidden = false
        form.classList.add('is-sent')
      } catch (e) {
        fail(e instanceof TypeError ? 'The request did not go through. Check your connection and try again.' : e.message)
      } finally {
        button.disabled = false
      }
    })
  }
}

/* Hero: the slider sets the delivery day; the list is the model's output for that day. Rests at day 7,
   never moves by itself; play runs it once from day 1 to 14, and any touch of the slider stops that. */
function hero() {
  const slider = document.getElementById('day')
  const list = document.querySelector('[data-list]')
  if (!slider || !list) return
  const total = document.querySelector('[data-total]')
  const out = document.querySelector('[data-day]')
  const play = document.querySelector('[data-play]')
  const csv = document.querySelector('[data-csv]')
  let shown = clampDay(slider.value)
  let timer = 0

  const show = (day) => {
    const d = clampDay(day)
    shown = d
    slider.value = String(d)
    slider.setAttribute('aria-valuetext', `Next delivery in ${dayText(d)}`)
    slider.style.setProperty('--fill', `${((d - FIRST_DAY) / (HORIZON - FIRST_DAY)) * 100}%`)
    out.textContent = dayText(d)
    total.textContent = totalText(listAt(d))
    list.innerHTML = renderList(d)
  }
  const stop = () => {
    clearTimeout(timer)
    timer = 0
    play.classList.remove('is-playing')
    play.setAttribute('aria-label', `Play from ${FIRST_DAY} to ${HORIZON} days`)
  }
  const run = (d) => {
    show(d)
    if (d >= HORIZON) return stop()
    timer = setTimeout(() => run(d + 1), d === FIRST_DAY ? 900 : 450)
  }

  slider.addEventListener('input', () => {
    if (timer) stop()
    if (clampDay(slider.value) !== shown) show(slider.value)
  })
  slider.addEventListener('pointerdown', () => timer && stop())

  play.hidden = false
  play.addEventListener('click', () => {
    if (timer) return stop()
    play.classList.add('is-playing')
    play.setAttribute('aria-label', 'Pause')
    run(FIRST_DAY)
  })

  csv.hidden = false
  csv.addEventListener('click', () => {
    const blob = new Blob([csvAt(shown)], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `shelfwise-reorder-list-${shown}-days.csv`
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  })
}

accessForms()
hero()
