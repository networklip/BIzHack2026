import { describe, it, expect } from 'vitest'
import { FLEET, SHAPES, dayRow, typicalHourly, energyBetween, faultsFor } from './fleet'
import { dailyKwh, typicalProfile, bill, consumedToday, actualsUpTo, stressAt, billSoFar, eligibleTariffs, cheapestTariff, peakShare } from './selectors'
import { msToT, viewTime, splitT, dayOfWeek, monthStartDay } from './clock'
import { makeScenario } from './scenarios'
import { efficiencyBand, stressBand } from './status'

const NOW = Date.UTC(2026, 10, 14, 9, 0, 0) // 14:30 IST
const T = msToT(NOW)

describe('profiles', () => {
  it('every daily shape sums to 1', () => {
    for (const shape of SHAPES) expect(shape.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10)
  })
})

describe('totals match avgKwh', () => {
  it('typical day totals avgKwh × 24 for every household', () => {
    FLEET.forEach((hh, i) => {
      expect(dailyKwh(i)).toBeCloseTo(hh.avgKwh * 24, 10)
      expect(typicalProfile(i).reduce((a, b) => a + b, 0)).toBeCloseTo(hh.avgKwh * 24, 8)
    })
  })
  it('the fleet total is the sum of households', () => {
    expect(dailyKwh(null)).toBeCloseTo(FLEET.reduce((s, h) => s + h.avgKwh * 24, 0), 8)
  })
  it('observed days average close to the typical day over a long window', () => {
    FLEET.forEach((hh, i) => {
      let total = 0
      let n = 0
      for (let d = 20000; d < 20084; d++) {
        if (faultsFor(i, d)) continue
        total += dayRow(i, d).reduce((a, b) => a + b, 0)
        n++
      }
      expect(Math.abs(total / n / (hh.avgKwh * 24) - 1)).toBeLessThan(0.05)
    })
  })
  it('larger meters really use more: avgKwh ordering is preserved in the model', () => {
    const order = FLEET.map((h, i) => [h.avgKwh, dailyKwh(i)]).sort((a, b) => a[0] - b[0])
    for (let k = 1; k < order.length; k++) expect(order[k][1]).toBeGreaterThanOrEqual(order[k - 1][1])
  })
})

describe('one bill everywhere', () => {
  it('monthly bill with ToD = kWh × rate × (1 + 0.2 × peak share)', () => {
    FLEET.forEach((hh, i) => {
      const kwh = hh.avgKwh * 24 * 30
      const rate = { Standard: 5.5, Commercial: 6.5, Industrial: 7.5, Green: 4.5, Agricultural: 3 }[hh.tariff]
      expect(bill(i)).toBe(Math.round(kwh * rate * (1 + 0.2 * peakShare(i))))
      expect(bill(i, { timeOfDay: false })).toBe(Math.round(kwh * rate))
    })
  })
  it('bill is deterministic across calls and option spellings', () => {
    FLEET.forEach((hh, i) => {
      expect(bill(i)).toBe(bill(i, { tariff: hh.tariff, timeOfDay: true, days: 30 }))
    })
  })
  it('the cheapest eligible tariff never costs more', () => {
    FLEET.forEach((hh, i) => {
      expect(eligibleTariffs(hh)).toContain(cheapestTariff(hh))
      expect(bill(i, { tariff: cheapestTariff(hh) })).toBeLessThanOrEqual(bill(i))
    })
  })
})

describe('cumulative totals never decrease', () => {
  it('consumedToday is monotonic minute by minute, with and without scenarios', () => {
    const day0 = Math.floor(T / 24) * 24
    const scenarios = [makeScenario('heatwave', day0 + 10), makeScenario('feederFault', day0 + 12.2)]
    for (const sc of [[], scenarios]) {
      let prev = -1
      for (let t = day0; t < day0 + 24; t += 1 / 60) {
        const v = consumedToday(null, t, sc)
        expect(v).toBeGreaterThanOrEqual(prev - 1e-9)
        prev = v
      }
    }
  })
  it('energy integrates exactly across hour boundaries', () => {
    const a = energyBetween(3, T - 2.25, T - 1)
    const b = energyBetween(3, T - 1, T)
    expect(a + b).toBeCloseTo(energyBetween(3, T - 2.25, T), 9)
  })
  it('bill so far this month only grows', () => {
    let prev = -1
    for (let t = T - 5; t <= T; t += 0.25) {
      const v = billSoFar(5, t)
      expect(v).toBeGreaterThanOrEqual(prev)
      prev = v
    }
  })
})

describe('nothing observed after now', () => {
  it('actualsUpTo returns null for every future hour', () => {
    const { hour } = splitT(T)
    const a = actualsUpTo(null, T)
    a.forEach((v, h) => (h > hour ? expect(v).toBeNull() : expect(v).toBeGreaterThan(0)))
  })
  it('the current hour holds only the partial energy so far', () => {
    const { day, hour } = splitT(T)
    expect(actualsUpTo(0, T)[hour]).toBeCloseTo(energyBetween(0, day * 24 + hour, T), 10)
  })
  it('replay never points after now (later hours mean yesterday)', () => {
    for (let h = 0; h < 24; h++) expect(viewTime({ mode: 'replay', replayHour: h, nowMs: NOW })).toBeLessThanOrEqual(T)
    const { hour } = splitT(T)
    expect(splitT(viewTime({ mode: 'replay', replayHour: hour + 2, nowMs: NOW })).day).toBe(splitT(T).day - 1)
  })
})

describe('clock', () => {
  it('knows 2026-11-14 is a Saturday and computes month starts', () => {
    const { day } = splitT(T)
    expect(dayOfWeek(day)).toBe(5)
    expect(day - monthStartDay(day)).toBe(13)
  })
})

describe('scenarios', () => {
  it('a heatwave raises stress while active and not afterwards', () => {
    const s = makeScenario('heatwave', T, 10)
    expect(stressAt(T + 0.05, [s])).toBeGreaterThan(stressAt(T + 0.05, []) * 1.2)
    expect(stressAt(T + 0.5, [s])).toBeCloseTo(stressAt(T + 0.5, []), 9)
  })
  it('typical hourly equals shape × daily', () => {
    expect(typicalHourly(2, 13)).toBeCloseTo(SHAPES[2][13] * dailyKwh(2), 10)
  })
})

describe('status scales', () => {
  it('efficiency bands use PRODUCT.md thresholds', () => {
    expect(efficiencyBand(71).key).toBe('good')
    expect(efficiencyBand(70).key).toBe('fair')
    expect(efficiencyBand(40).key).toBe('fair')
    expect(efficiencyBand(39).key).toBe('poor')
  })
  it('stress bands', () => {
    expect([10, 50, 75, 90].map((p) => stressBand(p).key)).toEqual(['nominal', 'elevated', 'high', 'critical'])
  })
})
