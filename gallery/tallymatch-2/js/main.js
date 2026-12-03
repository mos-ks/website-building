// The page's script. The server-rendered HTML is already complete; this adds the theme switch,
// makes the hero's tolerance slider and play button work, and sends the access form without a
// page load. No inline styles anywhere: the slider's filled part is set through the CSSOM.
import * as m from './model.js'
import './page.js'

/* Hero: the tolerance slider sets which lines go into the claims. It rests at the server's state. */
function hero() {
  const fig = document.querySelector('[data-hero]')
  if (!fig) return
  const input = fig.querySelector('#tolerance')
  const play = fig.querySelector('[data-play]')
  const q = (sel) => fig.querySelector(sel)
  const steps = []
  for (let t = m.TOLERANCE.min; t <= m.TOLERANCE.max + 1e-9; t += m.TOLERANCE.step) steps.push(Math.round(t * 10) / 10)

  const render = (t) => {
    const st = m.stateAt(t)
    q('[data-total]').textContent = m.fmt.money(st.total)
    q('[data-summary]').textContent = m.summary(st)
    q('[data-tol-out]').textContent = m.fmt.tol(t)
    input.setAttribute('aria-valuetext', `${m.fmt.tol(t)} tolerance`)
    input.style.setProperty('--fill', `${((t - m.TOLERANCE.min) / (m.TOLERANCE.max - m.TOLERANCE.min)) * 100}%`)
    const rule = q('[data-rule]')
    const x = String(Math.round((t / 5) * 10000) / 100)
    rule.setAttribute('x1', x)
    rule.setAttribute('x2', x)
    for (const { line, flagged } of st.lines) {
      const li = fig.querySelector(`[data-line="${line.index}"]`)
      if (li) {
        if (line.kind !== 'noprice') li.classList.toggle('is-flagged', flagged)
        li.querySelector('[data-verdict]').textContent = m.verdict(line, flagged, t)
      }
      const tick = fig.querySelector(`[data-tick="${line.index}"]`)
      if (tick) tick.classList.toggle('is-flagged', flagged)
    }
    for (const s of st.suppliers) {
      const li = [...fig.querySelectorAll('[data-supplier]')].find((el) => el.dataset.supplier === s.name)
      if (!li) continue
      li.classList.toggle('has-claim', s.count > 0)
      li.querySelector('[data-supplier-sum]').textContent = m.supplierVerdict(s)
      li.querySelector('[data-supplier-note]').textContent = m.supplierNote(s)
    }
  }

  let timer = 0
  const setPlaying = (on) => {
    fig.classList.toggle('is-playing', on)
    play.setAttribute('aria-label', on ? 'Pause' : 'Play the tolerance from 0 to 5%')
  }
  const stop = () => {
    clearTimeout(timer)
    timer = 0
    setPlaying(false)
  }
  // One run from 0 to 5%: the first steps hold longest, then it speeds up and ends at 5%. No loop.
  const run = () => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    let i = Number(input.value) >= m.TOLERANCE.max ? 0 : steps.indexOf(Number(input.value))
    if (i < 0) i = 0
    setPlaying(true)
    const next = () => {
      input.value = String(steps[i])
      render(steps[i])
      if (i >= steps.length - 1) return stop()
      const wait = reduce ? 700 : 260 + 380 * (1 - i / (steps.length - 1)) ** 2
      i++
      timer = setTimeout(next, wait)
    }
    next()
  }

  input.addEventListener('input', () => {
    if (timer) stop()
    render(Number(input.value))
  })
  input.addEventListener('pointerdown', () => timer && stop())
  input.addEventListener('keydown', () => timer && stop())
  play.addEventListener('click', () => (timer ? stop() : run()))
  play.hidden = false
  render(Number(input.value))
  fig.dataset.ready = 'true'
}

/* Access forms: one request, field errors beside the field, a clear message when sent. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
function accessForms() {
  for (const form of document.querySelectorAll('form[data-access]')) {
    const input = form.querySelector('input[type=email]')
    const error = form.querySelector('.field-error')
    const button = form.querySelector('button[type=submit]')
    const sent = form.parentElement.querySelector('.access-sent')
    const showError = (text) => {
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
    form.addEventListener('submit', async (e) => {
      e.preventDefault()
      const email = input.value.trim()
      if (!email) return showError('Enter your email address.')
      if (email.length > 254 || !EMAIL.test(email)) return showError('This does not look like an email address. Check it and try again.')
      button.disabled = true
      form.classList.add('is-sending')
      try {
        const res = await fetch(form.action, {
          method: 'POST',
          headers: { Accept: 'application/json' },
          body: new URLSearchParams(new FormData(form)),
        })
        if (res.ok) {
          form.hidden = true
          sent.textContent = `Thank you. We will reply to ${email} within 3 working days with a slot for a 20-minute setup call.`
          sent.hidden = false
          sent.focus?.()
          return
        }
        if (res.status === 400 || res.status === 422) return showError('This does not look like an email address. Check it and try again.')
        if (res.status === 429) return showError('Too many requests from this connection. Please try again in an hour.')
        showError('The request did not go through. Please try again in a few minutes.')
      } catch {
        showError('The request did not go through. Check your connection and try again.')
      } finally {
        button.disabled = false
        form.classList.remove('is-sending')
      }
    })
  }
}

hero()
accessForms()
