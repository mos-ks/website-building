// Theme button and the access forms. Without this script the forms post as a normal form.

// Theme: one button. A press switches to the other theme and stores it; a press back to the
// system's theme clears the stored choice.
const toggle = document.querySelector('[data-theme-toggle]')
if (toggle) {
  const system = () => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  const label = () => {
    const dark = document.documentElement.classList.contains('dark')
    toggle.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme')
  }
  label()
  toggle.addEventListener('click', () => {
    const next = document.documentElement.classList.contains('dark') ? 'light' : 'dark'
    document.documentElement.classList.toggle('dark', next === 'dark')
    document.documentElement.classList.toggle('light', next === 'light')
    try {
      if (next === system()) localStorage.removeItem('site-theme')
      else localStorage.setItem('site-theme', next)
    } catch (e) {}
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', next === 'dark' ? '#141415' : '#fafaf9')
    label()
  })
}

// Access forms: POST /api/access as application/x-www-form-urlencoded (the same body the form
// sends without script). Any 2xx counts as received.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
for (const form of document.querySelectorAll('[data-access]')) {
  const input = form.querySelector('input[type="email"]')
  const error = form.querySelector('[data-error]')
  const done = form.parentElement.querySelector('[data-done]')
  const button = form.querySelector('button[type="submit"]')
  form.noValidate = true

  const fail = (text) => {
    error.textContent = text
    error.hidden = false
    input.setAttribute('aria-invalid', 'true')
  }
  input.addEventListener('input', () => {
    error.hidden = true
    input.removeAttribute('aria-invalid')
  })

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    const email = input.value.trim()
    if (!email) return fail('Enter your email address.'), input.focus()
    if (!EMAIL.test(email)) return fail('Enter an email address like name@yourshop.com.'), input.focus()
    button.disabled = true
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)),
      })
      if (!response.ok) throw new Error(String(response.status))
      done.querySelector('[data-email]').textContent = email
      form.hidden = true
      done.hidden = false
      done.focus()
    } catch (e) {
      fail('Your request was not sent. Please try again in a few minutes.')
    } finally {
      button.disabled = false
    }
  })
}
