import { describe, it, expect } from 'vitest'
import { FLEET, SHAPES, dayRow, energyBetween, faultsFor, rateAt, typicalHourly } from '../../src/sim/fleet'
import { actualsUpTo, bill, billSoFar, cheapestTariff, consumedToday, dailyKwh, eligibleTariffs, peakShare, stressAt, typicalProfile } from '../../src/sim/selectors'
import { dayOf, dayOfWeek, minuteT, monthStartDay, msToT, splitT, tToMs, viewTime } from '../../src/sim/clock'
import { makeScenario } from '../../src/sim/scenarios'
import { simulateBill } from '../../src/sim/whatif'
import { efficiencyBand, stressBand } from '../../src/sim/status'
import { badgesFor, challengeEndsAt, CHALLENGES, challengeStandings, weeklyStats, weekStartDay } from '../../src/sim/community'
import { recommendationsFor } from '../../src/ai/recommendations'
import { NOW, T } from './helpers'

const sum = (a) => a.reduce((x, y) => x + y, 0)
const each = FLEET.map((hh, i) => [hh.id, i, hh])

describe('overlapping events', () => {
  it('energy is the integral of the draw while two events run at once', () => {
    const at = { heatwave: [T, T + 0.5], feederFault: [T + 0.2, T + 0.35] }
    const scenarios = Object.entries(at).map(([type, [startT, endT]]) => ({ id: type, type, startT, endT }))
    const steps = 6000
    let total = 0
    for (let k = 0; k < steps; k++) total += rateAt(0, T + ((k + 0.5) / steps) * 0.6, scenarios) * (0.6 / steps)
    expect(energyBetween(0, T, T + 0.6, scenarios) / total).toBeCloseTo(1, 2)
  })
})

describe('usage model', () => {
  it.each(each)('%s: the typical day adds up to its rated use', (_id, i, hh) => {
    expect(sum(SHAPES[i])).toBeCloseTo(1, 10)
    expect(dailyKwh(i)).toBeCloseTo(hh.avgKwh * 24, 8)
    expect(sum(typicalProfile(i))).toBeCloseTo(hh.avgKwh * 24, 8)
    expect(typicalHourly(i, 13)).toBeCloseTo(SHAPES[i][13] * dailyKwh(i), 8)
  })

  it.each(each)('%s: 12 weeks of observed days average within 5%% of typical', (_id, i, hh) => {
    const days = Array.from({ length: 84 }, (_, k) => 20000 + k).filter((d) => !faultsFor(i, d))
    expect(Math.abs(sum(days.map((d) => sum(dayRow(i, d)))) / days.length / (hh.avgKwh * 24) - 1)).toBeLessThan(0.05)
  })

  it('the fleet is the sum of its meters', () => {
    expect(dailyKwh(null)).toBeCloseTo(sum(FLEET.map((_, i) => dailyKwh(i))), 8)
  })

  it('energy splits exactly at any point in time', () => {
    expect(energyBetween(3, T - 2.25, T - 1) + energyBetween(3, T - 1, T)).toBeCloseTo(energyBetween(3, T - 2.25, T), 9)
  })

  it('running totals never go down, even with scenarios starting and ending', () => {
    const start = dayOf(T) * 24
    const scenarios = [makeScenario('heatwave', start + 10), makeScenario('feederFault', start + 12.2)]
    let used = -1
    for (let t = start; t < start + 24; t += 1 / 60) {
      const next = consumedToday(null, t, scenarios)
      expect(next).toBeGreaterThanOrEqual(used - 1e-9)
      used = next
    }
    let spent = -1
    for (let t = T - 5; t <= T; t += 0.25) {
      expect(billSoFar(5, t)).toBeGreaterThanOrEqual(spent)
      spent = billSoFar(5, t)
    }
  })

  it('a heatwave raises stress only while it runs', () => {
    const s = [makeScenario('heatwave', T, 10)]
    expect(stressAt(T + 0.05, s)).toBeGreaterThan(stressAt(T + 0.05, []) * 1.2)
    expect(stressAt(T + 0.5, s)).toBeCloseTo(stressAt(T + 0.5, []), 9)
  })
})

