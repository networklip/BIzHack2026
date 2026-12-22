/**
 * Monthly bill targets: where this month's bill is heading against a target, and what a set of
 * chosen recommendations would change. Uses the same bill functions as every other page.
 */
import { HOUSEHOLDS as HH } from '../data/households'
import { recommendationsFor } from '../ai/recommendations'
import { bill, billSoFar, billProjected, cheapestTariff, energy, isPeakHour, rateFor, TOD_SURCHARGE } from './selectors'
import { simulateBill } from './whatif'
import { dayOf, daysInMonth, dayToDate, monthStartDay } from './clock'

/** "2026-12" for the calendar month containing day `day`. */
export const monthKey = (day) => dayToDate(day).toISOString().slice(0, 7)

/**
 * ₹ a month saved by doing all of `recIds` together. The bill model prices the combination, so
 * this is less than the sum of the parts (a cheaper tariff makes every saved kWh worth less).
 */
export function planSaving(i, recIds) {
  const chosen = recommendationsFor(i).filter((r) => recIds.includes(r.id))
  if (!chosen.length) return 0
  const has = (id) => chosen.some((r) => r.id === id)
  const tariff = has('tariff') ? cheapestTariff(HH[i]) : HH[i].tariff
  const sim = simulateBill(i, { tariff, shiftPct: has('peak') ? 30 : 0, addSolar: has('solar'), efficiencyUpgrade: has('retrofit') })
  // Moving 30% of evening use already includes the one appliance the scheduler would move.
  const shift = has('peak') ? null : chosen.find((r) => r.kind === 'shift')
  const shiftSaving = shift ? shift.saving * (rateFor(tariff) / rateFor(HH[i].tariff)) : 0
  return Math.max(0, Math.round(sim.savings + shiftSaving))
}

/** Where the month stands against `target` (whole rupees) at time T. */
export function budgetStatus(i, T, scenarios, target, recIds = []) {
  const day = dayOf(T)
  const daysLeft = Math.max(0, monthStartDay(day) + daysInMonth(day) - T / 24)
  const soFar = billSoFar(i, T, scenarios)
  const projected = billProjected(i, T, scenarios)
  // Changes made today only affect the days that are left.
  const planEffect = Math.round((planSaving(i, recIds) / 30) * daysLeft)
  const state = soFar > target ? 'over' : projected > target ? 'risk' : 'ok'
  return {
    target,
    soFar,
    projected,
    withPlan: Math.max(soFar, projected - planEffect),
    daysLeft,
    gap: projected - target,
    perDayLeft: daysLeft > 0 ? Math.max(0, target - soFar) / daysLeft : 0,
    usualPerDay: bill(i) / 30,
    state,
    ...{
      over: { tone: 'critical', label: 'Over target' },
      risk: { tone: 'warn', label: 'Heading over' },
      ok: { tone: 'good', label: 'On track' },
    }[state],
  }
}

/** Running bill at the end of each day this month: observed up to T, then on a typical pace. */
export function billCurve(i, T, scenarios) {
  const today = dayOf(T)
  const start = monthStartDay(today)
  const days = daysInMonth(today)
  const rate = rateFor(HH[i].tariff)
  const observed = []
  let total = 0
  for (let d = start; d <= today; d++) {
    for (let t = d * 24; t < Math.min((d + 1) * 24, T); t++) {
      total += energy(i, t, Math.min(t + 1, T), scenarios) * rate * (isPeakHour(t % 24) ? 1 + TOD_SURCHARGE : 1)
    }
    observed.push(total)
  }
  const usual = bill(i, { days: 1000 }) / 1000 // per day, without rounding to a rupee first
  const projected = Array.from({ length: days }, (_, k) => {
    const d = start + k
    if (d < today) return null
    return d === today ? total : total + usual * (d + 1 - T / 24)
  })
  return { labels: Array.from({ length: days }, (_, k) => String(k + 1)), observed, projected, today: today - start }
}

/** Target suggestions: this household's typical month, less 5, 10 and 20%, in round figures. */
export function suggestedTargets(i) {
  const typical = bill(i)
  const step = typical >= 20000 ? 500 : typical >= 2000 ? 100 : 50
  return [5, 10, 20].map((pct) => ({ pct, value: Math.round((typical * (1 - pct / 100)) / step) * step }))
}
