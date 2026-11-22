/**
 * Gamification computed from the simulated history: weekly change, kWh saved, badges and
 * challenge progress. Challenges run on the IST calendar week (Mon 00:00 → next Mon 00:00),
 * so countdowns are real and survive reloads; joining is persisted state in the store.
 */
import { FLEET, N, energyBetween } from './fleet'
import { dayOf, dayOfWeek, splitT, tToMs } from './clock'
import { profileShare } from './selectors'

const DAY_H = 24

/** kWh in [day0, day1) for household i (whole days). */
const daysEnergy = (i, day0, day1, scenarios) => energyBetween(i, day0 * DAY_H, day1 * DAY_H, scenarios)

/** This week vs last week for every meter, plus kWh saved. "This week" = the last 7 whole days. */
export function weeklyStats(T, scenarios) {
  const today = dayOf(T)
  return FLEET.map((hh, i) => {
    const thisWeek = daysEnergy(i, today - 7, today, scenarios)
    const lastWeek = daysEnergy(i, today - 14, today - 7, scenarios)
    let peak = 0
    for (let d = today - 7; d < today; d++) for (let h = 17; h < 22; h++) peak += energyBetween(i, d * DAY_H + h, d * DAY_H + h + 1, scenarios)
    const dailies = Array.from({ length: 7 }, (_, k) => daysEnergy(i, today - 7 + k, today - 6 + k, scenarios))
    const m = dailies.reduce((a, b) => a + b, 0) / 7
    const cv = Math.sqrt(dailies.reduce((s, v) => s + (v - m) ** 2, 0) / 7) / (m || 1)
    return {
      id: hh.id,
      idx: i,
      thisWeek,
      lastWeek,
      change: lastWeek ? (thisWeek - lastWeek) / lastWeek : 0,
      kwhSaved: lastWeek - thisWeek,
      peakShare: peak / (thisWeek || 1),
      variability: cv,
    }
  })
}

export const BADGES = [
  { key: 'efficient', label: 'Efficiency elite', rule: 'Efficiency score 80 or more', icon: 'trophy', test: (hh) => hh.effScore >= 80 },
  { key: 'offpeak', label: 'Off-peak hero', rule: 'Under 20% of last week in 17:00–22:00', icon: 'moon', test: (_hh, w) => w.peakShare < 0.2 },
  { key: 'improver', label: 'Improver', rule: 'Used 3%+ less than the week before', icon: 'trending-down', test: (_hh, w) => w.change <= -0.03 },
  { key: 'steady', label: 'Steady hand', rule: 'Daily use varied under 6% last week', icon: 'activity', test: (_hh, w) => w.variability < 0.06 },
  { key: 'solar', label: 'Solar powered', rule: 'Rooftop solar installed', icon: 'sun', test: (hh) => hh.solar },
]

export function badgesFor(i, weekly) {
  return BADGES.filter((b) => b.test(FLEET[i], weekly[i]))
}

// ─── Challenges ────────────────────────────────────────────────────────────────

/** Start of the current IST calendar week (Monday) as a day number. */
export const weekStartDay = (T) => dayOf(T) - dayOfWeek(dayOf(T))

export const CHALLENGES = [
  {
    id: 'peak-shaver',
    title: 'Peak Shaver',
    goal: 'Keep 17:00–22:00 use 10% below your usual this week',
    unit: '% below usual',
    target: 10,
    reward: 150,
    measure(i, w0, T, scenarios) {
      let used = 0
      let usual = 0
      const daily = FLEET[i].avgKwh * 24
      for (let t = w0 * DAY_H; t < T; t = Math.floor(t) + 1) {
        const h = splitT(t).hour
        if (h < 17 || h >= 22) continue
        const end = Math.min(T, Math.floor(t) + 1)
        used += energyBetween(i, t, end, scenarios)
        usual += daily * profileShare(i, h, h + 1) * (end - t)
      }
      return usual ? ((usual - used) / usual) * 100 : 0
    },
  },
  {
    id: 'weekly-saver',
    title: 'Weekly Saver',
    goal: 'Use 5% less than the same days last week',
    unit: '% less than last week',
    target: 5,
    reward: 100,
    measure(i, w0, T, scenarios) {
      const used = energyBetween(i, w0 * DAY_H, T, scenarios)
      const before = energyBetween(i, w0 * DAY_H - 168, T - 168, scenarios)
      return before ? ((before - used) / before) * 100 : 0
    },
  },
  {
    id: 'night-shift',
    title: 'Night Shift',
    goal: 'Move 30% of this week’s use into 22:00–06:00',
    unit: '% of use overnight',
    target: 30,
    reward: 120,
    measure(i, w0, T, scenarios) {
      let night = 0
      let total = 0
      for (let t = w0 * DAY_H; t < T; t = Math.floor(t) + 1) {
        const end = Math.min(T, Math.floor(t) + 1)
        const e = energyBetween(i, t, end, scenarios)
        const h = splitT(t).hour
        total += e
        if (h >= 22 || h < 6) night += e
      }
      return total ? (night / total) * 100 : 0
    },
  },
]

/** Progress for every meter on one challenge this week, ranked best first. */
export function challengeStandings(challenge, T, scenarios) {
  const w0 = weekStartDay(T)
  return Array.from({ length: N }, (_, i) => {
    const value = challenge.measure(i, w0, T, scenarios)
    return { id: FLEET[i].id, idx: i, value, progress: Math.max(0, Math.min(1, value / challenge.target)), met: value >= challenge.target }
  }).sort((a, b) => b.value - a.value)
}

/** When the current challenge week ends, as a wall-clock ms timestamp. */
export const challengeEndsAt = (T) => tToMs((weekStartDay(T) + 7) * DAY_H)
