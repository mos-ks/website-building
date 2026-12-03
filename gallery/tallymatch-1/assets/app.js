// The page's script: the theme button, the hero's tolerance control and the access forms.
// Everything here improves a page that is already complete without it.
import { render, summary, REST, MAX, pct } from "./hero-view.js";

const root = document.documentElement;

/* Theme: one button. A press switches to the other theme and stores it; a press back to the
   system's theme clears the stored choice. */
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
const themeBtn = document.getElementById("theme");
function labelTheme() {
  const dark = root.classList.contains("dark");
  themeBtn?.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
}
if (themeBtn) {
  themeBtn.hidden = false;
  labelTheme();
  themeBtn.addEventListener("click", () => {
    const dark = !root.classList.contains("dark");
    root.classList.toggle("dark", dark);
    root.classList.toggle("light", !dark);
    try {
      if (dark === systemDark.matches) localStorage.removeItem("site-theme");
      else localStorage.setItem("site-theme", dark ? "dark" : "light");
    } catch {}
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#111216" : "#fafafa");
    labelTheme();
  });
}

/* Hero: the tolerance slider redraws the claims; play runs it once from 0 to 5%. It rests at 2.0%,
   the state the HTML already shows, and never moves by itself. */
const view = document.getElementById("hero-view");
const slider = document.getElementById("tol");
const out = document.getElementById("tol-out");
const playBtn = document.getElementById("play");
let shown = REST;
let timer = 0;

function show(tol) {
  if (tol !== shown) view.innerHTML = render(tol);
  shown = tol;
  slider.value = (tol / 10).toFixed(1);
  out.textContent = pct(tol);
  slider.setAttribute("aria-valuetext", summary(tol));
  slider.style.setProperty("--fill", `${(tol / MAX) * 100}%`);
}

function stop() {
  clearTimeout(timer);
  timer = 0;
  playBtn.setAttribute("aria-label", "Play: move the tolerance from 0 to 5%");
  playBtn.classList.remove("is-playing");
}

function play() {
  let tol = shown >= MAX ? 0 : shown;
  show(tol);
  playBtn.setAttribute("aria-label", "Pause");
  playBtn.classList.add("is-playing");
  const step = () => {
    tol += 1;
    show(tol);
    if (tol < MAX) timer = setTimeout(step, 90);
    else stop();
  };
  timer = setTimeout(step, shown === 0 ? 500 : 90);
}

if (view && slider) {
  show(REST);
  slider.addEventListener("input", () => {
    if (timer) stop();
    show(Math.round(Number(slider.value) * 10));
  });
  slider.addEventListener("pointerdown", () => timer && stop());
  slider.addEventListener("keydown", () => timer && stop());
  playBtn.hidden = false;
  playBtn.addEventListener("click", () => (timer ? stop() : play()));
}

/* Access forms: both post to /api/access as a normal form, so the same endpoint serves a browser
   without script (it answers with a redirect to /thanks.html) and this script (it reads the status). */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

for (const form of document.querySelectorAll("form.access")) {
  form.noValidate = true;
  const field = form.querySelector('input[type="email"]');
  const error = form.querySelector(".f-error");
  const button = form.querySelector('button[type="submit"]');

  const fail = (text) => {
    error.textContent = text;
    field.setAttribute("aria-invalid", "true");
  };
  field.addEventListener("input", () => {
    if (field.getAttribute("aria-invalid")) {
      field.removeAttribute("aria-invalid");
      error.textContent = "";
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = field.value.trim();
    if (!email) return fail("Enter your email address."), field.focus();
    if (email.length > 254 || !EMAIL.test(email)) return fail("Enter an email address like name@restaurant.com."), field.focus();

    error.textContent = "";
    button.disabled = true;
    const label = button.textContent;
    button.textContent = "Sending…";
    let res;
    try {
      res = await fetch(form.action, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: new URLSearchParams(new FormData(form)),
      });
    } catch {
      res = null;
    }
    button.disabled = false;
    button.textContent = label;

    if (res && res.ok) {
      const sent = document.createElement("div");
      sent.className = "f-sent";
      sent.setAttribute("role", "status");
      const a = document.createElement("p");
      a.textContent = `Thank you. We have your request for ${email}.`;
      const b = document.createElement("p");
      b.className = "small muted";
      b.textContent = "We reply within 3 working days with a slot for a 20 minute setup call.";
      sent.append(a, b);
      form.replaceChildren(sent);
      sent.tabIndex = -1;
      sent.focus();
    } else if (res && res.status === 429) {
      fail("Too many requests from this connection. Try again in an hour.");
    } else if (res && res.status === 400) {
      fail("That address was not accepted. Check it and try again.");
    } else {
      fail("Your request did not go through. Try again in a few minutes.");
    }
  });
}

/* The header button leads to the first form and puts the cursor in it. */
document.querySelector(".header .btn")?.addEventListener("click", () => {
  requestAnimationFrame(() => document.getElementById("email-hero")?.focus({ preventScroll: true }));
});
