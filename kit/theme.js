// Before first paint, so the page never flashes the other theme. A file rather than an inline
// script: the Content-Security-Policy allows scripts from this site only. The key and values match the
// site's theme picker.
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
  // Scenes rewind and play only where motion is welcome (motion.css).
  root.classList.toggle('motion', !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  var meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', dark ? '#0a0a0a' : '#f2f2f2')
})()
