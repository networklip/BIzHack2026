/**
 * Read-only views over the fleet. Pages call these — never the generator directly — so
 * every number on screen comes from one definition.
 *
 * `i` is a fleet index (0…14). Functions that take `i = null` sum over the whole fleet.
 * `T` is simulation time (see clock.js); `scenarios` is the store's scenario log.
 */
import { TARIFF_RATES, EMISSION_FACTOR, INDIA_PEAK_HOURS } from '../constants'
import { FLEET, N, SHAPES, typicalDailyKwh, typicalHourly, dayRow, rateAt, energyBetween, FEEDER_CAPACITY_KW } from './fleet'
import { splitT, dayOf, monthStartDay, daysInMonth } from './clock'

export const TOD_SURCHARGE = 0.2
const each = (i, fn) => (i === null || i === undefined ? FLEET.reduce((s, _hh, k) => s + fn(k), 0) : fn(i))

export const indexOf = (id) => FLEET.findIndex((h) => h.id === id)
export const isPeakHour = (h) => h >= INDIA_PEAK_HOURS.start && h < INDIA_PEAK_HOURS.end

// ─── Typical day (the household's identity) ────────────────────────────────────

/** Typical kWh per day. The single figure every page shows as "kWh/day". */
export function dailyKwh(i = null) {
  return each(i, typicalDailyKwh)
}

/** Typical 24-hour profile in kWh (sums to dailyKwh). */
export function typicalProfile(i = null) {
  return Array.from({ length: 24 }, (_, h) => each(i, (k) => typicalHourly(k, h)))
}

/** Share of the typical day in [start, end). */
export function profileShare(i, start, end) {
  let s = 0
  for (let h = start; h < end; h++) s += SHAPES[i][((h % 24) + 24) % 24]
  return s
}

export const peakShare = (i) => profileShare(i, INDIA_PEAK_HOURS.start, INDIA_PEAK_HOURS.end)

export const rateFor = (tariff) => TARIFF_RATES[tariff] ?? TARIFF_RATES.Standard

/**
 * The one bill function. Monthly by default (30 days of the typical profile).
 * timeOfDay: true adds the +20% ToD surcharge on the share used 17:00–22:00 —
 * that is how these tariffs are billed, so every page uses it unless it says otherwise.
 */
export function bill(i, { tariff = FLEET[i].tariff, timeOfDay = true, days = 30, kwh } = {}) {
  const energy = kwh ?? dailyKwh(i) * days
  const rate = rateFor(tariff)
  return Math.round(energy * rate * (1 + (timeOfDay ? peakShare(i) * TOD_SURCHARGE : 0)))
}

export const carbonKg = (kwh) => kwh * EMISSION_FACTOR

/** Tariff plans a meter of this type can be billed under. */
export function eligibleTariffs(hh) {
  if (hh.type === 'Industrial') return ['Industrial', 'Green']
  if (hh.type === 'Commercial') return ['Commercial', 'Green']
  return hh.tariff === 'Agricultural' ? ['Agricultural', 'Standard', 'Green'] : ['Standard', 'Green']
}

export function cheapestTariff(hh) {
  return eligibleTariffs(hh).reduce((best, t) => (rateFor(t) < rateFor(best) ? t : best))
}

// ─── Observed data (always up to T, never after) ───────────────────────────────

/** kWh used between two times. */
export function energy(i, t0, t1, scenarios) {
  return each(i, (k) => energyBetween(k, t0, t1, scenarios))
}

/** kWh used so far today (IST) at time T. Monotonic in T by construction. */
export function consumedToday(i, T, scenarios) {
  return energy(i, dayOf(T) * 24, T, scenarios)
}

/** Instantaneous draw (kW) at T. */
export function drawAt(i, T, scenarios) {
  return each(i, (k) => rateAt(k, T, scenarios))
}

/** Grid stress: instantaneous fleet draw as % of feeder capacity (raw, can exceed 100). */
export function stressAt(T, scenarios) {
  return (drawAt(null, T, scenarios) / FEEDER_CAPACITY_KW) * 100
}

/** Typical stress for each hour of the day (planning view, not observed). */
export function typicalStress() {
  return typicalProfile(null).map((kwh) => (kwh / FEEDER_CAPACITY_KW) * 100)
}

/**
 * Today's hourly kWh as observed at T: completed hours are full values, the current hour
 * is the partial energy so far, and hours after T are null.
 */
export function actualsUpTo(i, T, scenarios) {
  const { day, hour } = splitT(T)
  return Array.from({ length: 24 }, (_, h) => {
    if (h > hour) return null
    const t0 = day * 24 + h
    return energy(i, t0, Math.min(t0 + 1, T), scenarios)
  })
}

/** Observed hourly kWh for whole past days [fromDay, toDay), oldest first (flat array). */
export function hourlyHistory(i, fromDay, toDay, scenarios) {
  const out = []
  for (let d = fromDay; d < toDay; d++) {
    for (let h = 0; h < 24; h++) {
      out.push(scenarios?.length ? energy(i, d * 24 + h, d * 24 + h + 1, scenarios) : each(i, (k) => dayRow(k, d)[h]))
    }
  }
  return out
}

/** kWh per past day for [fromDay, toDay). */
export function dailyHistory(i, fromDay, toDay, scenarios) {
  return Array.from({ length: toDay - fromDay }, (_, k) => energy(i, (fromDay + k) * 24, (fromDay + k + 1) * 24, scenarios))
}

/** Bill so far this calendar month at time T: observed energy, hour by hour, at ToD rates. */
export function billSoFar(i, T, scenarios) {
  const start = monthStartDay(dayOf(T)) * 24
  const rate = rateFor(FLEET[i].tariff)
  let rupees = 0
  for (let t = start; t < T; t = Math.floor(t) + 1) {
    const end = Math.min(T, Math.floor(t) + 1)
    const h = splitT(t).hour
    rupees += energyBetween(i, t, end, scenarios) * rate * (isPeakHour(h) ? 1 + TOD_SURCHARGE : 1)
  }
  return Math.round(rupees)
}

/** Projected bill for this calendar month: so far + typical for the remaining time. */
export function billProjected(i, T, scenarios) {
  const day = dayOf(T)
  const elapsedDays = T / 24 - monthStartDay(day)
  const remaining = Math.max(0, daysInMonth(day) - elapsedDays)
  return billSoFar(i, T, scenarios) + bill(i, { days: remaining })
}

export const fleetSize = N
