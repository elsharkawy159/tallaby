/** Axis and number helpers for the analytics charts (pure, safe in client components). */

export type ChartUnit = 'egp' | 'count'

const trim = (value: number) => String(Math.round(value * 10) / 10)

/** Short axis text that keeps neighbours apart: 700, 1.4k, 12k, 1.5M. */
export function compactNumber (value: number): string {
  // 999,950 and up would round to "1000k".
  if (Math.abs(value) >= 999_950) return `${trim(value / 1e6)}M`
  if (Math.abs(value) >= 1e3) return `${trim(value / 1e3)}k`
  return trim(value)
}

/** Round axis steps from 0 to at least `max`; whole numbers only for counts. */
export function niceTicks (max: number, unit: ChartUnit, steps = 4): number[] {
  if (!(max > 0)) return [0, 1]
  const raw = max / steps
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  let step = [1, 2, 2.5, 5, 10].find((m) => m * magnitude >= raw * 0.999999)! * magnitude
  if (unit === 'count') step = Math.max(1, Math.ceil(step))
  const count = Math.ceil(max / step - 1e-9)
  return Array.from({ length: count + 1 }, (_, i) => Math.round(i * step * 100) / 100)
}

/** Up to `max` evenly spaced bucket indexes for the x-axis labels. */
export function tickIndexes (n: number, max: number): number[] {
  if (n <= 0) return []
  if (n <= max) return Array.from({ length: n }, (_, i) => i)
  return Array.from({ length: max }, (_, t) => Math.round((t / (max - 1)) * (n - 1)))
}
