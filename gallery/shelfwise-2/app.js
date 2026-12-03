// Theme button, the hero's delivery slider, and the access form. No dependencies.
;(function () {
  'use strict'

  // Theme: one button. A press switches to the other theme and stores it; a press back to the
  // system's theme clears the stored choice.
  var root = document.documentElement
  var systemDark = window.matchMedia('(prefers-color-scheme: dark)')
  function labelTheme(btn) {
    btn.setAttribute('aria-label', root.classList.contains('dark') ? 'Switch to light theme' : 'Switch to dark theme')
  }
  document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
    labelTheme(btn)
    btn.addEventListener('click', function () {
      var dark = !root.classList.contains('dark')
      root.classList.toggle('dark', dark)
      root.classList.toggle('light', !dark)
      try {
        if (dark === systemDark.matches) localStorage.removeItem('site-theme')
        else localStorage.setItem('site-theme', dark ? 'dark' : 'light')
      } catch (e) {}
      var meta = document.querySelector('meta[name="theme-color"]')
      if (meta) meta.setAttribute('content', dark ? '#141415' : '#fafaf9')
      labelTheme(btn)
    })
  })

  // Hero: the delivery day sets every row's verdict and moves the delivery line.
  var S = window.Shelfwise
  var slider = document.querySelector('[data-delivery]')
  if (S && slider) {
    var list = document.querySelector('[data-list]')
    var rows = Array.prototype.slice.call(list.querySelectorAll('.row'))
    var counts = Array.prototype.slice.call(list.querySelectorAll('[data-group]'))
    var deliveryText = document.querySelector('[data-delivery-text]')
    var summary = document.querySelector('[data-summary]')
    var play = document.querySelector('[data-play]')
    var shown = -1

    var show = function (d) {
      if (d === shown) return
      shown = d
      rows.forEach(function (row) {
        var p = S.products[Number(row.getAttribute('data-p'))]
        var v = S.verdictAt(p, d)
        row.className = 'row is-' + v
        row.querySelector('[data-verdict]').textContent = S.verdictText(p, d)
        var line = row.querySelector('[data-delivery-line]')
        line.setAttribute('x1', String(d * S.UNIT))
        line.setAttribute('x2', String(d * S.UNIT))
      })
      counts.forEach(function (el) {
        el.textContent = S.supplierText(S.groups[Number(el.getAttribute('data-group'))].products, d)
      })
      deliveryText.textContent = S.deliveryText(d)
      summary.textContent = S.summaryText(d)
      slider.setAttribute('aria-valuetext', S.deliveryText(d) + ': ' + S.summaryText(d))
      // The filled part of the track, through the CSSOM (the policy allows no inline styles in HTML).
      slider.style.setProperty('--fill', ((d - 1) / (S.HORIZON - 1)) * 100 + '%')
    }

    // One play-through, day 1 to day 14: the first days get the most time, then it picks up speed.
    var timer = 0
    var stop = function () {
      clearTimeout(timer)
      timer = 0
      play.classList.remove('is-playing')
      play.setAttribute('aria-label', 'Play: move the delivery from day 1 to day 14')
    }
    var step = function (d) {
      slider.value = String(d)
      show(d)
      if (d >= S.HORIZON) {
        stop()
        return
      }
      timer = setTimeout(function () { step(d + 1) }, 260 + 340 * Math.pow(1 - (d - 1) / (S.HORIZON - 1), 2))
    }
    play.addEventListener('click', function () {
      if (timer) {
        stop()
        return
      }
      play.classList.add('is-playing')
      play.setAttribute('aria-label', 'Pause')
      var from = Number(slider.value) >= S.HORIZON ? 1 : Number(slider.value)
      step(from)
    })

    slider.addEventListener('input', function () {
      if (timer) stop()
      show(Number(slider.value))
    })
    slider.addEventListener('pointerdown', function () { if (timer) stop() })
    slider.addEventListener('keydown', function () { if (timer) stop() })

    show(Number(slider.value))
  }

  // Access form: same endpoint and fields with or without script. With script, the answer shows in
  // place and errors sit beside the field.
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  document.querySelectorAll('[data-access]').forEach(function (form) {
    form.setAttribute('novalidate', '')
    var input = form.querySelector('input[type=email]')
    var error = form.querySelector('.access-error')
    var done = form.querySelector('.access-done')
    var button = form.querySelector('button[type=submit]')

    var fail = function (text) {
      error.textContent = text
      error.hidden = false
      input.setAttribute('aria-invalid', 'true')
      input.setAttribute('aria-errormessage', error.id)
    }
    var clear = function () {
      error.hidden = true
      error.textContent = ''
      input.removeAttribute('aria-invalid')
    }
    input.addEventListener('input', function () {
      if (input.getAttribute('aria-invalid')) clear()
    })

    form.addEventListener('submit', function (event) {
      event.preventDefault()
      clear()
      var email = input.value.trim()
      if (!email) return fail('Enter your email address.')
      if (email.length > 254 || !EMAIL.test(email)) return fail('Enter an email address like you@yourshop.com.')
      button.disabled = true
      var body = new URLSearchParams()
      body.set('email', email)
      body.set('website', form.querySelector('input[name=website]').value)
      fetch(form.getAttribute('action'), {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      })
        .then(function (res) {
          if (res.ok) {
            form.classList.add('is-sent')
            done.textContent = 'Thank you. We will read your request and reply to ' + email + ' within 2 working days.'
            return
          }
          if (res.status === 400 || res.status === 422) return fail('Enter an email address like you@yourshop.com.')
          if (res.status === 429) return fail('Too many requests from here. Please try again in an hour.')
          fail('Your request did not go through. Please try again later.')
        })
        .catch(function () {
          fail('Your request did not go through. Check your connection and try again.')
        })
        .then(function () {
          button.disabled = false
        })
    })
  })
})()
