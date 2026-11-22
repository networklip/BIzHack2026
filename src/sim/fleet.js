/**
 * The simulated fleet: one deterministic function from (household, calendar day, hour)
 * to kWh. Everything the UI shows — bills, charts, the 3D city, stress, the live meter
 * feed — is derived from here, so the same household reads the same everywhere.
 *
 * hourly kWh = avgKwh × 24 × shape[h] × weekday factor × slow trend × day noise × hour noise
 *              × injected fault (if any) × scenario (if any)
 *
 * Faults are injected deterministically and returned with their labels, so anomaly
 * detectors can be scored against ground truth.
 */
import { HOUSEHOLDS } from '../data/households'
import { dailyShape, weekFactors } from './profiles'
import { rand, gauss, clamp } from './random'
import { dayOfWeek, splitT } from './clock'
import { scenarioMultiplier, scenarioExtraHours } from './scenarios'

export const FLEET = HOUSEHOLDS
export const N = FLEET.length
export const SHAPES = FLEET.map((hh, i) => dailyShape(hh, i))
export const WEEK = FLEET.map((hh) => weekFactors(hh))

/** Typical (long-run average) kWh per day. This is the number every page shows as kWh/day. */
export const typicalDailyKwh = (i) => FLEET[i].avgKwh * 24

/** Typical kWh in hour h: the household's average day. Sums to typicalDailyKwh(i). */
export const typicalHourly = (i, h) => typicalDailyKwh(i) * SHAPES[i][h]

/** Slow ±7% drift with a six-week period, so weeks differ and leaderboards move. */
export function trend(i, day) {
  return 1 + 0.07 * Math.sin((2 * Math.PI * day) / 42 + i * 1.7)
}

const dayNoise = (i, day) => 1 + clamp(0.05 * gauss(i, day, 7), -0.12, 0.12)
const hourNoise = (i, day, h) => 1 + clamp(0.05 * gauss(i, day, h, 11), -0.12, 0.12)

/** Injected hourly faults for one household-day (about one fleet-wide fault every 4 days). */
export function faultsFor(i, day) {
  if (rand(i, day, 900) >= 0.018) return null
  const spike = rand(i, day, 903) < 0.7
  return {
    startHour: Math.floor(rand(i, day, 901) * 24),
    hours: rand(i, day, 902) < 0.4 ? 2 : 1,
    kind: spike ? 'spike' : 'dropout',
    multiplier: spike ? 2.1 + rand(i, day, 904) * 0.5 : 0.15,
  }
}

export function faultAt(i, day, h) {
  const f = faultsFor(i, day)
  return f && h >= f.startHour && h < f.startHour + f.hours ? f : null
}

const cache = new Map()

/** Observed hourly kWh for one household-day (no scenarios), faults included. Cached. */
export function dayRow(i, day) {
  const key = i * 1e6 + day
  let row = cache.get(key)
  if (!row) {
    const level = typicalDailyKwh(i) * WEEK[i][dayOfWeek(day)] * trend(i, day) * dayNoise(i, day)
    row = new Float64Array(24)
    for (let h = 0; h < 24; h++) {
      const f = faultAt(i, day, h)
      row[h] = level * SHAPES[i][h] * hourNoise(i, day, h) * (f ? f.multiplier : 1)
    }
    if (cache.size > 20000) cache.clear()
    cache.set(key, row)
  }
  return row
}

/** Same as dayRow but without injected faults: what the meter would read if nothing broke. */
export function cleanHourly(i, day, h) {
  const f = faultAt(i, day, h)
  return dayRow(i, day)[h] / (f ? f.multiplier : 1)
}

/** Short live-only faults (60–180 s inside a 5-minute slot), ~1 every couple of hours fleet-wide. */
export function microFault(i, T) {
  const slotLen = 1 / 12
  const slot = Math.floor(T / slotLen)
  if (rand(i, slot, 77) >= 0.0006) return null
  const start = slot * slotLen + rand(i, slot, 78) * slotLen * 0.4
  const end = start + (60 + rand(i, slot, 79) * 120) / 3600
  return T >= start && T < end ? { kind: 'spike', multiplier: 1.9, start, end } : null
}

/** Instantaneous draw in kW (= kWh per hour) at time T, including scenarios and micro faults. */
export function rateAt(i, T, scenarios) {
  const { day, hour } = splitT(T)
  const micro = microFault(i, T)
  return dayRow(i, day)[hour] * scenarioMultiplier(i, T, scenarios) * (micro ? micro.multiplier : 1)
}

/** Energy (kWh) used by household i in [t0, t1). Integrates whole and partial hours exactly. */
export function energyBetween(i, t0, t1, scenarios) {
  if (t1 <= t0) return 0
  let total = 0
  let t = t0
  while (t < t1) {
    const hourIndex = Math.floor(t)
    const end = Math.min(t1, hourIndex + 1)
    const { day, hour } = splitT(hourIndex)
    const rate = dayRow(i, day)[hour]
    total += rate * ((end - t) + scenarioExtraHours(i, t, end, scenarios))
    t = end
  }
  return total
}

/** Fleet-wide typical kWh per hour of day, and the feeder capacity it's sized against. */
export const TYPICAL_FLEET_HOURLY = Array.from({ length: 24 }, (_, h) => FLEET.reduce((s, _hh, i) => s + typicalHourly(i, h), 0))
export const FEEDER_CAPACITY_KW = Math.max(...TYPICAL_FLEET_HOURLY) / 0.82
