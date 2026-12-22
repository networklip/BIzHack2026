import { describe, it, expect } from 'vitest'
import { backtest, fitHoltWinters, holtWinters, mape, seasonalNaive } from '../../src/ai/forecast'
import { kmeans, nameCentroid, pca2, silhouette } from '../../src/ai/cluster'
import { billEstimatorScores, clustering, forecastModel, forecastToday, K, scorecard } from '../../src/ai/models'
import { buildReport } from '../../src/ai/report'
import { bill } from '../../src/sim/selectors'
import { dayOf } from '../../src/sim/clock'
import { T } from './helpers'

const DAY = dayOf(T)
const wave = (n, noise = 0) => Array.from({ length: n }, (_, t) => 10 + 4 * Math.sin((2 * Math.PI * t) / 24) + 0.01 * t + noise * Math.sin(t * 7.3))

describe('forecasting', () => {
  it('Holt-Winters follows a clean daily pattern', () => {
    expect(mape(wave(264).slice(240), holtWinters(wave(240), { alpha: 0.3, beta: 0.05, gamma: 0.3 }).forecast)).toBeLessThan(3)
  })
  it('the parameter search is no worse than a fixed guess', () => {
    const s = wave(240, 0.5)
    const fixed = holtWinters(s, { alpha: 0.5, beta: 0.05, gamma: 0.5 })
    const sse = s.slice(48).reduce((a, v, k) => a + (v - fixed.fitted[k + 48]) ** 2, 0)
    expect(fitHoltWinters(s).sse).toBeLessThanOrEqual(sse + 1e-9)
  })
  it('has correct building blocks', () => {
    expect(seasonalNaive([1, 2, 3, 1, 2, 3], { period: 3, seasons: 2 }, 3)).toEqual([1, 2, 3])
    expect(mape([100, 200], [110, 180])).toBeCloseTo(10, 10)
    expect(backtest(wave(192), { days: 2 }).folds).toBe(2)
  })
  it('publishes the better of the two backtested models', () => {
    const f = forecastModel(DAY)
    expect(f.mape).toBe(Math.min(f.holtWintersMape, f.seasonalNaiveMape))
    expect(f.mape).toBeLessThan(10)
  })
  it('keeps observed and forecast hours apart', () => {
    const f = forecastToday(T, [])
    f.actual.forEach((v, h) => { if (h > f.nowHour) expect(v).toBeNull() })
    f.upcoming.forEach((v, h) => { if (h < f.nowHour) expect(v).toBeNull() })
  })
})

describe('clustering', () => {
  it('separates obvious groups', () => {
    const pts = [[0, 0], [0, 1], [1, 0], [10, 10], [10, 11], [11, 10]]
    const { labels } = kmeans(pts, 2)
    expect(new Set(labels.slice(0, 3)).size).toBe(1)
    expect(labels[0]).not.toBe(labels[3])
    expect(silhouette(pts, labels)).toBeGreaterThan(0.8)
  })
  it('names a morning peak and finds the main axis', () => {
    expect(nameCentroid([...Array.from({ length: 24 }, (_, h) => (h === 7 ? 4 : 0.85)), 2])).toBe('Morning peakers')
    expect(pca2(Array.from({ length: 10 }, (_, k) => [k, 2 * k, 0.01 * (k % 2)])).explained[0]).toBeGreaterThan(0.99)
  })
  it('uses every cluster on the fleet', () => {
    const c = clustering(DAY)
    expect(new Set(c.labels).size).toBe(K)
    expect(c.purity).toBeGreaterThan(0.6)
  })
})

describe('evidence', () => {
  it('every scorecard figure is a finite number', () => {
    const rows = scorecard(DAY)
    expect(rows).toHaveLength(5)
    rows.forEach((r) => { expect(Number.isFinite(r.score)).toBe(true); expect(r.metric).toMatch(/\d/) })
    expect(billEstimatorScores(DAY).maeRupees).toBeGreaterThan(0)
  })
  it('the report agrees with the household page', () => {
    const r = buildReport(5, T, [])
    expect(r.kpis.bill).toBe(bill(5))
    expect(r.months).toHaveLength(6)
    expect(r.week).toHaveLength(7)
    expect(r.summary).toContain('Kumar Family')
  })
})
