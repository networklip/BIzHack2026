/**
 * The only status scales in the app. Every badge, gauge, bar and building colour for
 * efficiency or grid stress comes from these two functions (PRODUCT.md thresholds).
 *
 * `tone` names a CSS colour token (`--gp-<tone>`), `color` is the same value for canvases
 * and charts that can't read CSS variables.
 */
import { TOKENS } from '../theme/tokens'

const TONES = {
  good: TOKENS.good,
  warn: TOKENS.warn,
  high: TOKENS.high,
  critical: TOKENS.critical,
}

/** Efficiency score 0–100: good ≥71, fair 40–70, poor <40. */
export function efficiencyBand(score) {
  const s = Number(score) || 0
  if (s >= 71) return { key: 'good', tone: 'good', color: TONES.good, label: 'Efficient', icon: 'leaf' }
  if (s >= 40) return { key: 'fair', tone: 'warn', color: TONES.warn, label: 'Fair', icon: 'gauge' }
  return { key: 'poor', tone: 'critical', color: TONES.critical, label: 'Inefficient', icon: 'alert' }
}

/** Grid stress % of feeder capacity: nominal <50, elevated 50–74, high 75–89, critical ≥90. */
export function stressBand(pct) {
  const p = Number(pct) || 0
  if (p >= 90) return { key: 'critical', tone: 'critical', color: TONES.critical, label: 'Critical', advice: 'Reduce load now', icon: 'alert' }
  if (p >= 75) return { key: 'high', tone: 'high', color: TONES.high, label: 'High', advice: 'Monitor closely', icon: 'trend' }
  if (p >= 50) return { key: 'elevated', tone: 'warn', color: TONES.warn, label: 'Elevated', advice: 'Normal operations', icon: 'activity' }
  return { key: 'nominal', tone: 'good', color: TONES.good, label: 'Nominal', advice: 'Grid stable', icon: 'check' }
}

export const STRESS_STOPS = [[0, 50, 'good'], [50, 75, 'warn'], [75, 90, 'high'], [90, 100, 'critical']]

/** Meter-type accent: one colour per type, used for legends and the 3D city. */
export function typeTone(type) {
  return type === 'Industrial' ? 'warn' : type === 'Commercial' ? 'teal' : 'cyan'
}
export function typeColor(type) {
  return TOKENS[typeTone(type)]
}

export const SEVERITY_TONE = { critical: 'critical', warning: 'warn', info: 'cyan' }
