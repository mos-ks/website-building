// Before first paint, so the page never flashes the other theme. A file rather than an inline script:
// a strict Content-Security-Policy allows scripts from this site only. The default follows the system
// and stores nothing; the header button switches to the other theme and stores it, and switching back
// to the system's theme clears the stored choice.
;(function () {
  var key = 'site-theme'
  var system = window.matchMedia('(prefers-color-scheme: dark)')
  var root = document.documentElement
  var stored = null
  try {
    stored = localStorage.getItem(key)
  } catch (e) {}
  if (stored !== 'light' && stored !== 'dark') stored = null
  var apply = function (dark) {
    root.classList.toggle('light', !dark)
    root.classList.toggle('dark', dark)
    var meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', dark ? '#121417' : '#f8f9fa')
    var button = document.querySelector('[data-theme-toggle]')
    if (button) button.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme')
  }
  apply(stored ? stored === 'dark' : system.matches)
  system.addEventListener('change', function () {
    if (!stored) apply(system.matches)
  })
  document.addEventListener('DOMContentLoaded', function () {
    apply(root.classList.contains('dark'))
    var button = document.querySelector('[data-theme-toggle]')
    if (!button) return
    button.addEventListener('click', function () {
      var dark = !root.classList.contains('dark')
      stored = dark === system.matches ? null : dark ? 'dark' : 'light'
      try {
        if (stored) localStorage.setItem(key, stored)
        else localStorage.removeItem(key)
      } catch (e) {}
      apply(dark)
    })
  })
})()
