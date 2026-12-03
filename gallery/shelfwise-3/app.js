// The page's script: the theme button, the hero's slider and play button, and the access form.
// The page is complete without it.
;(function () {
  var root = document.documentElement

  // Theme: one button. A press switches and stores the choice; a press back to the system's
  // theme clears it.
  var toggle = document.querySelector('[data-theme-toggle]')
  var systemDark = window.matchMedia('(prefers-color-scheme: dark)')
  function labelTheme() {
    if (!toggle) return
    var dark = root.classList.contains('dark')
    toggle.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme')
    var meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', dark ? '#141415' : '#fafaf9')
  }
  if (toggle) {
    labelTheme()
    toggle.addEventListener('click', function () {
      var dark = !root.classList.contains('dark')
      root.classList.toggle('dark', dark)
      root.classList.toggle('light', !dark)
      try {
        if (dark === systemDark.matches) localStorage.removeItem('site-theme')
        else localStorage.setItem('site-theme', dark ? 'dark' : 'light')
      } catch (e) {}
      labelTheme()
    })
  }

  // Hero: the slider sets the delivery day; rows, summary and reorder list follow.
  var M = window.ShelfwiseModel
  var H = window.ShelfwiseHero
  var slider = document.querySelector('[data-slider]')
  if (M && H && slider) {
    var rowsEl = document.querySelectorAll('[data-row]')
    var dayEl = document.querySelector('[data-day]')
    var summaryEl = document.querySelector('[data-summary]')
    var reorderEl = document.querySelector('[data-reorder]')
    var playBtn = document.querySelector('[data-play]')
    var byId = {}
    M.rows.forEach(function (r) {
      byId[r.id] = r
    })
    var shown = Number(slider.value)

    function show(d) {
      shown = d
      slider.value = String(d)
      slider.style.setProperty('--fill', (d / M.HORIZON) * 100 + '%')
      var text = H.deliveryText(d) + ': ' + H.summary(d)
      slider.setAttribute('aria-valuetext', text)
      dayEl.textContent = d === 0 ? 'Today' : 'Day ' + d
      summaryEl.textContent = text
      var x = String(d * H.SCALE)
      rowsEl.forEach(function (li) {
        var row = byId[li.getAttribute('data-row')]
        var v = li.querySelector('[data-verdict]')
        v.textContent = H.verdictText(row, d)
        v.className = 'verdict is-' + M.verdict(row, d)
        var line = li.querySelector('[data-delivery]')
        line.setAttribute('x1', x)
        line.setAttribute('x2', x)
      })
      reorderEl.innerHTML = H.reorderHtml(d)
    }

    // Play runs the day once from today to day 14, slowest at the start, and stops there.
    var timer = 0
    var playing = false
    function setPlaying(on) {
      playing = on
      playBtn.classList.toggle('is-playing', on)
      playBtn.setAttribute('aria-label', on ? 'Pause' : 'Play from today to day 14')
    }
    function stop() {
      clearTimeout(timer)
      timer = 0
      setPlaying(false)
    }
    function step(d) {
      show(d)
      if (d >= M.HORIZON) return stop()
      timer = setTimeout(function () {
        step(d + 1)
      }, 520 - d * 18)
    }
    playBtn.addEventListener('click', function () {
      if (playing) return stop()
      setPlaying(true)
      step(0)
    })
    slider.addEventListener('pointerdown', stop)
    slider.addEventListener('keydown', stop)
    slider.addEventListener('input', function () {
      stop()
      show(Number(slider.value))
    })
    slider.style.setProperty('--fill', (shown / M.HORIZON) * 100 + '%')
  }

  // Access form: checks the address here and posts the same fields the plain form posts.
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  document.querySelectorAll('form.access').forEach(function (form) {
    var input = form.querySelector('input[type=email]')
    var error = form.querySelector('[data-error]')
    var sent = form.querySelector('[data-sent]')
    var button = form.querySelector('button[type=submit]')
    function fail(msg) {
      error.textContent = msg
      input.setAttribute('aria-invalid', 'true')
      input.focus()
    }
    input.addEventListener('input', function () {
      if (input.hasAttribute('aria-invalid')) {
        error.textContent = ''
        input.removeAttribute('aria-invalid')
      }
    })
    form.addEventListener('submit', function (e) {
      e.preventDefault()
      var email = input.value.trim()
      if (!email) return fail('Enter your email address.')
      if (!EMAIL.test(email) || email.length > 254) return fail('This does not look like an email address.')
      error.textContent = ''
      input.removeAttribute('aria-invalid')
      button.disabled = true
      fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: new URLSearchParams(new FormData(form)).toString(),
      })
        .then(function (res) {
          if (res.status === 429) throw new Error('rate')
          if (!res.ok) throw new Error('server')
          form.querySelector('.access-row').hidden = true
          sent.hidden = false
          sent.textContent = 'Thank you. We will reply to ' + email + ' within 2 working days.'
        })
        .catch(function (err) {
          error.textContent =
            err && err.message === 'rate'
              ? 'Too many requests from here. Please try again in an hour.'
              : 'Your request did not go through. Please try again in a few minutes.'
        })
        .then(function () {
          button.disabled = false
        })
    })
  })
})()
