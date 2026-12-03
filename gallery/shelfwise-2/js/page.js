// Side pages (privacy, sent, 404): only the theme button.
const button = document.querySelector('[data-theme-toggle]')
if (button) {
  const root = document.documentElement
  const system = () => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  const label = () => button.setAttribute('aria-label', root.classList.contains('light') ? 'Switch to dark theme' : 'Switch to light theme')
  button.hidden = false
  label()
  button.addEventListener('click', () => {
    const next = root.classList.contains('light') ? 'dark' : 'light'
    root.classList.toggle('light', next === 'light')
    root.classList.toggle('dark', next === 'dark')
    try {
      if (next === system()) localStorage.removeItem('site-theme')
      else localStorage.setItem('site-theme', next)
    } catch {}
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'dark' ? '#121413' : '#fafaf9')
    label()
  })
}
