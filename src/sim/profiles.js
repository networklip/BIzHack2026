/**
 * Load shapes. Each household's daily shape comes from its behaviour (the `segment` the
 * simulation gives it), modulated by meter type and rooftop solar, with small per-household
 * shifts so no two meters are identical. Shapes are normalised to sum to 1, so a household's
 * typical day totals exactly `avgKwh × 24` kWh by construction.
 *
 * The clustering model never reads `segment`: it only sees the generated readings, and its
 * agreement with the generating behaviour is reported as a validation metric.
 */
import { gauss } from './random'

const bump = (h, centre, width, amp) => {
  // Circular distance so a 23:00 bump wraps into 01:00.
  const d = Math.min(Math.abs(h - centre), 24 - Math.abs(h - centre))
  return amp * Math.exp(-(d * d) / (2 * width * width))
}

/** Behaviour templates: a baseline plus Gaussian bumps [centre hour, width, amplitude]. */
export const BEHAVIOURS = {
  'Morning Spiker': { base: 0.55, bumps: [[7.5, 1.4, 3.2], [19.5, 1.6, 1.1]] },
  'Night Heavy User': { base: 0.5, bumps: [[21.5, 2.2, 3.0], [1, 1.5, 0.9]] },
  'Efficient Daytime': { base: 0.35, bumps: [[12.5, 2.8, 2.4]] },
  'Steady Industrial': { base: 1.2, bumps: [[6, 0.7, 0.3], [14, 0.7, 0.3], [22, 0.7, 0.3]] },
  'Weekend Anomaly': { base: 0.6, bumps: [[9, 1.6, 1.0], [18.5, 1.8, 1.7]] },
}

/** Weekday factors (Mon…Sun) per behaviour × type, before normalising to a mean of 1. */
function rawWeekFactors(hh) {
  if (hh.segment === 'Weekend Anomaly') return [0.9, 0.9, 0.92, 0.9, 0.95, 1.45, 1.5]
  if (hh.type === 'Commercial') return [1.08, 1.08, 1.08, 1.08, 1.05, 0.75, 0.6]
  if (hh.type === 'Industrial') return [1.02, 1.02, 1.02, 1.02, 1.02, 0.97, 0.9]
  return [0.97, 0.97, 0.97, 0.97, 1.0, 1.08, 1.12]
}

export function weekFactors(hh) {
  const raw = rawWeekFactors(hh)
  const mean = raw.reduce((a, b) => a + b, 0) / 7
  return raw.map((f) => f / mean)
}

/** Normalised 24-hour shape (sums to 1) for household `hh` at fleet index `idx`. */
export function dailyShape(hh, idx) {
  const tpl = BEHAVIOURS[hh.segment] || BEHAVIOURS['Efficient Daytime']
  const shift = gauss(idx, 101) * 0.6
  const ampJitter = 1 + gauss(idx, 102) * 0.12
  const raw = Array.from({ length: 24 }, (_, h) => {
    let v = tpl.base
    for (const [c, w, a] of tpl.bumps) v += bump(h, c + shift, w, a * ampJitter)
    // Shops and offices are mostly dark overnight unless they run a night shift.
    if (hh.type === 'Commercial' && hh.segment !== 'Night Heavy User' && (h < 7 || h > 21)) v *= 0.3
    // Rooftop solar offsets daytime grid draw.
    if (hh.solar && h >= 9 && h < 17) v *= 0.7
    return Math.max(0.02, v)
  })
  const total = raw.reduce((a, b) => a + b, 0)
  return raw.map((v) => v / total)
}
