import { HOUSEHOLDS as HH } from '../data/households'
import { TARIFF_RATES, EMISSION_FACTOR, INDIA_PEAK_HOURS } from '../constants'

export function sr(s, i) {
  return Math.abs(Math.sin(s * 9301 + i * 49297 + 233995)) * 0.5 + 0.5
}

function modelHourly(idx, h) {
  const hh = HH[idx]
  let b
  if (hh.type === 'Industrial') b = 9 + Math.sin(h * 0.5) * 2 + (h === 6 || h === 14 || h === 22 ? 3 : 0)
  else if (hh.type === 'Commercial') b = h < 8 || h > 20 ? 0.5 : h < 10 ? (h - 8) * 2.5 : h <= 16 ? 5 + sr(idx, h) * 3 : Math.max(0.5, (20 - h) * 0.9)
  else b = 1 <= h && h <= 5 ? 0.3 + sr(idx, h) * 0.5 : 7 <= h && h <= 9 ? 2.5 + sr(idx, h) * 1.5 : 12 <= h && h <= 14 ? 1.5 + sr(idx, h) : 18 <= h && h <= 22 ? 3 + sr(idx, h) * 2.5 : 1 + sr(idx, h)
  if (hh.solar && 9 <= h && h <= 17) b *= 0.8
  return Math.max(0.1, parseFloat((b * (0.9 + sr(idx * 100 + h, 0) * 0.2)).toFixed(2)))
}

// The model is deterministic, so evaluate it once per (household, hour). Pages, the
// simulator and the leaderboard call getHourly on every live tick.
const HOURLY_TABLE = HH.map((_hh, idx) => Float64Array.from({ length: 24 }, (_, h) => modelHourly(idx, h)))

export function getHourly(idx, h) {
  const row = HOURLY_TABLE[idx]
  return row && Number.isInteger(h) && h >= 0 && h < 24 ? row[h] : modelHourly(idx, h)
}

/** Per-type weekly profile (day 0 = Mon) used by the heatmap terrain and its summary stats. */
export function getWeeklyKwh(hhType, hour, dayOfWeek, hasSolar) {
  let base
  if (hhType === 'Industrial') {
    base = 9 + Math.sin(hour * 0.5) * 2
    if (hour === 6 || hour === 14 || hour === 22) base += 3
  } else if (hhType === 'Commercial') {
    base = hour < 8 || hour > 20 ? 0.5
      : hour < 10 ? (hour - 8) * 2.5
      : hour <= 16 ? 5 + sr(2, hour) * 3
      : Math.max(0.5, (20 - hour) * 0.9)
    if (dayOfWeek >= 5) base *= 0.6
  } else {
    base = 1 <= hour && hour <= 5 ? 0.3 + sr(1, hour) * 0.5
      : 7 <= hour && hour <= 9 ? 2.5 + sr(1, hour) * 1.5
      : 12 <= hour && hour <= 14 ? 1.5 + sr(1, hour)
      : 18 <= hour && hour <= 22 ? 3.0 + sr(1, hour) * 2.5
      : 1.0 + sr(1, hour)
    if (hasSolar && 9 <= hour && hour <= 17) base *= 0.8
  }
  return Math.max(0.1, base * (0.9 + sr(hour, dayOfWeek) * 0.2))
}

const IST_OFFSET_MS = 5.5 * 3600 * 1000

/** Current hour in IST. India has no DST, so a fixed UTC+5:30 offset avoids an Intl call per render. */
export function getIstHour(now = Date.now()) {
  return new Date(now + IST_OFFSET_MS).getUTCHours()
}

export function polarToCartesian(cx, cy, radius, angleDeg) {
  const angle = (angleDeg - 90) * Math.PI / 180
  return {
    x: cx + radius * Math.cos(angle),
    y: cy + radius * Math.sin(angle),
  }
}

