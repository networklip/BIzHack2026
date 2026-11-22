import { describe, it, expect } from 'vitest'
import { weeklyStats, challengeStandings, CHALLENGES, challengeEndsAt, weekStartDay, badgesFor } from './community'
import { msToT, dayOfWeek, tToMs } from './clock'
import { bill, dailyKwh } from './selectors'
import { monthlyBill, dailyKwh as legacyDaily, simulateBill, getHourly } from '../utils/gridMath'
import { FLEET } from './fleet'

const T = msToT(Date.UTC(2026, 10, 14, 9, 0, 0))

describe('bills agree across call sites', () => {
  it('legacy gridMath, selectors and the what-if baseline give the same numbers', () => {
    FLEET.forEach((_hh, i) => {
      expect(monthlyBill(i)).toBe(bill(i))
      expect(simulateBill(i, { tariff: FLEET[i].tariff }).baselineBill).toBe(bill(i))
      expect(simulateBill(i, { tariff: FLEET[i].tariff }).savings).toBe(0)
      expect(legacyDaily(i)).toBe(dailyKwh(i))
      const hourly = Array.from({ length: 24 }, (_, h) => getHourly(i, h)).reduce((a, b) => a + b, 0)
      expect(hourly).toBeCloseTo(dailyKwh(i), 8)
    })
  })
})

describe('community', () => {
  it('weekly stats are computed from history and kWh saved matches the change', () => {
    const w = weeklyStats(T, [])
    expect(w).toHaveLength(FLEET.length)
    w.forEach((r) => expect(r.kwhSaved).toBeCloseTo(r.lastWeek - r.thisWeek, 9))
    expect(new Set(w.map((r) => Math.sign(r.change))).size).toBeGreaterThan(1)
  })
  it('challenge week starts on Monday and the countdown is calendar based', () => {
    expect(dayOfWeek(weekStartDay(T))).toBe(0)
    const end = challengeEndsAt(T)
    expect(end).toBeGreaterThan(tToMs(T))
    expect(end - tToMs(T)).toBeLessThanOrEqual(7 * 24 * 3600 * 1000)
    expect(challengeEndsAt(T + 1)).toBe(end) // stable across reloads within the week
  })
  it('standings are ranked and progress is clamped', () => {
    for (const c of CHALLENGES) {
      const s = challengeStandings(c, T, [])
      for (let k = 1; k < s.length; k++) expect(s[k - 1].value).toBeGreaterThanOrEqual(s[k].value)
      s.forEach((r) => { expect(r.progress).toBeGreaterThanOrEqual(0); expect(r.progress).toBeLessThanOrEqual(1) })
    }
  })
  it('badges come from rules over the data', () => {
    const w = weeklyStats(T, [])
    const solar = FLEET.findIndex((h) => h.solar)
    expect(badgesFor(solar, w).map((b) => b.key)).toContain('solar')
  })
})
