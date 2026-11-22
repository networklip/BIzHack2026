/**
 * Smart appliance scheduler: picks the start hour for a deferrable load that minimises a blend
 * of the household's ToD bill and the fleet's typical grid stress.
 */
import { HOUSEHOLDS as HH } from '../data/households'
import { TARIFF_RATES } from '../constants'
import { isPeakHour, typicalStress, TOD_SURCHARGE } from './selectors'

const FLEET_STRESS = typicalStress().map((v) => Math.round(v))
// ─── Smart appliance scheduler ───────────────────────────────────────────────

/** Deferrable loads per meter type: [name, kW draw, run hours, runs/month, habitual start hour]. */
export const DEFERRABLE_LOADS = {
  Residential: [
    { key: 'washer', icon: 'washing', name: 'Washing machine', kw: 1.2, hours: 2, runsPerMonth: 16, habitualStart: 19 },
    { key: 'ev', icon: 'plug', name: 'EV charging', kw: 3.3, hours: 4, runsPerMonth: 20, habitualStart: 18 },
    { key: 'geyser', icon: 'flame', name: 'Water heater', kw: 2, hours: 1, runsPerMonth: 30, habitualStart: 7 },
  ],
  Commercial: [
    { key: 'precool', icon: 'snowflake', name: 'HVAC pre-cooling', kw: 8, hours: 2, runsPerMonth: 26, habitualStart: 11 },
    { key: 'batch', icon: 'server', name: 'Server batch jobs', kw: 5, hours: 3, runsPerMonth: 30, habitualStart: 18 },
  ],
  Industrial: [
    { key: 'furnace', icon: 'factory', name: 'Furnace batch run', kw: 40, hours: 3, runsPerMonth: 26, habitualStart: 17 },
    { key: 'compressor', icon: 'cog', name: 'Air compressor cycle', kw: 15, hours: 2, runsPerMonth: 26, habitualStart: 14 },
  ],
}

const TOD_PEAK_SURCHARGE = TOD_SURCHARGE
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
