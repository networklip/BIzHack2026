/**
 * Demand forecasting, in the browser.
 *
 *  - Seasonal-naive: tomorrow's hour h = the mean of hour h over the last k days.
 *  - Holt-Winters (additive level + trend + 24h season), parameters picked by grid search
 *    on one-step-ahead error.
 *
 * Both are backtested on the fleet's own history (rolling origin: fit on days before d,
 * forecast all 24 hours of d) and the model with the lower MAPE is the one the dashboard
 * uses. The MAPE shown in the UI is that backtest number.
 */

export function mean(a) {
  return a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0
}

export function std(a) {
  if (a.length < 2) return 0
  const m = mean(a)
  return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1))
}

/** Mean absolute percentage error, skipping near-zero actuals. */
export function mape(actual, predicted) {
  let s = 0
  let n = 0
  for (let k = 0; k < actual.length; k++) {
    if (actual[k] == null || predicted[k] == null || Math.abs(actual[k]) < 1e-6) continue
    s += Math.abs((actual[k] - predicted[k]) / actual[k])
    n++
  }
  return n ? (s / n) * 100 : NaN
}

/** Forecast `horizon` steps as the mean of the same position over the last `seasons` periods. */
export function seasonalNaive(series, { period = 24, seasons = 7 } = {}, horizon = period) {
  const out = []
  for (let k = 0; k < horizon; k++) {
    const vals = []
    for (let s = 1; s <= seasons; s++) {
      const idx = series.length + k - s * period
      if (idx >= 0 && idx < series.length) vals.push(series[idx])
    }
    out.push(vals.length ? mean(vals) : series[series.length - 1] ?? 0)
  }
  return out
}

/**
 * Additive Holt-Winters. Returns one-step fitted values (aligned to `series`), the final
 * state and a `horizon`-step forecast.
 */
export function holtWinters(series, { period = 24, alpha = 0.3, beta = 0.01, gamma = 0.2 } = {}, horizon = period) {
  if (series.length < 2 * period) throw new Error('Holt-Winters needs at least two seasons of data')
  const first = series.slice(0, period)
  const second = series.slice(period, 2 * period)
  let level = mean(first)
  let trendV = (mean(second) - mean(first)) / period
  const season = first.map((v) => v - level)
  const fitted = new Array(series.length).fill(null)

  for (let t = 0; t < series.length; t++) {
    const s = season[t % period]
    if (t >= period) fitted[t] = level + trendV + s
    const y = series[t]
    const prevLevel = level
    level = alpha * (y - s) + (1 - alpha) * (level + trendV)
    trendV = beta * (level - prevLevel) + (1 - beta) * trendV
    season[t % period] = gamma * (y - level) + (1 - gamma) * s
  }

  const forecast = Array.from({ length: horizon }, (_, k) => Math.max(0, level + (k + 1) * trendV + season[(series.length + k) % period]))
  const residuals = series.map((y, t) => (fitted[t] == null ? null : y - fitted[t])).filter((r) => r != null)
  return { fitted, forecast, sigma: std(residuals), params: { alpha, beta, gamma } }
}

const GRID = { alpha: [0.1, 0.2, 0.35, 0.5], beta: [0, 0.01, 0.05], gamma: [0.05, 0.15, 0.3, 0.5] }

/** Holt-Winters with parameters chosen by grid search on one-step SSE over the series. */
export function fitHoltWinters(series, { period = 24 } = {}, horizon = period) {
  let best = null
  for (const alpha of GRID.alpha) for (const beta of GRID.beta) for (const gamma of GRID.gamma) {
    const fit = holtWinters(series, { period, alpha, beta, gamma }, horizon)
    let sse = 0
    for (let t = 2 * period; t < series.length; t++) sse += (series[t] - fit.fitted[t]) ** 2
    if (!best || sse < best.sse) best = { ...fit, sse }
  }
  return best
}

/**
 * Rolling-origin backtest over a daily-seasonal series. For each of the last `days` whole
 * days, fit on everything before it and forecast its 24 hours.
 */
export function backtest(series, { period = 24, days = 3 } = {}) {
  const totalDays = Math.floor(series.length / period)
  const results = { seasonalNaive: [], holtWinters: [], peakHit: [], days: [] }
  for (let d = totalDays - days; d < totalDays; d++) {
    const train = series.slice(0, d * period)
    const actual = series.slice(d * period, (d + 1) * period)
    if (train.length < 3 * period) continue
    const sn = seasonalNaive(train, { period, seasons: 7 })
    const hw = fitHoltWinters(train, { period }).forecast
    results.seasonalNaive.push(mape(actual, sn))
    results.holtWinters.push(mape(actual, hw))
    const peakActual = actual.indexOf(Math.max(...actual))
    const best = mape(actual, hw) <= mape(actual, sn) ? hw : sn
    const peakPred = best.indexOf(Math.max(...best))
    results.peakHit.push(Math.abs(peakActual - peakPred) <= 1 ? 1 : 0)
    results.days.push(d)
  }
  const snMape = mean(results.seasonalNaive)
  const hwMape = mean(results.holtWinters)
  return {
    seasonalNaiveMape: snMape,
    holtWintersMape: hwMape,
    chosen: hwMape <= snMape ? 'holtWinters' : 'seasonalNaive',
    mape: Math.min(snMape, hwMape),
    peakHourAccuracy: mean(results.peakHit),
    folds: results.days.length,
  }
}
