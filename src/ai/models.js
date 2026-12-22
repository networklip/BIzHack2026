/**
 * The five AI capabilities, computed from the simulated fleet's own history.
 * Every figure on the Analytics scorecard comes from a function in this file
 * (covered by models.test.js). Results are memoised per hour or per day.
 */
import { FLEET, N, dayRow, faultAt } from '../sim/fleet'
import { actualsUpTo, rateFor, isPeakHour, TOD_SURCHARGE } from '../sim/selectors'
import { splitT, dayOfWeek } from '../sim/clock'
import { SCENARIO_TYPES } from '../sim/scenarios'
import { mulberry32 } from '../sim/random'
import { backtest, fitHoltWinters, seasonalNaive, mean, mape } from './forecast'
import { createStreamDetector, scoreHourly, eventScores, median } from './anomaly'
import { kmeans, silhouette, nameCentroid, purity } from './cluster'

const memo = new Map()
function remember(key, fn) {
  if (!memo.has(key)) {
    if (memo.size > 200) memo.clear()
    memo.set(key, fn())
  }
  return memo.get(key)
}

export const HISTORY_DAYS = 14

/** Hourly kWh for household i (or the fleet, i = null) over whole days [day − days, day). */
export function historySeries(i, day, days = HISTORY_DAYS) {
  return remember(`hist:${i}:${day}:${days}`, () => {
    const out = []
    for (let d = day - days; d < day; d++) {
      const rows = i === null ? Array.from({ length: N }, (_, k) => dayRow(k, d)) : [dayRow(i, d)]
      for (let h = 0; h < 24; h++) out.push(rows.reduce((s, r) => s + r[h], 0))
    }
    return out
  })
}

// ─── 1. Demand forecasting ─────────────────────────────────────────────────────

/** Model selection by backtest, and the day-ahead forecast made at midnight. */
export function forecastModel(day) {
  return remember(`fm:${day}`, () => {
    const series = historySeries(null, day)
    const bt = backtest(series, { days: 3 })
    const hw = fitHoltWinters(series)
    const dayAhead = bt.chosen === 'holtWinters' ? hw.forecast : seasonalNaive(series, { seasons: 7 })
    return { ...bt, dayAhead, sigma: hw.sigma, params: hw.params }
  })
}

/**
 * Fleet forecast as seen at time T: observed actuals up to now, the midnight day-ahead
 * forecast for all 24 hours (for comparison), and an intraday re-forecast for the hours
 * still to come, refitted each hour on everything observed so far.
 */
export function forecastToday(T, scenarios) {
  const { day, hour } = splitT(T)
  const model = forecastModel(day)
  const intraday = remember(`intra:${day}:${hour}:${scenarioKey(scenarios)}`, () => {
    const done = actualsUpTo(null, T, scenarios).slice(0, hour)
    if (model.chosen !== 'holtWinters' || hour === 0) return model.dayAhead
    const fit = fitHoltWinters([...historySeries(null, day), ...done], {}, 24 - hour)
    return [...new Array(hour).fill(null), ...fit.forecast]
  })
  const band = 2 * model.sigma
  return {
    actual: actualsUpTo(null, T, scenarios),
    dayAhead: model.dayAhead,
    upcoming: intraday.map((v, h) => (h >= hour ? v : null)),
    upper: model.dayAhead.map((v) => v + band),
    lower: model.dayAhead.map((v) => Math.max(0, v - band)),
    nowHour: hour,
    model: model.chosen,
    mape: model.mape,
    sigma: model.sigma,
  }
}

/** Day-type classifier for a series whose index 0 is `firstDay`: weekend vs weekday. */
const weekendOf = (firstDay) => (d) => (dayOfWeek(firstDay + d) >= 5 ? 1 : 0)

/**
 * Expected kWh for each hour of `day` for one household: the median of that hour over the
 * last two weeks' days of the same type (weekday or weekend), so an office isn't "low" every
 * Sunday and one past fault doesn't bend the expectation.
 */
export function householdExpected(i, day) {
  return remember(`hexp:${i}:${day}`, () => {
    const type = weekendOf(0)
    const series = historySeries(i, day)
    const days = Array.from({ length: HISTORY_DAYS }, (_, k) => k).filter((k) => type(day - HISTORY_DAYS + k) === type(day))
    return Array.from({ length: 24 }, (_, h) => median(days.map((k) => series[k * 24 + h])))
  })
}

// Ending a scenario early changes what happened, so the window's end is part of the key.
const scenarioKey = (s) => (s || []).map((x) => `${x.id}@${x.endT.toFixed(4)}`).join(',')

// ─── 2. Anomaly detection ──────────────────────────────────────────────────────

