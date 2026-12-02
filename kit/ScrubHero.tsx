import { Pause, Play } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { startField, token } from './field'
import { REDUCED_MOTION } from './scene'
import { ARRIVES_AT, estimateAt, MARKS, marksAt, ROWS, STEPS } from './scrub-model'

/**
 * The hero: the headline beside one panel the visitor drives.
 *
 * The panel shows every row of the model (scrub-model.ts) on one 0 to 1 scale: a line with the
 * row's name and figures in HTML, and under it a pile of marks on a canvas with the interval in the
 * second colour and the figure as an ink tick. A slider sets how many items are in. The panel rests
 * at the finished state, the one the server renders, so every visit, screenshot and link preview
 * shows the same figures; it never moves by itself. The play button runs the slider from none to
 * all once, and any touch of the controls stops that. Reduced motion and no script show the same
 * finished state.
 *
 * Needs: React 19, lucide-react, Tailwind v4 with tokens.css and motion.css (`.scrub`, `press`,
 * `type-display`, `tabular` utilities), field.ts and scene.ts. No inline styles: the slider's filled
 * part comes from `--fill`, set through the CSSOM.
 */

/** The words of the panel, which the page owns with the rest of its copy, one set per language. */
export interface ScrubHeroText {
  title: string
  /** "30 items", for the panel's header. */
  items: (n: number) => string
  value: string
  interval: string
  /** The rows' list, for screen readers. */
  rows: string
  /** The slider's label. */
  control: string
  /** "12 of 30", beside the slider. */
  counted: (k: number, n: number) => string
  /** "12 of 30 items in", the slider's value text. */
  countedLong: (k: number, n: number) => string
  play: string
  pause: string
  /** What moving the slider shows, in the panel's footer. */
  hint: string
  /** What one mark is, and what the edges mean, under the panel. */
  caption: string
  /** Each row's note, by row id. */
  notes: Record<string, string>
}

const cx = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' ')

/** A soft lift for a panel on a light page; dark themes get their depth from the surface step. */
const PANEL_SHADOW = '[:root.light_&]:shadow-[0_16px_40px_-20px_rgb(0_0_0/0.18)]'

/** How long the first item waits once a play starts. */
const LEAD_IN = 0.4

