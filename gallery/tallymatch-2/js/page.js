// Secondary pages: the theme switch only.
const btn = document.querySelector('[data-theme-toggle]')
if (btn) {
  const root = document.documentElement
  const system = () => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  const label = () => btn.setAttribute('aria-label', root.classList.contains('dark') ? 'Switch to light theme' : 'Switch to dark theme')
  label()
  btn.addEventListener('click', () => {
    const next = root.classList.contains('dark') ? 'light' : 'dark'
    try {
      if (next === system()) localStorage.removeItem('site-theme')
      else localStorage.setItem('site-theme', next)
    } catch {}
    root.classList.toggle('dark', next === 'dark')
    root.classList.toggle('light', next !== 'dark')
    label()
  })
}
