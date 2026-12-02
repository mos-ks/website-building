// Tallymatch landing page: theme button, the tolerance control on the claim list, and the access
// forms. The HTML already holds the finished state (2% tolerance); this only answers the visitor.
;(function () {
  'use strict'

  var root = document.documentElement
  var euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' })
  var pct = function (t) {
    return t.toFixed(1) + '%'
  }

  // ---------- Theme: one button, stores a choice only when it differs from the system ----------
  var themeBtn = document.querySelector('[data-theme-toggle]')
  var systemDark = window.matchMedia('(prefers-color-scheme: dark)')
  function labelTheme() {
    if (!themeBtn) return
    var dark = root.classList.contains('dark')
    themeBtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme')
  }
  function applyTheme(dark) {
    root.classList.toggle('dark', dark)
    root.classList.toggle('light', !dark)
    var meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', dark ? '#161513' : '#faf8f4')
    labelTheme()
  }
  if (themeBtn) {
    labelTheme()
    themeBtn.addEventListener('click', function () {
      var dark = !root.classList.contains('dark')
      try {
        if (dark === systemDark.matches) localStorage.removeItem('site-theme')
        else localStorage.setItem('site-theme', dark ? 'dark' : 'light')
      } catch (e) {}
      applyTheme(dark)
    })
    systemDark.addEventListener('change', function (e) {
      var stored = null
      try {
        stored = localStorage.getItem('site-theme')
      } catch (err) {}
      if (!stored) applyTheme(e.matches)
    })
  }

  // ---------- The claim list: which lines are flagged at a tolerance ----------
  var claim = document.querySelector('[data-claim]')
  if (claim) {
    var slider = claim.querySelector('[data-tol]')
    var out = claim.querySelector('[data-tol-out]')
    var totalEl = claim.querySelector('[data-total]')
    var linesEl = claim.querySelector('[data-lines]')
    var emailsEl = claim.querySelector('[data-emails]')
    var playBtn = claim.querySelector('[data-play]')
    var suppliers = Array.prototype.map.call(claim.querySelectorAll('[data-supplier]'), function (el) {
      return {
        el: el,
        sum: el.querySelector('[data-sum]'),
        lines: Array.prototype.map.call(el.querySelectorAll('[data-pct]'), function (li) {
          return {
            el: li,
            pct: Number(li.getAttribute('data-pct')),
            cents: Number(li.getAttribute('data-cents')),
            verdict: li.querySelector('[data-verdict]'),
          }
        }),
      }
    })
    var max = Number(slider.max)

    var render = function (t) {
      var totalCents = 0
      var count = 0
      var emails = 0
      suppliers.forEach(function (s) {
        var cents = 0
        s.lines.forEach(function (l) {
          // At or below the tolerance counts as rounding or weight.
          var flagged = l.pct > t
          l.el.classList.toggle('is-flagged', flagged)
          l.el.classList.toggle('is-within', !flagged)
          l.verdict.textContent = flagged ? '' : ' · within tolerance'
          if (flagged) {
            cents += l.cents
            count++
          }
        })
        totalCents += cents
        if (cents > 0) emails++
        s.el.classList.toggle('is-quiet', cents === 0)
        s.sum.innerHTML = ''
        var b = document.createElement('b')
        b.textContent = cents > 0 ? euro.format(cents / 100) : 'No claim'
        s.sum.appendChild(b)
        if (cents > 0) s.sum.appendChild(document.createTextNode(' to claim'))
      })
      totalEl.textContent = euro.format(totalCents / 100)
      linesEl.textContent = count + (count === 1 ? ' line over ' : ' lines over ') + pct(t)
      emailsEl.textContent = emails + (emails === 1 ? ' claim email' : ' claim emails')
      out.textContent = pct(t)
      slider.setAttribute('aria-valuetext', t.toFixed(1) + ' percent')
      // Through the CSSOM: a strict Content-Security-Policy drops inline style attributes.
      slider.style.setProperty('--fill', (t / max) * 100 + '%')
    }

    var timer = 0
    var stop = function () {
      if (timer) clearTimeout(timer)
      timer = 0
      playBtn.setAttribute('aria-pressed', 'false')
      playBtn.setAttribute('aria-label', 'Play the tolerance from 0 to 5%')
    }
    // Runs the control once from 0 to 5%, a step every 450ms. It never starts by itself.
    var play = function () {
      var step = Number(slider.step)
      var t = 0
      playBtn.setAttribute('aria-pressed', 'true')
      playBtn.setAttribute('aria-label', 'Pause')
      var tick = function () {
        slider.value = String(t)
        render(t)
        if (t >= max) {
          timer = 0
          stop()
          return
        }
        t = Math.min(max, t + step)
        timer = setTimeout(tick, 450)
      }
      tick()
    }

    slider.addEventListener('input', function () {
      if (timer) stop()
      render(Number(slider.value))
    })
    slider.addEventListener('pointerdown', function () {
      if (timer) stop()
    })
    playBtn.addEventListener('click', function () {
      if (timer) stop()
      else play()
    })
    render(Number(slider.value))
  }

  // ---------- Access forms: POST /api/access ----------
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  Array.prototype.forEach.call(document.querySelectorAll('[data-access]'), function (form) {
    var input = form.querySelector('input[type=email]')
    var error = form.querySelector('.field-error')
    var button = form.querySelector('button[type=submit]')
    form.noValidate = true

    var showError = function (text) {
      error.textContent = text
      input.setAttribute('aria-invalid', text ? 'true' : 'false')
    }
    input.addEventListener('input', function () {
      if (error.textContent) showError('')
    })

    form.addEventListener('submit', function (e) {
      e.preventDefault()
      var email = input.value.trim()
      if (!email) {
        showError('Please enter your email address.')
        input.focus()
        return
      }
      if (email.length > 254 || !EMAIL.test(email)) {
        showError('This does not look like an email address. Please check it.')
        input.focus()
        return
      }
      showError('')
      button.disabled = true
      var body = new URLSearchParams(new FormData(form))
      body.set('email', email)
      fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
        credentials: 'same-origin',
      })
        .then(function (res) {
          if (res.ok) return done(email)
          if (res.status === 400 || res.status === 422) {
            showError('This does not look like an email address. Please check it.')
          } else if (res.status === 429) {
            showError('Too many requests from your connection. Please try again in an hour.')
          } else {
            showError('Your request could not be sent. Please try again in a few minutes.')
          }
        })
        .catch(function () {
          showError('Your request could not be sent. Please check your connection and try again.')
        })
        .then(function () {
          button.disabled = false
        })
    })

    var done = function (email) {
      var box = document.createElement('div')
      box.className = 'access-done'
      box.setAttribute('role', 'status')
      box.setAttribute('tabindex', '-1')
      var p1 = document.createElement('p')
      var strong = document.createElement('strong')
      strong.textContent = 'Thank you. Your request is in.'
      p1.appendChild(strong)
      var p2 = document.createElement('p')
      p2.textContent =
        'We reply to ' + email + ' within 3 working days with a slot for a 20-minute setup call.'
      box.appendChild(p1)
      box.appendChild(p2)
      form.replaceChildren(box)
      box.focus()
    }
  })
})()