export function describeArc(cx, cy, radius, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, radius, endAngle)
  const end = polarToCartesian(cx, cy, radius, startAngle)
  const largeArcFlag = endAngle - startAngle <= 180 ? 0 : 1
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`
}

// ─── Status colors ────────────────────────────────────────────────────────────

/** Efficiency band color: green ≥71, amber 40–70, red <40 (PRODUCT.md thresholds). */
export function effColor(score) {
  return score >= 71 ? '#00ff88' : score >= 40 ? '#ffaa00' : '#ff4444'
}

export function typeColor(type) {
  return type === 'Industrial' ? '#ffaa00' : type === 'Commercial' ? '#00ffcc' : '#00d4ff'
}

export function stressColor(pct) {
  return pct >= 90 ? '#ff4444' : pct >= 75 ? '#ff8800' : pct >= 50 ? '#ffaa00' : '#00ff88'
}

export function stressLabel(pct) {
  return pct >= 90 ? 'CRITICAL — Reduce load immediately'
    : pct >= 75 ? 'HIGH STRESS — Monitor closely'
    : pct >= 50 ? 'ELEVATED — Normal operations'
    : 'NOMINAL — Grid stable'
}

export function isPeakHour(h) {
  return h >= INDIA_PEAK_HOURS.start && h < INDIA_PEAK_HOURS.end
}

// ─── Fleet model (deterministic, computed once) ──────────────────────────────

/** Fleet-wide modelled kWh for each hour of the day. */
export const FLEET_HOURLY = Array.from({ length: 24 }, (_, h) =>
  Math.round(HH.reduce((sum, _hh, i) => sum + getHourly(i, h), 0) * 10) / 10
)

// Feeder capacity sized so the modelled daily peak lands at ~88% utilisation.
const FLEET_CAPACITY_KWH = Math.max(...FLEET_HOURLY) / 0.88

/** Modelled grid stress (% of feeder capacity) for each hour. */
export const FLEET_STRESS = FLEET_HOURLY.map((kwh) => Math.round((kwh / FLEET_CAPACITY_KWH) * 100))

/**
 * Day-ahead forecast with a ±band, plus a residual-based anomaly detector:
 * observed readings carry noise and two injected faults; an hour is flagged when
 * its residual against the forecast exceeds 2σ of all residuals.
 */
export const FLEET_FORECAST = (() => {
  const forecast = FLEET_HOURLY.map((v, h) => Math.round((v + (sr(99, h) - 0.5) * 4) * 10) / 10)
  const observed = FLEET_HOURLY.map((v, h) => {
    const noise = (sr(42, h) - 0.5) * 3
    const fault = h === 3 ? 9 : h === 15 ? -8 : 0
    return Math.round((v + noise + fault) * 10) / 10
  })
  const residuals = observed.map((v, h) => v - forecast[h])
  const mean = residuals.reduce((a, b) => a + b, 0) / residuals.length
  const sigma = Math.sqrt(residuals.reduce((a, r) => a + (r - mean) ** 2, 0) / residuals.length) || 1
  const anomalies = residuals.map((r) => Math.abs(r - mean) > 2 * sigma)
  const mape = FLEET_HOURLY.reduce((a, v, h) => a + Math.abs(v - forecast[h]) / Math.max(v, 0.1), 0) / 24 * 100
  return {
    forecast,
    upper: forecast.map((f) => Math.round((f + 2 * sigma) * 10) / 10),
    lower: forecast.map((f) => Math.max(0, Math.round((f - 2 * sigma) * 10) / 10)),
    observed,
    residuals,
    sigma,
    anomalies,
    anomalyCount: anomalies.filter(Boolean).length,
    mape: Math.round(mape * 10) / 10,
  }
})()

export const FLEET_PEAK_HOUR = FLEET_HOURLY.indexOf(Math.max(...FLEET_HOURLY))

export function dailyKwh(idx) {
  return HH[idx].avgKwh * 24
}

export function monthlyBill(idx, tariff = HH[idx].tariff) {
  const rate = TARIFF_RATES[tariff] ?? TARIFF_RATES.Standard
  return Math.round(dailyKwh(idx) * 30 * rate)
}

/** Tariff plans a household of this type can be billed under. */
export function eligibleTariffs(hh) {
  if (hh.type === 'Industrial') return ['Industrial', 'Green']
  if (hh.type === 'Commercial') return ['Commercial', 'Green']
  return hh.tariff === 'Agricultural' ? ['Agricultural', 'Standard', 'Green'] : ['Standard', 'Green']
}

export function cheapestTariff(hh) {
  return eligibleTariffs(hh).reduce((best, t) => (TARIFF_RATES[t] < TARIFF_RATES[best] ? t : best))
}

/** Share of a household's modelled day that falls in a given hour window [start, end). */
export function profileShare(idx, start, end) {
  let inWindow = 0
  let total = 0
  for (let h = 0; h < 24; h++) {
    const v = getHourly(idx, h)
    total += v
    if (h >= start && h < end) inWindow += v
  }
  return total > 0 ? inWindow / total : 0
}

/**
 * What-if bill simulator. Models India's time-of-day tariff rules (peak-hour use
 * billed at +20%), rooftop solar offsetting daytime draw, and an efficiency retrofit.
 */
export function simulateBill(idx, { tariff, shiftPct = 0, addSolar = false, efficiencyUpgrade = false }) {
  const hh = HH[idx]
  const monthlyKwh = dailyKwh(idx) * 30
  const baseRate = TARIFF_RATES[hh.tariff] ?? TARIFF_RATES.Standard
  const rate = TARIFF_RATES[tariff] ?? baseRate
  const peakShare = profileShare(idx, INDIA_PEAK_HOURS.start, INDIA_PEAK_HOURS.end)
  const daytimeShare = profileShare(idx, 9, 17)

  const baselineBill = Math.round(monthlyKwh * baseRate * (1 + peakShare * 0.2))

  let kwh = monthlyKwh
  if (efficiencyUpgrade) kwh *= hh.type === 'Residential' ? 0.9 : 0.93
  const solarOffsetKwh = addSolar && !hh.solar ? kwh * daytimeShare * 0.6 : 0
  kwh -= solarOffsetKwh
  const peakKwh = kwh * peakShare * (1 - shiftPct / 100)
  const scenarioBill = Math.round(kwh * rate + peakKwh * rate * 0.2)

  return {
    baselineBill,
    scenarioBill,
    savings: baselineBill - scenarioBill,
    monthlyKwh: Math.round(kwh),
    co2SavedKg: Math.round((monthlyKwh - kwh) * EMISSION_FACTOR),
    peakShare,
    peakKwhShiftedPerDay: Math.round((monthlyKwh * peakShare * shiftPct / 100 / 30) * 10) / 10,
  }
}

// ─── Smart appliance scheduler ───────────────────────────────────────────────

/** Deferrable loads per meter type: [name, kW draw, run hours, runs/month, habitual start hour]. */
export const DEFERRABLE_LOADS = {
  Residential: [
    { key: 'washer', name: 'Washing machine', icon: '🧺', kw: 1.2, hours: 2, runsPerMonth: 16, habitualStart: 19 },
    { key: 'ev', name: 'EV charging', icon: '🔌', kw: 3.3, hours: 4, runsPerMonth: 20, habitualStart: 18 },
    { key: 'geyser', name: 'Water heater', icon: '🚿', kw: 2, hours: 1, runsPerMonth: 30, habitualStart: 7 },
  ],
  Commercial: [
    { key: 'precool', name: 'HVAC pre-cooling', icon: '❄', kw: 8, hours: 2, runsPerMonth: 26, habitualStart: 11 },
    { key: 'batch', name: 'Server batch jobs', icon: '🖥', kw: 5, hours: 3, runsPerMonth: 30, habitualStart: 18 },
  ],
  Industrial: [
    { key: 'furnace', name: 'Furnace batch run', icon: '🔥', kw: 40, hours: 3, runsPerMonth: 26, habitualStart: 17 },
    { key: 'compressor', name: 'Air compressor cycle', icon: '⚙', kw: 15, hours: 2, runsPerMonth: 26, habitualStart: 14 },
  ],
}

const TOD_PEAK_SURCHARGE = 0.2
const SOLAR_SELF_USE_SHARE = 0.6 // share of a daytime run covered by rooftop panels

/** Effective ₹/kWh for one hour: ToD peak surcharge, and solar covering part of daytime draw. */
export function effectiveRate(hh, h) {
  const rate = TARIFF_RATES[hh.tariff] ?? TARIFF_RATES.Standard
  const peak = isPeakHour(h) ? 1 + TOD_PEAK_SURCHARGE : 1
  const solar = hh.solar && h >= 9 && h < 17 ? 1 - SOLAR_SELF_USE_SHARE : 1
  return rate * peak * solar
}

function windowCost(hh, load, start) {
  let rupees = 0
  let stress = 0
  let peakKwh = 0
  for (let k = 0; k < load.hours; k++) {
    const h = (start + k) % 24
    rupees += load.kw * effectiveRate(hh, h)
    stress += FLEET_STRESS[h]
    if (isPeakHour(h)) peakKwh += load.kw
  }
  return { rupees, avgStress: stress / load.hours, peakKwh }
}

/**
 * Pick the start hour that minimises a blend of the household's bill and fleet grid stress.
 * `gridWeight` (0–1) trades ₹ savings against relieving the feeder — 0 is pure cost.
 */
export function planApplianceRun(idx, load, gridWeight = 0.5) {
  const hh = HH[idx]
  const options = Array.from({ length: 24 }, (_, start) => ({ start, ...windowCost(hh, load, start) }))
  const maxRupees = Math.max(...options.map(o => o.rupees)) || 1
  const maxStress = Math.max(...options.map(o => o.avgStress)) || 1
  const score = (o) => (1 - gridWeight) * (o.rupees / maxRupees) + gridWeight * (o.avgStress / maxStress)
  const best = options.reduce((a, o) => (score(o) < score(a) ? o : a))
  const habitual = options[load.habitualStart]
  const perRunSaving = habitual.rupees - best.rupees
  return {
    best,
    habitual,
    options,
    score,
    monthlySaving: Math.round(perRunSaving * load.runsPerMonth),
    stressRelief: Math.round(habitual.avgStress - best.avgStress),
    peakKwhAvoidedPerMonth: Math.round((habitual.peakKwh - best.peakKwh) * load.runsPerMonth),
  }
}

export function formatHourWindow(start, hours) {
  const pad = (h) => `${String(h % 24).padStart(2, '0')}:00`
  return `${pad(start)}–${pad(start + hours)}`
}