export function ScrubHero({ t, lang, lead }: { t: ScrubHeroText; lang: string; lead: ReactNode }) {
  const slider = useRef<HTMLInputElement>(null)
  const [k, setK] = useState(STEPS)
  const [playing, setPlaying] = useState(false)
  const [ready, setReady] = useState(false)
  const frame = useRef(0)

  const format = (n: number, digits: number) =>
    new Intl.NumberFormat(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n)
  // Where the decimal mark is a comma, the bounds are separated by a semicolon.
  const between = format(0.5, 1).includes(',') ? '; ' : ', '

  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current)
    frame.current = 0
    setPlaying(false)
  }, [])

  /** Play from `from` items to all of them, on the model's clock. */
  const play = useCallback((from: number) => {
    cancelAnimationFrame(frame.current)
    const start = from >= STEPS ? 0 : from
    const origin = performance.now() / 1000 - (start > 0 ? ARRIVES_AT[start - 1] : -LEAD_IN)
    setK(start)
    setPlaying(true)
    const tick = () => {
      const seconds = performance.now() / 1000 - origin
      let next = start
      while (next < STEPS && ARRIVES_AT[next] <= seconds) next++
      setK(next)
      if (next < STEPS) frame.current = requestAnimationFrame(tick)
      else {
        frame.current = 0
        setPlaying(false)
      }
    }
    frame.current = requestAnimationFrame(tick)
  }, [])

  // The panel rests at the finished state; mark it ready, and stop a running play on unmount.
  useEffect(() => {
    setReady(true)
    return () => cancelAnimationFrame(frame.current)
  }, [])

  // The slider's filled part, through the CSSOM: a strict Content-Security-Policy drops inline styles.
  useEffect(() => {
    slider.current?.style.setProperty('--fill', `${(k / STEPS) * 100}%`)
  }, [k])

  const take = () => {
    if (playing) stop()
  }

  return (
    <div className="grid items-center gap-x-16 gap-y-14 xl:grid-cols-[minmax(0,11fr)_minmax(0,10fr)] 2xl:gap-x-24">
      <div>{lead}</div>
      <figure data-scene="hero" data-scene-state={ready ? 'ready' : undefined}>
        <div className={cx('rounded-xl border border-line bg-ink-900', PANEL_SHADOW)}>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line px-5 py-3 sm:px-6">
            <p className="text-[14px]">
              <span className="font-medium">{t.title}</span>
              <span className="text-ink-500">
                {' · '}
                {t.items(STEPS)}
              </span>
            </p>
            <ul aria-hidden="true" className="flex items-center gap-5 text-[12px] text-ink-500">
              <li className="flex items-center gap-2">
                <span className="h-3.5 w-[3px] bg-ink-100" />
                {t.value}
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-5 bg-signal" />
                {t.interval}
              </li>
            </ul>
          </div>

          <div className="px-5 pt-4 sm:px-6">
            <div className="relative">
              {/* --label-h: the room each row's text takes at the top of its band; two lines on a phone. */}
              <Picture k={k} className="block h-[400px] w-full [--label-h:64px] sm:h-[384px] sm:[--label-h:48px] 2xl:h-[432px]" />
              {/* bottom-6 leaves the canvas's AXIS_H for the scale's labels. */}
              <ol aria-label={t.rows} className="absolute inset-x-0 top-0 bottom-6 grid grid-rows-3">
                {ROWS.map((row) => {
                  const now = estimateAt(row.id, k)
                  return (
                    <li key={row.id} className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="font-mono text-[14px] leading-5 text-ink-100">{row.id}</p>
                        <p className="text-[12px] leading-5 text-pretty text-ink-500">{t.notes[row.id] ?? row.note}</p>
                      </div>
                      <p data-scene-part className="shrink-0 text-right">
                        <span className="sr-only">{t.value} </span>
                        <span className="type-display tabular block text-[1.375rem] leading-6 sm:text-[1.5rem]">
                          {k > 0 ? format(now.value, 3) : '–'}
                        </span>
                        <span className="tabular block text-[12px] leading-5 text-ink-500">
                          <span className="sr-only">{t.interval} </span>[{format(now.low, 2)}
                          {between}
                          {format(now.high, 2)}]
                        </span>
                      </p>
                    </li>
                  )
                })}
              </ol>
            </div>

            <div className="flex items-center gap-4 py-4">
              <button
                type="button"
                onClick={() => {
                  if (playing) stop()
                  else play(k)
                }}
                aria-label={playing ? t.pause : t.play}
                className="press grid size-11 shrink-0 cursor-pointer place-items-center rounded-md border border-line-strong text-ink-100 transition-colors hover:bg-ink-800"
              >
                {playing ? (
                  <Pause aria-hidden="true" className="size-4" strokeWidth={1.75} />
                ) : (
                  <Play aria-hidden="true" className="size-4" strokeWidth={1.75} />
                )}
              </button>
              <input
                ref={slider}
                type="range"
                min={0}
                max={STEPS}
                step={1}
                value={k}
                aria-label={t.control}
                aria-valuetext={t.countedLong(k, STEPS)}
                onPointerDown={take}
                onKeyDown={take}
                onChange={(e) => {
                  take()
                  setK(Number(e.target.value))
                }}
                className="scrub min-w-0 flex-1"
              />
              <output data-scene-part aria-hidden="true" className="tabular w-[4.5rem] shrink-0 text-right font-mono text-[13px] text-ink-400">
                {t.counted(k, STEPS)}
              </output>
            </div>
          </div>

          <p className="border-t border-line px-5 py-3 text-[12px] leading-5 text-pretty text-ink-500 sm:px-6">{t.hint}</p>
        </div>
        <figcaption className="mt-4 text-[13px] leading-5 text-pretty text-ink-500">{t.caption}</figcaption>
      </figure>
    </div>
  )
}

/** Marks sit on a grid. */
const GRID = 3
const DOT = 2
/** The row text's room at the top of each band when the page sets no `--label-h`. */
const LABEL_H = 48
const FOOT_H = 14
/** The scale's labels at the foot; the rows over the canvas leave the same 24px (bottom-6). */
const AXIS_H = 24

/**
 * The canvas under the rows: per row, its marks after k items stacked as a histogram on the 0 to 1
 * scale, the interval under the pile and the figure as a tick. With no item the marks lie flat
 * across the whole scale: nothing is known. A row's column is as narrow as with every item in, so a
 * pile stands up with few items too, and grows wider only where it would not fit under the text.
 */
