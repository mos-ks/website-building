// Before first paint, so the page never flashes the other theme. A file, not an inline script: the
// Content-Security-Policy allows scripts from this site only. The default follows the system and stores
// nothing; main.js stores a choice only when it differs from the system.
;(function () {
  var pref = 'system'
  try {
    var stored = localStorage.getItem('site-theme')
    if (stored === 'light' || stored === 'dark') pref = stored
  } catch (e) {}
  var dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  var root = document.documentElement
  root.classList.toggle('light', !dark)
  root.classList.toggle('dark', dark)
  root.classList.toggle('motion', !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  var meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', dark ? '#121413' : '#fafaf9')
})()