describe('time', () => {
  it('uses the IST calendar', () => {
    expect(splitT(T)).toMatchObject({ hour: 14 })
    expect(dayOfWeek(dayOf(T))).toBe(5)
    expect(dayOf(T) - monthStartDay(dayOf(T))).toBe(13)
    expect(tToMs(T)).toBeCloseTo(NOW, 0)
  })

  it('holds chart time to the minute', () => {
    expect(minuteT(msToT(NOW + 59_000))).toBeCloseTo(T, 9)
    expect(minuteT(msToT(NOW + 61_000))).toBeCloseTo(T + 1 / 60, 9)
  })

  it('never shows an observed value after now', () => {
    const { day, hour } = splitT(T)
    const today = actualsUpTo(null, T)
    today.forEach((v, h) => (h > hour ? expect(v).toBeNull() : expect(v).toBeGreaterThan(0)))
    expect(today[hour]).toBeCloseTo(sum(FLEET.map((_, i) => energyBetween(i, day * 24 + hour, T))), 6)
  })

  it('replaying a later hour means yesterday', () => {
    for (let h = 0; h < 24; h++) expect(viewTime({ mode: 'replay', replayHour: h, nowMs: NOW })).toBeLessThanOrEqual(T)
    expect(dayOf(viewTime({ mode: 'replay', replayHour: 16, nowMs: NOW }))).toBe(dayOf(T) - 1)
  })
})

describe('bills', () => {
  it.each(each)('%s: every page prices a month the same way', (_id, i, hh) => {
    const rate = { Standard: 5.5, Commercial: 6.5, Industrial: 7.5, Green: 4.5, Agricultural: 3 }[hh.tariff]
    expect(bill(i)).toBe(Math.round(hh.avgKwh * 720 * rate * (1 + 0.2 * peakShare(i))))
    expect(simulateBill(i, {})).toMatchObject({ baselineBill: bill(i), savings: 0 })
    expect(eligibleTariffs(hh)).toContain(cheapestTariff(hh))
    expect(bill(i, { tariff: cheapestTariff(hh) })).toBeLessThanOrEqual(bill(i))
  })

  it('rooftop solar does not reduce the evening surcharge', () => {
    const i = FLEET.findIndex((h) => h.type === 'Residential' && !h.solar)
    const rate = 0.2 * bill(i, { timeOfDay: false }) * peakShare(i)
    const withSolar = simulateBill(i, { addSolar: true })
    const kwhPart = withSolar.scenarioBill - rate
    expect(kwhPart).toBeGreaterThan(0)
    expect(withSolar.savings).toBeLessThan(bill(i, { timeOfDay: false }) * 0.6)
  })

  it.each(each)('%s: recommendations are positive, ranked and match the bill model', (_id, i, hh) => {
    const recs = recommendationsFor(i)
    recs.forEach((r, k) => {
      expect(r.saving).toBeGreaterThan(0)
      if (k) expect(recs[k - 1].saving).toBeGreaterThanOrEqual(r.saving)
      expect(r.title).not.toMatch(/\bev\b/)
    })
    const tariff = recs.find((r) => r.id === 'tariff')
    if (tariff) expect(tariff.saving).toBe(bill(i) - bill(i, { tariff: cheapestTariff(hh) }))
  })
})

describe('bands', () => {
  it('scores: 71 and up efficient, 40 to 70 fair, below 40 poor', () => {
    expect([71, 70, 40, 39].map((s) => efficiencyBand(s).key)).toEqual(['good', 'fair', 'fair', 'poor'])
  })
  it('stress: 50, 75 and 90', () => {
    expect([49, 50, 75, 90].map((p) => stressBand(p).key)).toEqual(['nominal', 'elevated', 'high', 'critical'])
  })
})

describe('community', () => {
  const week = weeklyStats(T, [])
  it('compares two whole weeks for every meter', () => {
    expect(week).toHaveLength(FLEET.length)
    week.forEach((w) => expect(w.kwhSaved).toBeCloseTo(w.lastWeek - w.thisWeek, 9))
  })
  it('weeks start on Monday and the deadline is stable', () => {
    expect(dayOfWeek(weekStartDay(T))).toBe(0)
    expect(challengeEndsAt(T + 1)).toBe(challengeEndsAt(T))
    expect(challengeEndsAt(T)).toBeGreaterThan(NOW)
  })
  it.each(CHALLENGES.map((c) => [c.id ?? c.key ?? c.title, c]))('challenge %s ranks everyone with progress from 0 to 1', (_n, c) => {
    const rows = challengeStandings(c, T, [])
    rows.forEach((r, k) => {
      if (k) expect(rows[k - 1].value).toBeGreaterThanOrEqual(r.value)
      expect(r.progress).toBeGreaterThanOrEqual(0)
      expect(r.progress).toBeLessThanOrEqual(1)
    })
  })
  it('solar homes earn the solar badge', () => {
    FLEET.forEach((hh, i) => expect(badgesFor(i, week).some((b) => b.key === 'solar')).toBe(Boolean(hh.solar)))
  })
})