function Picture({ k, className }: { k: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  // The drawing loop reads the latest value without starting over.
  const wanted = useRef(k)
  wanted.current = k
  const [still, setStill] = useState(false)
  useEffect(() => setStill(window.matchMedia(REDUCED_MOTION).matches), [])
  // A still field draws once, so it starts again for every value; a moving one follows the ref.
  const redraw = still ? k : -1

  useEffect(() => {
    const el = canvas.current
    if (!el) return
    let colours = { mark: '', ink: '', muted: '', line: '', signal: '' }
    let sans = 'sans-serif'
    const readColours = () => {
      colours = {
        mark: token(el, '--color-ink-400'),
        ink: token(el, '--color-ink-100'),
        muted: token(el, '--color-ink-500'),
        line: token(el, '--color-line-strong'),
        signal: token(el, '--color-signal'),
      }
      sans = token(el, '--font-site') || sans
    }
    readColours()

    let count = 0
    let band = 0
    let narrow = 1
    let labelH = LABEL_H
    let step = -1
    let placed = false
    let bins = 1
    const x = ROWS.map(() => new Float32Array(MARKS))
    const y = ROWS.map(() => new Float32Array(MARKS))
    const tx = ROWS.map(() => new Float32Array(MARKS))
    const ty = ROWS.map(() => new Float32Array(MARKS))
    const mark = ROWS.map(() => ({ low: 0, high: 1, value: 0.5, shown: 0 }))
    const aim = ROWS.map(() => ({ low: 0, high: 1, value: 0.5, shown: 0 }))

    const base = (row: number) => (row + 1) * band - FOOT_H
    /** Where a value stands on the scale with the current bins: in the middle of its bin. */
    const place = (value: number, width: number) => ((value * (bins - 1) + 0.5) / bins) * width

    const measure = (width: number, height: number) => {
      labelH = Number.parseFloat(token(el, '--label-h')) || LABEL_H
      band = (height - AXIS_H) / ROWS.length
      const rows = Math.floor((band - labelH - FOOT_H) / GRID)
      narrow = Math.max(1, Math.floor(width / (STEPS + 1) / GRID) - 1)
      // As many marks as the tallest finished pile has room for.
      count = Math.max(60, Math.min(MARKS, Math.floor((rows * narrow) / 0.3)))
      step = -1
      placed = false
    }

    const aimAt = (n: number, width: number) => {
      bins = n + 1
      const binW = width / bins
      const widest = Math.max(1, Math.floor(binW / GRID) - (bins > 1 ? 1 : 0))
      const room = Math.max(1, Math.floor((band - labelH - FOOT_H) / GRID))
      const values = ROWS.map((row) => (n > 0 ? marksAt(row.id, n) : null))
      const binOf = (r: number, i: number) => {
        const v = values[r]
        return v ? Math.round(v[i] * n) : 0
      }
      let most = 0
      ROWS.forEach((_, r) => {
        const filled = new Uint16Array(bins)
        for (let i = 0; i < count; i++) most = Math.max(most, ++filled[binOf(r, i)])
      })
      const cells = n === 0 ? widest : Math.min(widest, Math.max(narrow, Math.ceil(most / room)))
      const inset = (binW - cells * GRID) / 2
      ROWS.forEach((row, r) => {
        const filled = new Uint16Array(bins)
        for (let i = 0; i < count; i++) {
          const bin = binOf(r, i)
          const slot = filled[bin]++
          tx[r][i] = bin * binW + inset + (slot % cells) * GRID
          ty[r][i] = base(r) - 2 - (Math.floor(slot / cells) + 1) * GRID
        }
        aim[r] = { ...estimateAt(row.id, n), shown: n > 0 ? 1 : 0 }
      })
    }

    const draw = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
      const n = Math.max(0, Math.min(STEPS, wanted.current))
      if (n !== step) {
        step = n
        aimAt(n, width)
      }
      const ease = still || !placed ? 1 : 0.2
      placed = true
      ROWS.forEach((_, r) => {
        const line = base(r)
        ctx.fillStyle = colours.line
        ctx.fillRect(0, Math.round(line), width, 1)
        ctx.fillStyle = colours.mark
        for (let i = 0; i < count; i++) {
          x[r][i] += (tx[r][i] - x[r][i]) * ease
          y[r][i] += (ty[r][i] - y[r][i]) * ease
          ctx.fillRect(Math.round(x[r][i]), Math.round(y[r][i]), DOT, DOT)
        }
        const m = mark[r]
        const to = aim[r]
        m.low += (to.low - m.low) * ease
        m.high += (to.high - m.high) * ease
        m.value += (to.value - m.value) * ease
        m.shown += (to.shown - m.shown) * ease
        ctx.globalAlpha = 0.3 + 0.7 * m.shown
        ctx.fillStyle = colours.signal
        ctx.fillRect(place(m.low, width) - 4, line + 3, place(m.high, width) - place(m.low, width) + 8, 5)
        ctx.globalAlpha = m.shown
        ctx.fillStyle = colours.ink
        ctx.fillRect(place(m.value, width) - 1.5, line - 6, 3, 18)
        ctx.globalAlpha = 1
      })
      ctx.font = `12px ${sans}`
      ctx.fillStyle = colours.muted
      ctx.textBaseline = 'alphabetic'
      ctx.textAlign = 'center'
      const labels: [string, number][] = [
        ['0', (0.5 / (STEPS + 1)) * width],
        [(0.5).toLocaleString(document.documentElement.lang || undefined), width / 2],
        ['1', ((STEPS + 0.5) / (STEPS + 1)) * width],
      ]
      for (const [text, at] of labels) ctx.fillText(text, at, height - 6)
    }

    return startField(el, { draw, measure, theme: readColours, still })
  }, [still, redraw])

  return <canvas ref={canvas} aria-hidden="true" className={className} />
}
