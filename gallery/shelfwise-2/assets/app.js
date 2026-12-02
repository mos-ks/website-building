// Shelfwise landing page. No dependencies, no build step. The HTML already holds the finished
// state (delivery in 7 days); this file makes the slider, the play button, the download and the
// forms work. Every figure comes from the rows' data attributes, which are the beta deli's export.
;(function () {
  'use strict'

  /* Theme: one button. A press switches to the other theme and stores it; a press back to the
     system's theme clears the stored choice. */
  var root = document.documentElement
  var systemDark = window.matchMedia('(prefers-color-scheme: dark)')
  var themeBtn = document.querySelector('.theme-btn')
  function labelTheme() {
    if (!themeBtn) return
    var dark = root.classList.contains('dark')
    themeBtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme')
  }
  function applyTheme(dark) {
    root.classList.toggle('dark', dark)
    root.classList.toggle('light', !dark)
    var meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', dark ? '#161512' : '#faf8f4')
    labelTheme()
  }
  if (themeBtn) {
    labelTheme()
    themeBtn.addEventListener('click', function () {
      var dark = !root.classList.contains('dark')
      applyTheme(dark)
      try {
        if (dark === systemDark.matches) localStorage.removeItem('site-theme')
        else localStorage.setItem('site-theme', dark ? 'dark' : 'light')
      } catch (e) {}
    })
    systemDark.addEventListener('change', function (e) {
      var stored = null
      try { stored = localStorage.getItem('site-theme') } catch (err) {}
      if (!stored) applyTheme(e.matches)
    })
  }

  /* The reorder list. */
  var panel = document.getElementById('list')
  if (panel) initList(panel)

  function initList(panel) {
    var HORIZON = Number(panel.dataset.horizon) || 14
    var MIN_HISTORY = Number(panel.dataset.minHistory) || 7
    var EPS = 1e-9
    var slider = document.getElementById('days')
    var out = document.getElementById('days-out')
    var play = document.getElementById('play')
    var summary = document.getElementById('summary')
    var download = document.getElementById('download')
    var groups = Array.prototype.slice.call(panel.querySelectorAll('.supplier'))

    // Run-out in days at the high, average and low daily sales estimate.
    function model(row) {
      var d = row.dataset
      var stock = Number(d.stock)
      var avg = Number(d.avg)
      var low = d.low === '' ? NaN : Number(d.low)
      var high = d.high === '' ? NaN : Number(d.high)
      if (Number(d.history) < MIN_HISTORY || !(avg > 0)) return { known: false }
      return {
        known: true,
        earliest: high > 0 ? stock / high : stock / avg,
        expected: stock / avg,
        latest: low > 0 ? stock / low : Infinity,
      }
    }
    function dayOf(days) { return Math.ceil(days - EPS) }
    function state(m, n) {
      if (!m.known) return 'none'
      if (m.expected <= n + EPS) return 'out'
      if (m.earliest <= n + EPS) return 'maybe'
      return 'ok'
    }
    var VERDICT = { maybe: 'May run out', ok: 'In stock', none: 'Not enough history' }
    function plural(k, one, many) { return k + ' ' + (k === 1 ? one : many) }

    var rows = groups.map(function (g) {
      return Array.prototype.slice.call(g.querySelectorAll('.row')).map(function (row) {
        var m = model(row)
        var x = function (days) { return (Math.min(days, HORIZON) * 10).toFixed(2).replace(/\.?0+$/, '') }
        var rect = row.querySelector('.r-range')
        var mid = row.querySelector('.r-mid')
        if (m.known) {
          rect.setAttribute('x', x(m.earliest))
          rect.setAttribute('width', (Math.min(m.latest, HORIZON) * 10 - Math.min(m.earliest, HORIZON) * 10).toFixed(2).replace(/\.?0+$/, ''))
          if (m.expected <= HORIZON) {
            mid.setAttribute('x1', x(m.expected)); mid.setAttribute('x2', x(m.expected)); mid.removeAttribute('visibility')
          } else mid.setAttribute('visibility', 'hidden')
        }
        return {
          el: row,
          m: m,
          supplier: g.querySelector('h3').textContent,
          product: row.querySelector('.r-product').textContent,
          stock: row.dataset.stock,
          verdict: row.querySelector('.r-verdict'),
          due: row.querySelector('.r-due'),
        }
      })
    })

    function render(n) {
      var total = 0, maybe = 0, suppliers = 0
      rows.forEach(function (list, gi) {
        var count = 0
        list.forEach(function (r) {
          var s = state(r.m, n)
          r.el.classList.remove('is-out', 'is-maybe', 'is-ok', 'is-none')
          r.el.classList.add('is-' + s)
          r.verdict.textContent = s === 'out' ? 'Out by day ' + dayOf(r.m.expected) : VERDICT[s]
          r.due.setAttribute('x1', n * 10); r.due.setAttribute('x2', n * 10)
          if (s === 'out' || s === 'maybe') count++
          if (s === 'maybe') maybe++
        })
        groups[gi].querySelector('.g-count').textContent = count ? count + ' to reorder' : 'nothing to reorder'
        total += count
        if (count) suppliers++
      })
      var days = plural(n, 'day', 'days')
      out.textContent = days
      slider.setAttribute('aria-valuetext', days)
      slider.style.setProperty('--fill', ((n - 1) / (HORIZON - 1)) * 100 + '%')
      if (!total) summary.textContent = 'Nothing runs out by day ' + n + '.'
      else {
        summary.textContent = 'To reorder: ' + plural(total, 'product', 'products') + ' from ' + plural(suppliers, 'supplier', 'suppliers') + '.' +
          (maybe ? ' ' + (maybe === 1 ? '1 of them runs' : maybe + ' of them run') + ' out only if sales run high.' : '')
      }
      download.disabled = !total
    }

    var timer = null
    function stop(label) {
      if (timer) clearTimeout(timer)
      timer = null
      play.textContent = label
    }
    slider.addEventListener('input', function () {
      if (timer) stop('Play')
      render(Number(slider.value))
    })
    play.addEventListener('click', function () {
      if (timer) { stop('Play'); return }
      var n = 1
      play.textContent = 'Pause'
      ;(function step() {
        slider.value = n
        render(n)
        if (n >= HORIZON) { stop('Play again'); return }
        n++
        // The first days get the most time, then it picks up speed.
        timer = setTimeout(step, n < 4 ? 520 : 300)
      })()
    })

    function cell(v) {
      v = String(v)
      return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v
    }
    function dayCell(days) { return days > HORIZON ? 'beyond ' + HORIZON : String(dayOf(days)) }
    download.hidden = false
    download.addEventListener('click', function () {
      var n = Number(slider.value)
      var lines = [['supplier', 'product', 'stock_today', 'status', 'runs_out_day', 'earliest_day', 'latest_day'].join(',')]
      rows.forEach(function (list) {
        list.forEach(function (r) {
          var s = state(r.m, n)
          if (s !== 'out' && s !== 'maybe') return
          lines.push([r.supplier, r.product, r.stock, s === 'out' ? 'out' : 'may run out',
            dayCell(r.m.expected), dayCell(r.m.earliest), dayCell(r.m.latest)].map(cell).join(','))
        })
      })
      var blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/csv' })
      var a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'reorder-list-day-' + n + '.csv'
      document.body.appendChild(a)
      a.click()
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove() }, 0)
    })

    render(Number(slider.value))
  }

  /* Access forms: posted as an ordinary form without script; with script, sent in place. */
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  Array.prototype.forEach.call(document.querySelectorAll('form.access'), function (form) {
    var input = form.querySelector('input[type="email"]')
    var status = form.querySelector('.status')
    var button = form.querySelector('button[type="submit"]')
    function say(text, error) {
      status.textContent = text
      status.classList.toggle('is-error', !!error)
    }
    input.addEventListener('input', function () {
      if (input.getAttribute('aria-invalid')) { input.removeAttribute('aria-invalid'); say('') }
    })
    form.addEventListener('submit', function (e) {
      e.preventDefault()
      var email = input.value.trim()
      if (!EMAIL.test(email)) {
        input.setAttribute('aria-invalid', 'true')
        say('Enter an email address, for example you@yourshop.com.', true)
        input.focus()
        return
      }
      var body = new URLSearchParams(new FormData(form))
      body.set('email', email)
      button.disabled = true
      say('Sending…')
      fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      })
        .then(function (res) {
          if (res.status === 429) throw new Error('rate')
          if (!res.ok) throw new Error('http')
          form.querySelector('.access-row').hidden = true
          form.querySelector('.field-label').hidden = true
          say('Thank you. We will reply to ' + email + ' within 2 working days.')
        })
        .catch(function (err) {
          button.disabled = false
          say(err && err.message === 'rate'
            ? 'Too many requests from this address. Please try again in an hour.'
            : 'Your request could not be sent. Please try again later.', true)
        })
    })
  })
})()