/** Today's completed hours for household i (or fleet), scored against recent days of the same kind. Observed only. */
export function hourlyAnomaliesToday(i, T, scenarios) {
  const { day, hour } = splitT(T)
  return remember(`hanom:${i}:${day}:${hour}:${scenarioKey(scenarios)}`, () => {
    const today = actualsUpTo(i, T, scenarios).slice(0, hour)
    const series = [...historySeries(i, day, HISTORY_DAYS), ...today]
    return scoreHourly(series, { lookbackDays: HISTORY_DAYS, dayType: weekendOf(day - HISTORY_DAYS) })
      .filter((r) => r.index >= HISTORY_DAYS * 24)
      .map((r) => ({ ...r, hour: r.index - HISTORY_DAYS * 24 }))
  })
}

/** Hours flagged on whole days [day − days, day) for household i, newest first. */
export function hourlyAnomaliesRecent(i, day, days = HISTORY_DAYS) {
  return remember(`hrec:${i}:${day}:${days}`, () => {
    const firstDay = day - days - HISTORY_DAYS
    return scoreHourly(historySeries(i, day, days + HISTORY_DAYS), { lookbackDays: HISTORY_DAYS, dayType: weekendOf(firstDay) })
      .filter((r) => r.anomaly)
      .map((r) => ({ ...r, day: firstDay + Math.floor(r.index / 24), hour: r.index % 24 }))
      .reverse()
  })
}

/** Hourly detector vs injected faults over the last 60 days of every meter. */
export function hourlyDetectorScores(day, days = 60) {
  return remember(`hds:${day}:${days}`, () => {
    const flags = []
    const labels = []
    for (let i = 0; i < N; i++) {
      const series = historySeries(i, day, days)
      const scored = scoreHourly(series, { lookbackDays: HISTORY_DAYS, dayType: weekendOf(day - days) })
      scored.forEach((r) => {
        const d = day - days + Math.floor(r.index / 24)
        flags.push(r.anomaly)
        labels.push(Boolean(faultAt(i, d, r.index % 24)))
      })
      flags.push(false); labels.push(false) // separator so spans don't join across meters
    }
    return eventScores(flags, labels)
  })
}

/**
 * Streaming detector vs the simulator's own fault signatures: for every meter, a 40-minute
 * synthetic feed (2 s ticks, ±3% noise, an hour-boundary level shift, and the occasional
 * single-reading telemetry glitch of ±25%) with one injected spike, dropout, tamper,
 * heatwave step and a mild 1.15× surge at known positions. Glitches are not faults, so
 * flagging one costs precision; the mild surge is a genuine fault that is hard to see.
 */
export function streamDetectorScores(seed = 2026) {
  return remember(`sds:${seed}`, () => {
    const rnd = mulberry32(seed)
    const normal = () => Math.sqrt(-2 * Math.log(Math.max(rnd(), 1e-9))) * Math.cos(2 * Math.PI * rnd())
    const kinds = [2.1, 0.15, SCENARIO_TYPES.meterTamper.multiplier(FLEET[7]), SCENARIO_TYPES.heatwave.multiplier(FLEET[0]), 1.15]
    const flags = []
    const labels = []
    for (let i = 0; i < N; i++) {
      const det = createStreamDetector()
      const ticks = 1400
      const events = kinds.map((m, k) => ({ start: 120 + k * 250 + Math.floor(rnd() * 40), len: 30 + Math.floor(rnd() * 40), m }))
      for (let t = 0; t < ticks; t++) {
        const level = t < 600 ? 1.05 : 0.95 // the hour changed: expected and actual drift apart a little
        const ev = events.find((e) => t >= e.start && t < e.start + e.len)
        const glitch = rnd() < 0.004 ? (rnd() < 0.5 ? 1.25 : 0.75) : 1
        const value = level * (1 + 0.03 * normal()) * (ev ? ev.m : 1) * glitch
        flags.push(det.push(value, 1, t < 600 ? 0 : 1).flagged)
        labels.push(Boolean(ev))
      }
      flags.push(false); labels.push(false)
    }
    const s = eventScores(flags, labels)
    return { ...s, meanLatencySeconds: s.meanLatency == null ? null : s.meanLatency * 2 }
  })
}

// ─── 3. Behaviour clustering ───────────────────────────────────────────────────

export const K = 5

/** Features per meter: normalised mean daily shape (24) + 2 × weekend/weekday ratio. */
export function clusterFeatures(day) {
  return remember(`cf:${day}`, () => FLEET.map((_hh, i) => {
    const series = historySeries(i, day)
    const shape = Array.from({ length: 24 }, (_, h) => mean(Array.from({ length: HISTORY_DAYS }, (_, d) => series[d * 24 + h])))
    const m = mean(shape) || 1
    const totals = Array.from({ length: HISTORY_DAYS }, (_, d) => series.slice(d * 24, d * 24 + 24).reduce((a, b) => a + b, 0))
    const dows = Array.from({ length: HISTORY_DAYS }, (_, d) => dayOfWeek(day - HISTORY_DAYS + d))
    const weekend = mean(totals.filter((_, d) => dows[d] >= 5))
    const weekday = mean(totals.filter((_, d) => dows[d] < 5))
    return [...shape.map((v) => v / m), 2 * (weekend / (weekday || 1))]
  }))
}

