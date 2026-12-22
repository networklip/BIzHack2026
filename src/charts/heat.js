/**
 * The heat scale shared by the 2D heatmap grid and the 3D terrain: one blue hue from the
 * panel surface up to near-white, so a brighter cell always means more kWh and never reads as an alarm.
 */
import { TOKENS } from '../theme/tokens'

const hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16))
const STOPS = [[0, hex(TOKENS.surfaceRaised)], [0.35, hex('#0f5f86')], [0.7, hex('#22a9d8')], [1, hex('#c6f1ff')]]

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
