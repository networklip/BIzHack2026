/**
 * GridPulse — Shared Utilities
 * Pure helper functions with no side effects.
 */
import { EMISSION_FACTOR, TARIFF_RATES, EFFICIENCY_THRESHOLDS, STRESS_THRESHOLDS, COLORS } from '../constants'

// ── Number Formatting ───────────────────────────────────────────────────────

/** Format kWh with 1 decimal, never NaN */
export function fmtKwh(v) {
  const n = parseFloat(v)
  return isNaN(n) ? '0.0' : n.toFixed(1)
}

/** Format currency in ₹ */
export function fmtRupees(v) {
  const n = parseFloat(v)
  if (isNaN(n)) return '₹0'
  return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
}

/** Format percentage with 1 decimal */
export function fmtPct(v) {
  const n = parseFloat(v)
  return isNaN(n) ? '0.0%' : `${n.toFixed(1)}%`
}

/** Clamp a value to [min, max] */
export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v))
}

// ── Color Helpers ───────────────────────────────────────────────────────────

/** Get color for efficiency score */
export function efficiencyColor(score) {
  if (score >= EFFICIENCY_THRESHOLDS.excellent) return COLORS.success
  if (score >= EFFICIENCY_THRESHOLDS.high) return COLORS.primary
  if (score >= EFFICIENCY_THRESHOLDS.low) return COLORS.warning
  return COLORS.critical
}

/** Get color for grid stress percentage */
export function stressColor(pct) {
  if (pct >= STRESS_THRESHOLDS.critical) return COLORS.critical
  if (pct >= STRESS_THRESHOLDS.high) return COLORS.warning
  if (pct >= STRESS_THRESHOLDS.elevated) return '#ff8800'
  return COLORS.success
}

/** Get severity color */
export function severityColor(severity) {
  switch (severity) {
    case 'critical': return COLORS.critical
    case 'warning':  return COLORS.warning
    case 'info':     return COLORS.primary
    default:         return COLORS.success
  }
}

/** Interpolate blue → amber → red based on normalized t in [0,1] */
export function kwhGradientColor(kwh, maxKwh = 15) {
  const t = clamp(kwh / maxKwh, 0, 1)
  if (t < 0.4) return `hsl(${200 - t * 50}, 90%, 55%)`
  if (t < 0.7) return `hsl(${150 - t * 150}, 90%, 55%)`
  return `hsl(${30 - t * 30}, 95%, 50%)`
}

// ── CO2 Calculations ────────────────────────────────────────────────────────

/** Calculate CO2 kg from kWh (India grid factor) */
export function calcCo2(kwh) {
  return parseFloat((kwh * EMISSION_FACTOR).toFixed(2))
}

/** Estimated monthly bill */
export function calcMonthlyBill(kwhPerHour, tariffPlan) {
  const monthlyUnits = kwhPerHour * 24 * 30
  const rate = TARIFF_RATES[tariffPlan] ?? TARIFF_RATES.Standard
  return Math.max(0, Math.round(monthlyUnits * rate))
}

// ── Seeded Pseudo-Random ─────────────────────────────────────────────────────

/** Deterministic pseudo-random in [0, 1] */
export function seededRand(seed, i) {
  return Math.abs(Math.sin(seed * 9301 + i * 49297 + 233995)) * 0.5 + 0.5
}

// ── Geo Math ────────────────────────────────────────────────────────────────

/** Convert lat/lon degrees to 3D sphere coordinates */
export function latLonTo3D(lat, lon, radius = 1) {
  const phi = (90 - lat) * (Math.PI / 180)
  const theta = (lon + 180) * (Math.PI / 180)
  return {
    x: -(radius * Math.sin(phi) * Math.cos(theta)),
    y: radius * Math.cos(phi),
    z: radius * Math.sin(phi) * Math.sin(theta),
  }
}

// ── Date/Time ───────────────────────────────────────────────────────────────

/** Format IST timestamp to HH:MM */
export function fmtTime(isoStr) {
  if (!isoStr) return '--:--'
  try {
    return new Date(isoStr).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  } catch {
    return '--:--'
  }
}

/** Get IST hour (0-23) */
export function istHour() {
  return (new Date().getUTCHours() + 5) % 24
}

// ── Truncation ──────────────────────────────────────────────────────────────

/** Truncate string with ellipsis */
export function truncate(str, maxLen = 20) {
  if (!str) return ''
  return str.length > maxLen ? str.slice(0, maxLen - 1) + '…' : str
}
