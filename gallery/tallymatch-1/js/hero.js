// The hero: the visitor moves the tolerance and the panel shows which lines are claimed, per supplier,
// and how many claim emails that makes. The file arrives already showing 2.0%; this only answers the
// slider and the play button. Nothing moves by itself.
import { MAX, view, renderGroups, renderResult, valueText, tolerance, TICKS, claimed } from './model.js'

const figure = document.querySelector('[data-hero]')
if (figure) {
  const slider = figure.querySelector('[data-tolerance]')
  const groups = figure.querySelector('[data-groups]')
  const result = figure.querySelector('[data-result]')
  const value = figure.querySelector('[data-value]')
  const play = figure.querySelector('[data-play]')
  const ticks = [...figure.querySelectorAll('.tick')]
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')

  let shown = -1
  const show = (t) => {
    slider.style.setProperty('--fill', `${(t / MAX) * 100}%`)
    if (t === shown) return
    shown = t
    const v = view(t)
    groups.innerHTML = renderGroups(v)
    result.innerHTML = renderResult(v)
    value.textContent = tolerance(t)
    slider.setAttribute('aria-valuetext', valueText(v))
    ticks.forEach((el, i) => el.classList.toggle('is-claim', claimed(TICKS[i].line, t)))
  }

  let timer = 0
  const stop = () => {
    clearTimeout(timer)
    timer = 0
    figure.classList.remove('is-playing')
    play.setAttribute('aria-label', 'Play from 0% to 5%')
  }

  // One run from 0% to 5%: slow through the first steps, where lines drop out, then quicker. Under
  // reduced motion it takes the same steps; only the transitions are off (site.css).
  const run = () => {
    let t = 0
    figure.classList.add('is-playing')
    play.setAttribute('aria-label', 'Pause')
    const step = () => {
      slider.value = String(t)
      show(t)
      if (t >= MAX) return stop()
      t++
      timer = setTimeout(step, still.matches ? 60 : 110 - t)
    }
    step()
  }

  play.addEventListener('click', () => (timer ? stop() : run()))
  slider.addEventListener('input', () => {
    stop()
    show(Number(slider.value))
  })
  show(Number(slider.value))
}
