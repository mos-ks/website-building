import { randomStream } from './field'

/**
 * The model the hero reads (ScrubHero.tsx): for every value of the slider, the figures and marks
 * each row shows. The page computes nothing on its own; everything comes from here, and here
 * everything comes from the product's data.
 *
 * The shape in this file: a few options (rows) are tried on the same items, each item ends in a
 * pass or a fail per option, and the slider sets how many items are in. Each row shows its share
 * passed with a 95% interval, and a pile of marks, one per random redraw of the items so far, whose
 * width is that interval. Replace ROWS and OUTCOMES with an export from the product, and compute the
 * figures the way the product computes them, so both ends of the slider show what the product
 * would report.
 */

export interface Row {
  id: string
  /** What the option is, in a few words. */
  note: string
}

/** Placeholder rows: replace with the product's own. */
export const ROWS: Row[] = [
  { id: 'option-a', note: 'The current setup' },
  { id: 'option-b', note: 'A changed setup' },
  { id: 'option-c', note: 'The current setup, cheaper' },
]

/**
 * Per row, the outcome of each item in the order the items are scored: 1 passed, 0 failed.
 * Placeholder data: replace with the product's export (a build step that reads it is better than a copy).
 */
export const OUTCOMES: Record<string, number[]> = {
  'option-a': [1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1],
  'option-b': [1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1],
  'option-c': [1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1],
}

/** The slider's range: 0 to STEPS items in. */
export const STEPS = OUTCOMES[ROWS[0].id].length

/**
 * When item k (1 to STEPS) arrives during the one play-through, in seconds from the first. The
 * first items move the figures most, so they get the most time; the run then speeds up and takes
 * about four seconds.
 */
export const ARRIVES_AT: number[] = Array.from({ length: STEPS }, (_, i) => i).reduce<number[]>((at, i) => {
  at.push(i === 0 ? 0 : at[i - 1] + 0.07 + 0.21 * (1 - (i - 1) / (STEPS - 1)) ** 2)
  return at
}, [])

/** How many marks a row's pile can hold at most; the canvas draws as many as it has room for. */
export const MARKS = 900

let draws: Float32Array | null = null
const marks = new Map<string, Float32Array>()

/**
 * The marks of a row after k items (k from 1): each the share passed on a random redraw (with
 * replacement) of the k items. The same redraws serve every row, so rows move together. Seeded,
 * so the page looks the same on every load and in the prerender.
 */
export function marksAt(id: string, k: number): Float32Array {
  const key = `${id}:${k}`
  const known = marks.get(key)
  if (known) return known
  if (!draws) {
    const random = randomStream(20260101)
    draws = Float32Array.from({ length: MARKS * STEPS }, random)
  }
  const outcomes = OUTCOMES[id]
  const out = new Float32Array(MARKS)
  for (let i = 0; i < MARKS; i++) {
    let sum = 0
    for (let j = 0; j < k; j++) sum += outcomes[Math.floor(draws[i * STEPS + j] * k)]
    out[i] = sum / k
  }
  marks.set(key, out)
  return out
}

export interface Estimate {
  /** The figure itself, 0 to 1. */
  value: number
  low: number
  high: number
}

/** z for a 95% interval. */
const Z = 1.959963984540054

/** The Wilson score interval for `passed` of `n`: defined at 0 and at n, where a resampled interval collapses. */
export function wilson(passed: number, n: number): { low: number; high: number } {
  const p = passed / n
  const denominator = 1 + (Z * Z) / n
  const centre = (p + (Z * Z) / (2 * n)) / denominator
  const half = (Z * Math.sqrt((p * (1 - p)) / n + (Z * Z) / (4 * n * n))) / denominator
  return { low: Math.max(0, centre - half), high: Math.min(1, centre + half) }
}

const estimates = new Map<string, Estimate>()

/**
 * What a row shows after k items. With none, nothing is known: the whole range. Otherwise the
 * share so far with the middle 95% of its marks; when every item so far has the same outcome the
 * marks collapse to one point, and a point would claim certainty from a handful of items, so the
 * Wilson interval stands in. If the product reports intervals another way, do it that way here.
 */
export function estimateAt(id: string, k: number): Estimate {
  if (k <= 0) return { value: 0.5, low: 0, high: 1 }
  const n = Math.min(k, STEPS)
  const key = `${id}:${n}`
  const known = estimates.get(key)
  if (known) return known
  const passed = OUTCOMES[id].slice(0, n).reduce((a, b) => a + b, 0)
  const sorted = Float32Array.from(marksAt(id, n)).sort()
  const low = sorted[Math.floor(0.025 * (MARKS - 1))]
  const high = sorted[Math.ceil(0.975 * (MARKS - 1))]
  const made = low === high ? { value: passed / n, ...wilson(passed, n) } : { value: passed / n, low, high }
  estimates.set(key, made)
  return made
}
