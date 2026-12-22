/**
 * The live engine: every TICK_MS it samples all 15 meters from the fleet model at "now",
 * runs the streaming anomaly detector on each, raises / auto-resolves alerts, and publishes
 * one consistent snapshot (clock, readings, consumed-today, stress) to the store.
 *
 * Totals are integrated from the model, never from the noisy readings, so they only grow.
 */
import { FLEET, N, rateAt } from './fleet'
import { msToT, splitT } from './clock'
import { consumedToday, stressAt, drawAt } from './selectors'
import { activeScenarios, SCENARIO_TYPES } from './scenarios'
import { householdExpected } from '../ai/models'
import { createStreamDetector } from '../ai/anomaly'

export const TICK_MS = 2000
export const READINGS_KEPT = 60
const WARMUP_TICKS = 20

let detectors = null
let gridAlert = false

const noise = () => {
  // Normal(0, 0.03) from two uniforms; live meter noise isn't meant to be reproducible.
  const u = Math.max(Math.random(), 1e-9)
  return 0.03 * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random())
}

function expectedKw(i, T) {
  const { day, hour } = splitT(T)
  return householdExpected(i, day)[hour]
}

function sample(i, T, scenarios) {
  const kw = rateAt(i, T, scenarios) * (1 + noise())
  return { kw, expected: expectedKw(i, T), hourIndex: Math.floor(T) }
}

function describe(i, reading, scenarios, T) {
  const hh = FLEET[i]
  // Compare with the meter's recent normal level, not the usual-day expectation, so a
  // quiet Sunday doesn't turn a surge into a "drop".
  const normal = reading.expected * (1 + reading.baseline)
  const ratio = reading.kw / Math.max(normal, 1e-6)
  const cause = activeScenarios(scenarios, T).filter((s) => SCENARIO_TYPES[s.type].multiplier(hh) !== 1).map((s) => SCENARIO_TYPES[s.type].label)
  const message = ratio >= 1
    ? `Draw ${ratio.toFixed(1)}× its recent level — ${reading.kw.toFixed(1)} kW vs ${normal.toFixed(1)} kW`
    : `Draw fell to ${Math.round(ratio * 100)}% of its recent level — ${reading.kw.toFixed(1)} kW vs ${normal.toFixed(1)} kW`
  return {
    key: `${hh.id}:ANOMALY`,
    hh: hh.id,
    type: ratio < 0.5 ? 'OUTAGE' : 'ANOMALY',
    severity: Math.abs(ratio - 1) >= 0.6 ? 'critical' : 'warning',
    message,
    detail: cause.length ? `During scenario: ${cause.join(', ')}` : 'Well outside the meter’s recent band on consecutive readings',
    reading: { kw: reading.kw, expected: normal },
  }
}

/**
 * Build per-meter detectors and feed them the ~40 s before now so they're ready at once.
 * Warm-up uses unperturbed readings, so a scenario that is still running after a reload is
 * detected on the first live ticks instead of being learned as the new normal.
 */
export function warmUp(nowMs) {
  detectors = Array.from({ length: N }, () => createStreamDetector())
  for (let k = WARMUP_TICKS; k > 0; k--) {
    const T = msToT(nowMs - k * TICK_MS)
    for (let i = 0; i < N; i++) {
      const r = sample(i, T, [])
      detectors[i].push(r.kw, r.expected, r.hourIndex)
    }
  }
}

/**
 * One tick. Pure apart from detector state and Math.random noise: takes the store's state,
 * returns the snapshot plus the alert actions to apply.
 */
export function tick(nowMs, scenarios) {
  const first = !detectors
  if (first) warmUp(nowMs)
  const T = msToT(nowMs)
  const readings = {}
  const raise = []
  const clear = []
  for (let i = 0; i < N; i++) {
    const r = sample(i, T, scenarios)
    const wasFlagged = detectors[i].flagged
    const out = detectors[i].push(r.kw, r.expected, r.hourIndex)
    // expected = the meter's recent normal level (usual-day expectation × learned offset)
    readings[FLEET[i].id] = { t: nowMs, kw: r.kw, expected: r.expected * (1 + out.baseline), r: out.r, z: out.z, flagged: out.flagged }
    // A fault already under way when the page opens is found during warm-up: report it now.
    if (out.event === 'raised' || (first && wasFlagged && out.flagged)) raise.push(describe(i, { ...r, baseline: out.baseline }, scenarios, T))
    if (out.event === 'cleared') clear.push(`${FLEET[i].id}:ANOMALY`)
  }

  const stress = stressAt(T, scenarios)
  if (stress >= 90 && !gridAlert) {
    gridAlert = true
    raise.push({ key: 'ALL:GRID', hh: 'ALL', type: 'GRID', severity: 'critical', message: `Grid at ${Math.round(stress)}% of feeder capacity`, detail: 'Fleet draw above the 90% critical line' })
  } else if (stress < 85 && gridAlert) {
    gridAlert = false
    clear.push('ALL:GRID')
  }

  // Alert keys whose condition holds right now. On the first tick after a load, open
  // detector alerts not in this set are resolved: their condition ended while the page was closed.
  const active = new Set(Object.entries(readings).filter(([, r]) => r.flagged).map(([id]) => `${id}:ANOMALY`))
  if (gridAlert) active.add('ALL:GRID')

  return {
    first,
    active,
    clockMs: nowMs,
    readings,
    pulse: { T, consumedToday: consumedToday(null, T, scenarios), stress, drawKw: drawAt(null, T, scenarios) },
    raise,
    clear,
  }
}

export function resetEngine() {
  detectors = null
  gridAlert = false
}
