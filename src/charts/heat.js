/**
 * The heat scale shared by the 2D heatmap grid and the 3D terrain: deep surface → cyan →
 * amber → critical red, interpolated from the token colours.
 */
import { TOKENS } from '../theme/tokens'

const hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16))
const STOPS = [[0, hex(TOKENS.surfaceRaised)], [0.35, hex(TOKENS.cyan)], [0.7, hex(TOKENS.warn)], [1, hex(TOKENS.critical)]]

export function heatRgb(t) {
  const x = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0))
  for (let k = 1; k < STOPS.length; k++) {
    const [p1, c1] = STOPS[k]
    const [p0, c0] = STOPS[k - 1]
    if (x <= p1) {
      const f = (x - p0) / (p1 - p0)
      return c0.map((c, j) => Math.round(c + (c1[j] - c) * f))
    }
  }
  return STOPS[STOPS.length - 1][1]
}

export const heatCss = (t) => `rgb(${heatRgb(t).join(',')})`

/** Text colour that stays readable on a heat cell. */
export const heatText = (t) => (t > 0.3 && t < 0.85 ? TOKENS.void : TOKENS.text)
