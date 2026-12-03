// The early access form, posted to /api/access. Without script the browser posts the form itself
// (application/x-www-form-urlencoded) and the backend answers with a page; with script the same fields
// go in the same encoding and the answer shows beside the form.
//
// Contract for the backend (see README.md): fields `email` (at most 254), `website` (honeypot, must be
// empty), `source` (hero or end). Answers: 2xx sent; 400/422 with {"error":"email"} a bad address;
// 429 too many requests.
const MESSAGES = {
  empty: 'Enter your email address.',
  invalid: 'Enter an email address like name@restaurant.com.',
  limit: 'Too many requests from this connection. Please try again in an hour.',
  failed: 'Your request did not go through. Please try again in a few minutes.',
}

const looksLikeEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 254

for (const form of document.querySelectorAll('[data-access]')) {
  const input = form.querySelector('input[type=email]')
  const error = form.querySelector('[data-error]')
  const next = form.querySelector('[data-next]')
  const button = form.querySelector('button[type=submit]')

  const fail = (text) => {
    error.textContent = text
    input.setAttribute('aria-invalid', 'true')
    input.focus()
  }
  input.addEventListener('input', () => {
    if (!error.textContent) return
    error.textContent = ''
    input.removeAttribute('aria-invalid')
  })

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    const email = input.value.trim()
    if (!email) return fail(MESSAGES.empty)
    if (!looksLikeEmail(email)) return fail(MESSAGES.invalid)
    input.value = email
    button.disabled = true
    form.setAttribute('aria-busy', 'true')
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new URLSearchParams(new FormData(form)),
      })
      if (response.ok) {
        form.classList.add('is-sent')
        next.textContent = `Thank you. We will write to ${email} within 3 working days with a slot for a 20‑minute setup call.`
        next.setAttribute('role', 'status')
        next.focus?.()
        return
      }
      if (response.status === 429) return fail(MESSAGES.limit)
      if (response.status === 400 || response.status === 422) return fail(MESSAGES.invalid)
      fail(MESSAGES.failed)
    } catch {
      fail(MESSAGES.failed)
    } finally {
      button.disabled = false
      form.removeAttribute('aria-busy')
    }
  })
}
