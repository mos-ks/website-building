// Shelfwise page script: theme button, the hero's delivery-day slider and play button, the access forms.
// The page is complete without it; the server's HTML already shows delivery in 7 days.
;(function () {
  'use strict'
  var root = document.documentElement

  // Theme: one button. A press switches to the other theme and stores it; a press back to the
  // system's theme clears the stored choice.
  var toggle = document.querySelector('.theme-toggle')
  var systemDark = window.matchMedia('(prefers-color-scheme: dark)')
  function labelTheme() {
    if (!toggle) return
    toggle.setAttribute('aria-label', root.classList.contains('dark') ? 'Switch to light theme' : 'Switch to dark theme')
  }
  labelTheme()
  if (toggle) {
    toggle.addEventListener('click', function () {
      var dark = !root.classList.contains('dark')
      root.classList.toggle('dark', dark)
      root.classList.toggle('light', !dark)
      try {
        if (dark === systemDark.matches) localStorage.removeItem('site-theme')
        else localStorage.setItem('site-theme', dark ? 'dark' : 'light')
      } catch (e) {}
      var meta = document.querySelector('meta[name="theme-color"]')
      if (meta) meta.setAttribute('content', dark ? '#141415' : '#fafaf9')
      labelTheme()
    })
  }

  // Hero: the slider sets the delivery day; the list, the totals and the marks follow the model.
  var model = window.ShelfwiseModel
  var slider = document.getElementById('delivery')
  var list = document.getElementById('list')
  var total = document.getElementById('total')
  var value = document.getElementById('delivery-value')
  var play = document.querySelector('.play')
  if (model && slider && list && total) {
    var min = Number(slider.min)
    var max = Number(slider.max)
    var shown = Number(slider.value)
    var show = function (d) {
      if (d === shown) return
      shown = d
      var days = d === 1 ? '1 day' : d + ' days'
      value.textContent = days
      slider.setAttribute('aria-valuetext', 'Delivery in ' + days)
      slider.style.setProperty('--fill', ((d - min) / (max - min)) * 100 + '%')
      list.innerHTML = model.listHTML(d)
      total.innerHTML = model.totalHTML(d)
    }
    slider.addEventListener('input', function () {
      stop()
      show(Number(slider.value))
    })

    // Play runs the delivery day from 1 to 14 once and stays at 14. A second press pauses.
    var timer = null
    var label = play && play.querySelector('.play-label')
    function stop() {
      if (timer) clearInterval(timer)
      timer = null
      if (play) {
        play.classList.remove('is-playing')
        play.setAttribute('aria-label', 'Play days 1 to 14')
      }
    }
    if (play) {
      play.hidden = false
      play.setAttribute('aria-label', 'Play days 1 to 14')
      play.addEventListener('click', function () {
        if (timer) {
          stop()
          if (label) label.textContent = 'Play days 1 to 14'
          return
        }
        var d = Number(slider.value) >= max ? min : Number(slider.value)
        slider.value = String(d)
        show(d)
        play.classList.add('is-playing')
        play.setAttribute('aria-label', 'Pause')
        timer = setInterval(function () {
          d += 1
          slider.value = String(d)
          show(d)
          if (d >= max) {
            stop()
            if (label) label.textContent = 'Play again'
            play.setAttribute('aria-label', 'Play days 1 to 14 again')
          }
        }, 380)
      })
    }
  }

  // Access forms: checked here and on the server. Without script the browser posts the form itself.
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  Array.prototype.forEach.call(document.querySelectorAll('form.access'), function (form) {
    form.noValidate = true
    var field = form.querySelector('input[type=email]')
    var error = form.querySelector('.field-error')
    var sent = form.querySelector('.form-sent')
    var button = form.querySelector('button[type=submit]')
    var setError = function (text) {
      error.textContent = text
      if (text) field.setAttribute('aria-invalid', 'true')
      else field.removeAttribute('aria-invalid')
    }
    field.addEventListener('input', function () {
      if (error.textContent) setError('')
    })
    form.addEventListener('submit', function (event) {
      event.preventDefault()
      var email = field.value.trim()
      if (!email) return setError('Please enter your email address.'), field.focus()
      if (email.length > 254 || !EMAIL.test(email)) return setError('Please check your email address; it looks incomplete.'), field.focus()
      setError('')
      button.disabled = true
      fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new URLSearchParams(new FormData(form)),
      })
        .then(function (res) {
          if (res.ok) {
            form.classList.add('is-sent')
            sent.textContent = 'Thank you. We will read your request and reply to ' + email + ' within 2 working days.'
            sent.setAttribute('tabindex', '-1')
            sent.focus()
          } else if (res.status === 429) {
            setError('Too many requests from this connection. Please try again in an hour.')
          } else if (res.status === 400 || res.status === 422) {
            setError('Please check your email address.')
          } else {
            setError('Your request did not go through. Please try again later.')
          }
        })
        .catch(function () {
          setError('Your request did not go through. Please check your connection and try again.')
        })
        .then(function () {
          button.disabled = false
        })
    })
  })
})()
