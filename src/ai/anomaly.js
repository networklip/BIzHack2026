/**
 * Anomaly detection, in the browser.
 *
 * Streaming (live feed): each reading becomes a residual ratio r = reading / expected − 1.
 * A rolling window of recent *normal* residuals gives a mean and spread; a reading is
 * anomalous when its z-score exceeds the threshold and it is materially off (|Δr| ≥ minRel).
 * Flagged readings are kept out of the window, so a sustained fault stays flagged instead of
 * becoming the new normal, and the flag clears only after `clearTicks` normal readings.
 *
 * `expected` steps at every hour, and the residual level steps a little with it. The caller
 * passes a `context` (the hour index); when it changes, the detector takes a few readings to
 * see how far the level moved. Up to `maxDrift` it is ordinary drift and the baseline moves
 * with it; beyond that it is a fault that began on the hour. In the simulated fleet ordinary
 * hourly steps stay under 0.43 and faults start at 0.76 (|ln| of the level ratio).
 *
 * Hourly (history): each observed hour is compared with the median of the same hour on
 * earlier days of the same type; residuals are scored with a robust (median/MAD) z-score.
 */
import { mean, std } from './forecast'

const median3 = ([a, b, c]) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), c))
const logDist = (a, b) => Math.abs(Math.log(Math.max(a, 1e-3) / Math.max(b, 1e-3)))

export function createStreamDetector({ window = 30, zThreshold = 3.5, minRel = 0.2, confirmTicks = 2, clearTicks = 3, minSigma = 0.02, maxDrift = 0.55 } = {}) {
  let buf = []
  let flagged = false
  let calm = 0
  let streak = 0
  let faultLevel = 1 // reading / expected while flagged
  let context
  let settling = null // first readings after a context change

  const rebase = (factor) => { buf = buf.map((r) => (1 + r) * factor - 1) }

  /** Decide what a new hour's level means. Returns the event it causes, if any. */
  function settle(levels) {
    const level = median3(levels)
    const normal = buf.length ? 1 + mean(buf) : 1
    calm = 0
    streak = 0
    if (!buf.length) buf = levels.map((l) => (l / level) * (logDist(level, 1) < maxDrift ? level : 1) - 1)
    if (!flagged) {
      if (logDist(level, normal) >= maxDrift) { flagged = true; faultLevel = level; return 'raised' }
      rebase(level / (1 + mean(buf)))
      return null
    }
    if (logDist(level, normal) < logDist(level, faultLevel)) {
      flagged = false
      rebase(level / normal)
      return 'cleared'
    }
    // Still faulty: carry the ordinary drift over to the normal level too.
    if (logDist(level, faultLevel) < maxDrift) rebase(level / faultLevel)
    faultLevel = level
    return null
  }

  return {
    get flagged() { return flagged },
    /**
     * Feed one reading. Returns { r, z, flagged, event: 'raised' | 'cleared' | null, baseline }.
     * A flag needs `confirmTicks` anomalous readings in a row, so a single telemetry glitch
     * doesn't raise an alert.
     */
    push(value, expected, ctx) {
      const r = expected > 1e-6 ? value / expected - 1 : 0
      if (ctx !== context) { context = ctx; settling = [] }
      let event = null
      if (settling) {
        settling.push(1 + r)
        if (settling.length === 3) { event = settle(settling); settling = null }
        const base = buf.length ? mean(buf) : 0
        return { r, z: flagged ? (r - base) / Math.max(minSigma, std(buf)) : 0, flagged, event, baseline: base }
      }
      const m = buf.length ? mean(buf) : 0
      const s = Math.max(minSigma, buf.length > 2 ? std(buf) : minSigma)
      const z = (r - m) / s
      const anomalous = buf.length >= 8 && Math.abs(z) > zThreshold && Math.abs(r - m) >= minRel
      if (anomalous) {
        calm = 0
        streak++
        if (!flagged && streak >= confirmTicks) { flagged = true; faultLevel = 1 + r; event = 'raised' }
        else if (flagged) faultLevel += (1 + r - faultLevel) * 0.2
      } else {
        streak = 0
        buf.push(r)
        if (buf.length > window) buf.shift()
        if (flagged && ++calm >= clearTicks) { flagged = false; calm = 0; event = 'cleared' }
      }
      // baseline = the recent normal residual; reading / (expected × (1 + baseline)) is the jump.
      return { r, z, flagged, event, baseline: m }
    },
  }
}

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/** Robust z-scores (median / 1.4826·MAD). */
export function robustZ(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const med = sorted[Math.floor(sorted.length / 2)]
  const dev = values.map((v) => Math.abs(v - med)).sort((a, b) => a - b)
  const mad = dev[Math.floor(dev.length / 2)] * 1.4826 || 1e-6
  return values.map((v) => (v - med) / mad)
}

/**
 * Score hourly observations against the same hour of the previous `lookbackDays` days.
 * `series` is a flat hourly array starting at midnight; only indices ≥ lookbackDays·24 are scored.
 * Returns [{ index, value, expected, ratio, z, anomaly }].
 */
export function scoreHourly(series, { lookbackDays = 7, zThreshold = 4, minRel = 0.45, dayType } = {}) {
  const start = lookbackDays * 24
  const rows = []
  for (let t = start; t < series.length; t++) {
    // With `dayType(dayIndex)`, compare only with past days of the same type (weekday vs
    // weekend), so a household that is busier on Saturdays isn't flagged every Saturday.
    const d0 = Math.floor(t / 24)
    let past = []
    for (let d = 1; d <= lookbackDays; d++) {
      if (!dayType || dayType(d0 - d) === dayType(d0)) past.push(series[t - d * 24])
    }
    if (past.length < 2) past = Array.from({ length: lookbackDays }, (_, d) => series[t - (d + 1) * 24])
    // Median, so a fault in one of the reference days doesn't distort the baseline.
    const expected = median(past)
    rows.push({ index: t, value: series[t], expected, ratio: expected > 1e-6 ? series[t] / expected - 1 : 0 })
  }
  const z = robustZ(rows.map((r) => r.ratio))
  return rows.map((r, k) => ({ ...r, z: z[k], anomaly: Math.abs(z[k]) > zThreshold && Math.abs(r.ratio) >= minRel }))
}

/** Event-level precision / recall for flagged spans against labelled fault spans. */
export function eventScores(flags, labels) {
  const spans = (arr) => {
    const out = []
    let start = -1
    arr.forEach((v, k) => {
      if (v && start < 0) start = k
      if (!v && start >= 0) { out.push([start, k]); start = -1 }
    })
    if (start >= 0) out.push([start, arr.length])
    return out
  }
  const overlaps = (a, b) => a[0] < b[1] && b[0] < a[1]
  const predicted = spans(flags)
  const actual = spans(labels)
  const tp = predicted.filter((p) => actual.some((a) => overlaps(p, a))).length
  const found = actual.filter((a) => predicted.some((p) => overlaps(p, a)))
  const latencies = found.map((a) => {
    const p = predicted.find((q) => overlaps(q, a))
    return Math.max(0, p[0] - a[0])
  })
  const precision = predicted.length ? tp / predicted.length : 1
  const recall = actual.length ? found.length / actual.length : 1
  return {
    precision,
    recall,
    f1: precision + recall ? (2 * precision * recall) / (precision + recall) : 0,
    events: actual.length,
    flagged: predicted.length,
    meanLatency: latencies.length ? mean(latencies) : null,
  }
}
