// Shelfwise page script: theme button, the hero's slider and play button, the access forms.
// The page is complete without it; this only makes the controls answer.
;(function () {
  'use strict'

  // Theme: follows the system until pressed; a press back to the system's theme clears the choice.
  var root = document.documentElement
  var system = window.matchMedia('(prefers-color-scheme: dark)')
  var toggle = document.querySelector('[data-theme-toggle]')
  function labelTheme() {
    if (!toggle) return
    var dark = root.classList.contains('dark')
    toggle.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme')
    var meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', dark ? '#121413' : '#fafaf9')
  }
  function setTheme(dark) {
    root.classList.toggle('dark', dark)
    root.classList.toggle('light', !dark)
    labelTheme()
  }
  if (toggle) {
    labelTheme()
    toggle.addEventListener('click', function () {
      var dark = !root.classList.contains('dark')
      setTheme(dark)
      try {
        if (dark === system.matches) localStorage.removeItem('site-theme')
        else localStorage.setItem('site-theme', dark ? 'dark' : 'light')
      } catch (e) {}
    })
    system.addEventListener('change', function (e) {
      var stored = null
      try {
        stored = localStorage.getItem('site-theme')
      } catch (err) {}
      if (!stored) setTheme(e.matches)
    })
  }

  // Hero: the slider sets the delivery day; rows, counts and the total follow the model.
  var M = window.Shelfwise
  var hero = document.querySelector('[data-hero]')
  if (M && hero) {
    var slider = hero.querySelector('[data-slider]')
    var out = hero.querySelector('[data-day]')
    var total = hero.querySelector('[data-total]')
    var play = hero.querySelector('[data-play]')
    var counts = hero.querySelectorAll('[data-group]')
    var rows = {}
    hero.querySelectorAll('.row').forEach(function (el) {
      rows[el.getAttribute('data-id')] = el
    })
    var min = Number(slider.min)
    var max = Number(slider.max)

    var show = function (d) {
      M.products.forEach(function (p) {
        var el = rows[p.id]
        if (!el) return
        var v = M.verdict(p, d)
        el.className = 'row is-' + v
        var word = el.querySelector('[data-verdict]')
        if (word && word.textContent !== M.words.verdict[v]) word.textContent = M.words.verdict[v]
        var line = el.querySelector('.line')
        if (line) line.setAttribute('x', String(d * 10 - 0.75))
      })
      M.groups.forEach(function (g, i) {
        if (counts[i]) counts[i].textContent = M.words.group(M.listedIn(g, d))
      })
      total.textContent = M.words.total(d)
      out.textContent = M.words.short(d)
      slider.setAttribute('aria-valuetext', M.words.value(d))
      slider.style.setProperty('--fill', ((d - min) / (max - min)) * 100 + '%')
    }

    var timer = 0
    var stop = function () {
      if (timer) clearTimeout(timer)
      timer = 0
      play.setAttribute('aria-pressed', 'false')
      play.setAttribute('aria-label', 'Play days 1 to 14')
    }
    var step = function () {
      var d = Number(slider.value) + 1
      if (d > max) return stop()
      slider.value = String(d)
      show(d)
      // The first days carry the most change: give them the most time, then pick up speed.
      timer = setTimeout(step, d < 4 ? 520 : d < 9 ? 380 : 300)
    }
    play.setAttribute('aria-pressed', 'false')
    play.addEventListener('click', function () {
      if (timer) return stop()
      play.setAttribute('aria-pressed', 'true')
      play.setAttribute('aria-label', 'Pause')
      var from = Number(slider.value) >= max ? min : Number(slider.value)
      slider.value = String(from)
      show(from)
      timer = setTimeout(step, 600)
    })
    slider.addEventListener('input', function () {
      if (timer) stop()
      show(Number(slider.value))
    })
    slider.addEventListener('pointerdown', function () {
      if (timer) stop()
    })
    show(Number(slider.value))
  }

  // Access forms: checked here and on the server; posted to /api/access without leaving the page.
  document.querySelectorAll('[data-access]').forEach(function (form) {
    var email = form.querySelector('input[type=email]')
    var error = form.querySelector('[data-error]')
    var status = form.querySelector('[data-status]')
    var button = form.querySelector('button[type=submit]')
    var fail = function (text) {
      error.textContent = text
      email.setAttribute('aria-invalid', 'true')
      email.focus()
    }
    email.addEventListener('input', function () {
      if (email.getAttribute('aria-invalid') === 'true' && email.validity.valid) {
        email.removeAttribute('aria-invalid')
        error.textContent = ''
      }
    })
    form.addEventListener('submit', function (e) {
      e.preventDefault()
      error.textContent = ''
      status.textContent = ''
      status.classList.remove('is-error')
      email.value = email.value.trim()
      if (!email.value) return fail('Enter your email address.')
      if (!email.validity.valid) return fail('Enter an email address like name@yourshop.com.')
      email.removeAttribute('aria-invalid')
      button.disabled = true
      fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new URLSearchParams(new FormData(form)),
      })
        .then(function (res) {
          if (res.status === 429) throw new Error('busy')
          if (!res.ok) throw new Error('failed')
          form.classList.add('is-done')
          status.textContent = 'Thank you. We read each request and reply to ' + email.value + ' within 2 working days.'
        })
        .catch(function (err) {
          status.classList.add('is-error')
          status.textContent =
            err && err.message === 'busy'
              ? 'Too many requests from here. Please try again in a few minutes.'
              : 'Your request could not be sent. Please try again later.'
        })
        .then(function () {
          button.disabled = false
        })
    })
  })
})()
