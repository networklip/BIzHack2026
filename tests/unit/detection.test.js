import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { createStreamDetector, eventScores, median, scoreHourly } from '../../src/ai/anomaly'
import { hourlyAnomaliesToday, hourlyDetectorScores, streamDetectorScores } from '../../src/ai/models'
import { resetEngine, tick, TICK_MS } from '../../src/sim/engine'
import { makeScenario } from '../../src/sim/scenarios'
import { dayOf, msToT, splitT, tToMs } from '../../src/sim/clock'
import { FLEET, faultAt, microFault } from '../../src/sim/fleet'
import { T, seedRandom } from './helpers'

const wobble = (t) => 1 + 0.01 * Math.sin(t * 1.7)

describe('stream detector', () => {
  it('raises on the second odd reading and clears after three normal ones', () => {
    const det = createStreamDetector()
    const events = []
    for (let t = 0; t < 120; t++) {
      const { event } = det.push((t >= 60 && t < 70 ? 2 : 1) * wobble(t), 1)
      if (event) events.push([t, event])
    }
    expect(events).toEqual([[61, 'raised'], [72, 'cleared']])
  })

  it('ignores a single glitch', () => {
    const det = createStreamDetector()
    for (let t = 0; t < 60; t++) expect(det.push(t === 40 ? 5 : wobble(t), 1).event).toBeNull()
  })

  it('keeps a long fault flagged instead of learning it', () => {
    const det = createStreamDetector({ window: 10 })
    for (let t = 0; t < 30; t++) det.push(wobble(t), 1)
    for (let t = 0; t < 200; t++) det.push(0.3 * wobble(t), 1)
    expect(det.flagged).toBe(true)
  })

  it('treats an ordinary step at the hour as drift, and a large one as a fault', () => {
    for (const [level, flagged] of [[1.35, false], [0.7, false], [2.4, true], [0.05, true]]) {
      const det = createStreamDetector()
      for (let t = 0; t < 30; t++) det.push(wobble(t), 1, 10)
      for (let t = 0; t < 30; t++) det.push(level * wobble(t), 1, 11)
      expect(det.flagged, `level ${level}`).toBe(flagged)
    }
  })
})

describe('live engine', () => {
  beforeEach(() => { resetEngine(); seedRandom(7) })
  afterEach(() => vi.restoreAllMocks())
  const run = (fromMs, ticks, scenarios, on) => { for (let k = 0; k < ticks; k++) on(tick(fromMs + k * TICK_MS, scenarios), k) }

  it('over a week of hour changes, alerts on exactly the faults in the simulated history', () => {
    const raised = []
    const faults = []
    const first = (dayOf(T) - 7) * 24
    run(tToMs(first - 1), 30, [], () => {}) // settle before the week begins
    for (let t = first; t < first + 7 * 24; t++) {
      FLEET.forEach((hh, i) => {
        if (faultAt(i, dayOf(t), t % 24) && !faultAt(i, dayOf(t - 1), (t - 1) % 24)) faults.push(`${t}:${hh.id}`)
      })
      // The simulator also injects one- to three-minute faults; count those this window sees begin.
      const from = tToMs(t) - 10 * TICK_MS
      FLEET.forEach((hh, i) => {
        const micro = Array.from({ length: 35 }, (_, k) => microFault(i, msToT(from + k * TICK_MS)))
        if (micro.some((m, k) => k && m && !micro[k - 1])) faults.push(`${t}:${hh.id}`)
      })
      run(from, 35, [], (out) => raised.push(...out.raise.filter((a) => a.type !== 'GRID').map((a) => `${t}:${a.hh}`)))
    }
    expect(faults.length).toBeGreaterThan(2)
    expect(raised.sort()).toEqual(faults.sort())
  })

  it('catches a feeder fault that begins exactly on the hour', () => {
    const hour = Math.floor(T) + 1
    const fault = [makeScenario('feederFault', hour, 4)]
    const seen = new Set()
    run(tToMs(hour) - 30 * TICK_MS, 40, fault, (out) => out.raise.forEach((a) => seen.add(a.hh)))
    FLEET.filter((h) => h.zone === 'North').forEach((h) => expect(seen).toContain(h.id))
  })

  it('keeps an event flagged through the hour change and clears it when it ends', () => {
    const hour = Math.floor(T) + 1
    const fault = [makeScenario('feederFault', hour - 2 / 60, 4)] // two minutes either side
    const north = FLEET.filter((h) => h.zone === 'North').map((h) => h.id)
    const start = tToMs(hour) - 180_000
    run(start, 210, fault, (out) => {
      const t = out.pulse.T
      const flagged = north.filter((id) => out.readings[id].flagged)
      if (t > hour - 1.8 / 60 && t < hour + 1.95 / 60) expect(flagged, `at ${((t - hour) * 60).toFixed(2)} min`).toEqual(north)
      if (t > hour + 2.3 / 60) expect(flagged).toEqual([])
    })
  })

  it('reports an event already running when the page opens', () => {
    const out = []
    run(tToMs(T), 5, [makeScenario('meterTamper', T - 0.02, 6)], (o) => out.push(...o.raise))
    expect(out.map((a) => a.hh)).toContain('HH-08')
  })
})

describe('hourly detector', () => {
  it('uses a true median for even counts', () => {
    expect(median([4, 1, 3, 2])).toBe(2.5)
    expect(median([3, 1, 2])).toBe(2)
  })
  it('flags only the injected hour', () => {
    const series = Array.from({ length: 24 * 9 }, (_, t) => 10 + 4 * Math.sin((2 * Math.PI * t) / 24) + 0.2 * Math.sin(t * 7.3))
    series[24 * 8 + 5] *= 3
    expect(scoreHourly(series).filter((r) => r.anomaly).map((r) => r.index)).toEqual([24 * 8 + 5])
  })
  it('scores completed hours only', () => {
    expect(hourlyAnomaliesToday(null, T, []).every((r) => r.hour < splitT(T).hour)).toBe(true)
  })
  it('counts events, not samples', () => {
    expect(eventScores([0, 1, 1, 0, 0, 1, 0].map(Boolean), [0, 0, 1, 1, 0, 0, 0].map(Boolean))).toMatchObject({ precision: 0.5, recall: 1 })
  })
  it('meets its published quality on injected faults', () => {
    const live = streamDetectorScores()
    expect(live.events).toBe(75)
    expect(live.recall).toBeGreaterThan(0.75)
    expect(live.precision).toBeGreaterThan(0.95)
    expect(hourlyDetectorScores(dayOf(msToT(tToMs(T)))).recall).toBeGreaterThan(0.6)
  })
})
