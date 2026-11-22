/**
 * Compatibility layer over src/sim. Older pages import from here; every value now comes
 * from the one simulated world (src/sim/selectors.js), so a household shows the same kWh/day
 * and bill on every page. Pages rebuilt in the overhaul import from src/sim directly.
 */
import { HOUSEHOLDS as HH } from '../data/households'
import { TARIFF_RATES, EMISSION_FACTOR, INDIA_PEAK_HOURS } from '../constants'
import { SHAPES, WEEK, typicalHourly } from '../sim/fleet'
import { istHour, msToT } from '../sim/clock'
import {
  dailyKwh as simDailyKwh, typicalProfile, typicalStress, bill, eligibleTariffs as simEligible,
  cheapestTariff as simCheapest, profileShare as simProfileShare, peakShare, isPeakHour as simIsPeakHour, TOD_SURCHARGE,
} from '../sim/selectors'
import { efficiencyBand, stressBand, typeColor as simTypeColor } from '../sim/status'
import { forecastToday, hourlyAnomaliesToday } from '../ai/models'

/** Legacy seeded pseudo-random, still used by pages awaiting their rebuild. */
export function sr(s, i) {
  return Math.abs(Math.sin(s * 9301 + i * 49297 + 233995)) * 0.5 + 0.5
}

/** Typical kWh for household idx in hour h (the household's average day). */
export function getHourly(idx, h) {
  return typicalHourly(idx, ((h % 24) + 24) % 24)
}

/** Average typical kWh in (hour, dayOfWeek) across households of a type, for the heatmap. */
export function getWeeklyKwh(hhType, hour, dayOfWeek, hasSolar) {
  let members = HH.map((h, i) => ({ h, i })).filter(({ h }) => h.type === hhType)
  const solarMatch = members.filter(({ h }) => h.solar === Boolean(hasSolar))
  if (solarMatch.length) members = solarMatch
  return members.reduce((s, { i }) => s + typicalHourly(i, hour) * WEEK[i][dayOfWeek], 0) / members.length
}

export function getIstHour(now = Date.now()) {
  return istHour(now)
}

export function polarToCartesian(cx, cy, radius, angleDeg) {
  const angle = (angleDeg - 90) * Math.PI / 180
  return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) }
}

export function describeArc(cx, cy, radius, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, radius, endAngle)
  const end = polarToCartesian(cx, cy, radius, startAngle)
  const largeArcFlag = endAngle - startAngle <= 180 ? 0 : 1
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`
}

// One colour scale each, from src/sim/status.js.
export const effColor = (score) => efficiencyBand(score).color
export const typeColor = (type) => simTypeColor(type)
export const stressColor = (pct) => stressBand(pct).color
export const stressLabel = (pct) => { const b = stressBand(pct); return `${b.label.toUpperCase()} — ${b.advice}` }
export const isPeakHour = simIsPeakHour

/** Fleet typical kWh per hour of day, and typical stress per hour. */
export const FLEET_HOURLY = typicalProfile(null).map((v) => Math.round(v * 10) / 10)
export const FLEET_STRESS = typicalStress().map((v) => Math.round(v))
export const FLEET_PEAK_HOUR = FLEET_HOURLY.indexOf(Math.max(...FLEET_HOURLY))

/**
 * Today's fleet forecast as of page load, in the legacy shape. `observed` stops at now and
 * anomalies come from completed hours only.
 */
export const FLEET_FORECAST = (() => {
  const T = msToT(Date.now())
  const f = forecastToday(T, [])
  const scored = hourlyAnomaliesToday(null, T, [])
  const anomalies = Array.from({ length: 24 }, (_, h) => Boolean(scored.find((r) => r.hour === h)?.anomaly))
  const observed = f.actual.map((v, h) => (h < f.nowHour ? Math.round(v * 10) / 10 : null))
  return {
    forecast: f.dayAhead.map((v) => Math.round(v * 10) / 10),
    upper: f.upper,
    lower: f.lower,
    observed,
    residuals: observed.map((v, h) => (v == null ? 0 : v - f.dayAhead[h])),
    sigma: f.sigma,
    anomalies,
    anomalyCount: anomalies.filter(Boolean).length,
    mape: Math.round(f.mape * 10) / 10,
  }
})()

export const dailyKwh = (idx) => simDailyKwh(idx)
export const monthlyBill = (idx, tariff = HH[idx].tariff) => bill(idx, { tariff })
export const eligibleTariffs = simEligible
export const cheapestTariff = simCheapest
export const profileShare = simProfileShare

/**
 * What-if bill simulator. Baseline is the same bill() every page shows (ToD included);
 * scenarios model a tariff switch, shifting peak use off-peak, rooftop solar and a retrofit.
 */
export function simulateBill(idx, { tariff, shiftPct = 0, addSolar = false, efficiencyUpgrade = false }) {
  const hh = HH[idx]
  const monthlyKwh = simDailyKwh(idx) * 30
  const rate = TARIFF_RATES[tariff] ?? TARIFF_RATES[hh.tariff] ?? TARIFF_RATES.Standard
  const share = peakShare(idx)
  const daytimeShare = SHAPES[idx].slice(9, 17).reduce((a, b) => a + b, 0)
  const baselineBill = bill(idx)

  let kwh = monthlyKwh
  if (efficiencyUpgrade) kwh *= hh.type === 'Residential' ? 0.9 : 0.93
  const solarOffsetKwh = addSolar && !hh.solar ? kwh * daytimeShare * 0.6 : 0
  kwh -= solarOffsetKwh
  const peakKwh = kwh * share * (1 - shiftPct / 100)
  const scenarioBill = Math.round(kwh * rate + peakKwh * rate * TOD_SURCHARGE)

  return {
    baselineBill,
    scenarioBill,
    savings: baselineBill - scenarioBill,
    monthlyKwh: Math.round(kwh),
    co2SavedKg: Math.round((monthlyKwh - kwh) * EMISSION_FACTOR),
    peakShare: share,
    peakKwhShiftedPerDay: Math.round((monthlyKwh * share * shiftPct / 100 / 30) * 10) / 10,
  }
}

export { INDIA_PEAK_HOURS }

export { DEFERRABLE_LOADS, effectiveRate, planApplianceRun, formatHourWindow } from '../sim/scheduler'
