import { describe, it, expect } from 'vitest'
import { holtWinters, fitHoltWinters, seasonalNaive, mape, backtest } from './forecast'
import { createStreamDetector, scoreHourly, eventScores } from './anomaly'
import { kmeans, silhouette, nameCentroid } from './cluster'
import { forecastModel, forecastToday, streamDetectorScores, hourlyDetectorScores, clustering, billEstimatorScores, scorecard, hourlyAnomaliesToday, K } from './models'
import { msToT, splitT } from '../sim/clock'
import { makeScenario } from '../sim/scenarios'

const T = msToT(Date.UTC(2026, 10, 14, 9, 0, 0))
const DAY = splitT(T).day

const seasonal = (n, noise = 0) => Array.from({ length: n }, (_, t) => 10 + 4 * Math.sin((2 * Math.PI * t) / 24) + 0.01 * t + noise * Math.sin(t * 7.3))

describe('forecasting', () => {
  it('Holt-Winters tracks a clean seasonal series', () => {
    const s = seasonal(24 * 10)
    const actual = seasonal(24 * 11).slice(24 * 10)
    expect(mape(actual, holtWinters(s, { alpha: 0.3, beta: 0.05, gamma: 0.3 }).forecast)).toBeLessThan(3)
  })
  it('grid search is at least as good as a fixed choice', () => {
    const s = seasonal(24 * 10, 0.5)
    const fixed = holtWinters(s, { alpha: 0.5, beta: 0.05, gamma: 0.5 })
    const fit = fitHoltWinters(s)
    let sseFixed = 0
    for (let t = 48; t < s.length; t++) sseFixed += (s[t] - fixed.fitted[t]) ** 2
    expect(fit.sse).toBeLessThanOrEqual(sseFixed + 1e-9)
  })
  it('seasonal-naive repeats the last periods', () => {
    expect(seasonalNaive([1, 2, 3, 1, 2, 3], { period: 3, seasons: 2 }, 3)).toEqual([1, 2, 3])
  })
  it('mape is percentage error', () => {
    expect(mape([100, 200], [110, 180])).toBeCloseTo(10, 10)
  })
  it('backtest reports a finite MAPE for the fleet and picks the better model', () => {
    const f = forecastModel(DAY)
    expect(Number.isFinite(f.mape)).toBe(true)
    expect(f.mape).toBeLessThan(25)
    expect(f.mape).toBe(Math.min(f.holtWintersMape, f.seasonalNaiveMape))
    expect(backtest(seasonal(24 * 8), { days: 2 }).folds).toBe(2)
  })
  it('forecastToday never puts observed values after now', () => {
    const f = forecastToday(T, [])
    f.actual.forEach((v, h) => { if (h > f.nowHour) expect(v).toBeNull() })
    f.upcoming.forEach((v, h) => { if (h < f.nowHour) expect(v).toBeNull() })
  })
})

describe('anomaly detection', () => {
  it('stream detector raises on a spike and clears after it ends', () => {
    const det = createStreamDetector()
    const events = []
    for (let t = 0; t < 120; t++) {
      const v = (t >= 60 && t < 70 ? 2 : 1) * (1 + 0.01 * Math.sin(t * 1.7))
      const r = det.push(v, 1)
      if (r.event) events.push([t, r.event])
    }
    expect(events).toEqual([[61, 'raised'], [72, 'cleared']]) // confirmed on the 2nd reading
  })
  it('a sustained fault stays flagged rather than becoming normal', () => {
    const det = createStreamDetector({ window: 10 })
    for (let t = 0; t < 30; t++) det.push(1, 1)
    for (let t = 0; t < 100; t++) det.push(0.3, 1)
    expect(det.flagged).toBe(true)
  })
  it('event scoring counts spans', () => {
    const s = eventScores([0, 1, 1, 0, 0, 1, 0].map(Boolean), [0, 0, 1, 1, 0, 0, 0].map(Boolean))
    expect(s.precision).toBe(0.5)
    expect(s.recall).toBe(1)
  })
  it('hourly scoring flags an injected outlier only', () => {
    const series = seasonal(24 * 9, 0.2)
    series[24 * 8 + 5] *= 3
    const flagged = scoreHourly(series).filter((r) => r.anomaly).map((r) => r.index)
    expect(flagged).toEqual([24 * 8 + 5])
  })
  it('measured detector quality on simulator faults is high', () => {
    const s = streamDetectorScores()
    expect(s.events).toBe(75)
    expect(s.recall).toBeGreaterThan(0.75)
    expect(s.precision).toBeGreaterThan(0.75)
    const h = hourlyDetectorScores(DAY)
    expect(h.events).toBeGreaterThan(0)
    expect(h.recall).toBeGreaterThan(0.6)
  })
  it('hourly anomalies are only reported for completed hours', () => {
    const rows = hourlyAnomaliesToday(null, T, [])
    expect(rows.every((r) => r.hour < splitT(T).hour)).toBe(true)
  })
  it('a triggered scenario is detected by the live detector within a few ticks', () => {
    const det = createStreamDetector()
    for (let t = 0; t < 30; t++) det.push(1 + 0.02 * Math.sin(t), 1)
    let raisedAt = null
    for (let t = 0; t < 10 && raisedAt === null; t++) if (det.push(1.45, 1).event === 'raised') raisedAt = t
    expect(raisedAt).not.toBeNull()
    expect(raisedAt).toBeLessThanOrEqual(2)
    expect(makeScenario('heatwave', T).endT).toBeGreaterThan(T)
  })
})

describe('clustering', () => {
  it('k-means separates obvious groups and silhouette is high', () => {
    const pts = [[0, 0], [0, 1], [1, 0], [10, 10], [10, 11], [11, 10]]
    const { labels } = kmeans(pts, 2)
    expect(labels[0]).toBe(labels[1])
    expect(labels[0]).not.toBe(labels[3])
    expect(silhouette(pts, labels)).toBeGreaterThan(0.8)
  })
  it('names a morning-peaking centroid', () => {
    const shape = Array.from({ length: 24 }, (_, h) => (h === 7 ? 4 : 0.85))
    expect(nameCentroid([...shape, 2])).toBe('Morning peakers')
  })
  it('clusters the fleet into K groups with a computed silhouette', () => {
    const c = clustering(DAY)
    expect(new Set(c.labels).size).toBe(K)
    expect(c.silhouette).toBeGreaterThan(0)
    expect(c.silhouette).toBeLessThanOrEqual(1)
    expect(c.purity).toBeGreaterThan(0.6)
  })
})

describe('scorecard', () => {
  it('every figure is computed and finite', () => {
    const rows = scorecard(DAY)
    expect(rows).toHaveLength(5)
    rows.forEach((r) => {
      expect(Number.isFinite(r.score)).toBe(true)
      expect(r.metric).toMatch(/\d/)
    })
    expect(billEstimatorScores(DAY).maeRupees).toBeGreaterThan(0)
  })
})

describe('pca', () => {
  it('finds the dominant direction of a line of points', async () => {
    const { pca2 } = await import('./cluster')
    const pts = Array.from({ length: 10 }, (_, k) => [k, 2 * k, 0.01 * (k % 2)])
    const { explained } = pca2(pts)
    expect(explained[0]).toBeGreaterThan(0.99)
  })
})
