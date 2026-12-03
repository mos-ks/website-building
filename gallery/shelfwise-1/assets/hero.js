// The hero: the visitor moves the days until the next delivery and the reorder list follows.
// The finished state (7 days) is already in the HTML; this only answers the slider and the play button.
import { HORIZON, REST_DAYS, reorder, reorderCsv } from './model.js'
import { rowsHtml, summaryText, downloadText, fileName } from './render.js'

const root = document.querySelector('[data-hero]')
if (root) {
  const slider = root.querySelector('#days')
  const value = root.querySelector('[data-days-value]')
  const rows = root.querySelector('[data-rows]')
  const summary = root.querySelector('[data-summary]')
  const download = root.querySelector('[data-download]')
  const play = root.querySelector('[data-play]')
  let url = null
  let timer = null

  const unit = (d) => `${d} ${d === 1 ? 'day' : 'days'}`

  function show(d) {
    slider.value = String(d)
    slider.setAttribute('aria-valuetext', unit(d))
    slider.style.setProperty('--fill', `${((d - 1) / (HORIZON - 1)) * 100}%`)
    value.textContent = unit(d)
    rows.innerHTML = rowsHtml(d)
    summary.textContent = summaryText(d)
    download.textContent = downloadText(d)
    if (url) URL.revokeObjectURL(url)
    url = null
    const empty = reorder(d).length === 0
    download.classList.toggle('is-empty', empty)
    if (empty) {
      download.removeAttribute('href')
      download.removeAttribute('download')
    } else {
      url = URL.createObjectURL(new Blob([reorderCsv(d)], { type: 'text/csv' }))
      download.href = url
      download.download = fileName(d)
    }
  }

  function stop() {
    clearTimeout(timer)
    timer = null
    play.textContent = 'Play'
    play.setAttribute('aria-pressed', 'false')
  }

  slider.addEventListener('input', () => {
    stop()
    show(Number(slider.value))
  })

  // One run from 1 to 14 days, slower at the start, then it stays at 14. No loop.
  play.addEventListener('click', () => {
    if (timer) return stop()
    play.textContent = 'Pause'
    play.setAttribute('aria-pressed', 'true')
    let d = 1
    const step = () => {
      show(d)
      if (d >= HORIZON) return stop()
      const wait = 180 + 260 * (1 - (d - 1) / (HORIZON - 1)) ** 2
      d++
      timer = setTimeout(step, wait)
    }
    step()
  })

  show(Number(slider.value) || REST_DAYS)
}
