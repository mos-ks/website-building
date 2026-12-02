/**
 * A particle field: a canvas of small square dots on a grid, drawn every frame while it is on
 * screen. The large visual of a hero; what the dots are and where they go belongs to each site
 * (ScrubHero.tsx in this kit).
 *
 * The field sizes the canvas to its box (at up to twice the pixel density), draws at most 40
 * frames a second, and stops drawing while the canvas is off screen or the tab is hidden. A
 * `still` field draws one frame per size and theme, and never moves.
 */
export interface FieldOptions {
  /** Draw one frame. `seconds` runs while the field is drawing; `width` and `height` are CSS pixels. */
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number, seconds: number) => void
  /** The box changed size, or the fonts arrived: measure what the dots aim at. */
  measure?: (width: number, height: number) => void
  /** The theme changed: read the colours again. */
  theme?: () => void
  still?: boolean
}

const FRAME_MS = 1000 / 40

export function startField(canvas: HTMLCanvasElement, options: FieldOptions): () => void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  let width = 0
  let height = 0
  let onScreen = false
  let frame = 0
  let last = 0
  let seconds = 0
  let stopped = false

  const paint = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    const density = canvas.width / Math.max(1, width)
    ctx.setTransform(density, 0, 0, density, 0, 0)
    options.draw(ctx, width, height, seconds)
  }

  const tick = (now: number) => {
    frame = 0
    if (stopped || !onScreen || document.hidden) return
    const since = now - last
    if (since >= FRAME_MS) {
      // A long gap (a hidden tab, a paused scene) is not time the dots lived through.
      seconds += Math.min(since, 100) / 1000
      last = now
      paint()
    }
    frame = requestAnimationFrame(tick)
  }

  const run = () => {
    if (options.still) {
      paint()
    } else if (!frame && onScreen && !document.hidden && !stopped) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
  }

  const size = () => {
    const box = canvas.getBoundingClientRect()
    width = Math.round(box.width)
    height = Math.round(box.height)
    const density = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.max(1, Math.round(width * density))
    canvas.height = Math.max(1, Math.round(height * density))
    options.measure?.(width, height)
    paint()
  }

  const resized = new ResizeObserver(size)
  resized.observe(canvas)
  const seen = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting
    run()
  })
  seen.observe(canvas)
  const themed = new MutationObserver(() => {
    options.theme?.()
    paint()
  })
  themed.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  document.addEventListener('visibilitychange', run)
  // Text reflows when the web font arrives, and what the dots aim at moves with it.
  void document.fonts?.ready.then(() => {
    if (!stopped) size()
  })
  size()

  return () => {
    stopped = true
    cancelAnimationFrame(frame)
    resized.disconnect()
    seen.disconnect()
    themed.disconnect()
    document.removeEventListener('visibilitychange', run)
  }
}

/** A repeatable random stream, so the field is the same picture on every visit. */
export function randomStream(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A standard normal draw from a random stream, kept within `limit` deviations. */
export function normal(random: () => number, limit = 2.2): number {
  for (;;) {
    const z = Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())
    if (Math.abs(z) <= limit) return z
  }
}

/** A colour token of the page as it is right now, for a canvas. */
export function token(el: Element, name: string): string {
  return getComputedStyle(el).getPropertyValue(name).trim()
}