export function clustering(day) {
  return remember(`cl:${day}`, () => {
    const points = clusterFeatures(day)
    const { labels, centroids } = kmeans(points, K, { seed: 11 })
    const names = centroids.map(nameCentroid)
    // Two clusters can earn the same name; number them so the legend stays unambiguous.
    const seen = {}
    const unique = names.map((n) => (names.filter((x) => x === n).length > 1 ? `${n} ${(seen[n] = (seen[n] || 0) + 1)}` : n))
    return {
      labels,
      names: unique,
      centroids,
      points,
      silhouette: silhouette(points, labels),
      purity: purity(labels, FLEET.map((h) => h.segment)),
      sizes: unique.map((_, c) => labels.filter((l) => l === c).length),
    }
  })
}

export function clusterOf(i, day) {
  const c = clustering(day)
  return { index: c.labels[i], name: c.names[c.labels[i]] }
}

// ─── 4. Peak-load prediction ───────────────────────────────────────────────────

export function peakForecast(T, scenarios) {
  const f = forecastToday(T, scenarios)
  const curve = f.dayAhead.map((v, h) => (h < f.nowHour ? f.actual[h] : f.upcoming[h] ?? v))
  const peakHour = curve.indexOf(Math.max(...curve))
  return { peakHour, peakKwh: curve[peakHour], hitRate: forecastModel(splitT(T).day).peakHourAccuracy }
}

// ─── 5. Bill estimation ────────────────────────────────────────────────────────

function observedBill(i, fromDay, toDay) {
  const rate = rateFor(FLEET[i].tariff)
  let rupees = 0
  for (let d = fromDay; d < toDay; d++) {
    const row = dayRow(i, d)
    for (let h = 0; h < 24; h++) rupees += row[h] * rate * (isPeakHour(h) ? 1 + TOD_SURCHARGE : 1)
  }
  return rupees
}

/** Backtest: predict each meter's last-7-day bill from the 7 days before, compare with actual. */
export function billEstimatorScores(day) {
  return remember(`bill:${day}`, () => {
    const rows = FLEET.map((_hh, i) => {
      const predicted = observedBill(i, day - 14, day - 7)
      const actual = observedBill(i, day - 7, day)
      return { predicted, actual, error: Math.abs(predicted - actual) }
    })
    return {
      maeRupees: mean(rows.map((r) => r.error)),
      mape: mape(rows.map((r) => r.actual), rows.map((r) => r.predicted)),
      rows,
    }
  })
}

// ─── Scorecard ─────────────────────────────────────────────────────────────────

export function scorecard(day) {
  const f = forecastModel(day)
  const stream = streamDetectorScores()
  const hourly = hourlyDetectorScores(day)
  const cl = clustering(day)
  const billS = billEstimatorScores(day)
  return [
    { key: 'forecast', name: 'Demand forecasting', method: `${f.chosen === 'holtWinters' ? 'Holt-Winters' : 'Seasonal-naive'} (picked by backtest)`, metric: `MAPE ${f.mape.toFixed(1)}%`, score: Math.max(0, 100 - f.mape), detail: `${f.folds}-day rolling backtest · Holt-Winters ${f.holtWintersMape.toFixed(1)}% vs seasonal-naive ${f.seasonalNaiveMape.toFixed(1)}%` },
    { key: 'anomaly', name: 'Anomaly detection', method: 'Rolling z-score on the live feed', metric: `F1 ${stream.f1.toFixed(2)}`, score: stream.f1 * 100, detail: `precision ${stream.precision.toFixed(2)} · recall ${stream.recall.toFixed(2)} over ${stream.events} injected faults · hourly detector recall ${hourly.recall.toFixed(2)} on ${hourly.events} history faults` },
    { key: 'cluster', name: 'Behaviour clustering', method: `k-means, k = ${K}`, metric: `Silhouette ${cl.silhouette.toFixed(2)}`, score: Math.max(0, cl.silhouette) * 100, detail: `${Math.round(cl.purity * 100)}% agreement with the behaviour each meter was simulated with` },
    { key: 'peak', name: 'Peak-load prediction', method: 'Peak of the chosen forecast', metric: `Peak hit ${Math.round(f.peakHourAccuracy * 100)}%`, score: f.peakHourAccuracy * 100, detail: `share of backtest days where the predicted peak hour was within ±1 h` },
    { key: 'bill', name: 'Bill estimation', method: 'Last-week ToD bill as next-week estimate', metric: `MAE ₹${Math.round(billS.maeRupees)}`, score: Math.max(0, 100 - billS.mape), detail: `weekly bills, ${N} meters · MAPE ${billS.mape.toFixed(1)}%` },
  ]
}

