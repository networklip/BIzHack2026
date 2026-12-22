import { mergeSettings } from './uiSlice'
import { alertTime } from './alertSlice'
import { DEFAULT_KPIS, toFiniteNumber } from '../utils/normalize'
import { makeScenario, isActive, SCENARIO_TYPES } from '../sim/scenarios'
import { msToT, splitT } from '../sim/clock'
import { FLEET } from '../sim/fleet'
import { householdExpected } from '../ai/models'
import { READINGS_KEPT } from '../sim/engine'
import { toCsv, downloadBlob } from '../utils/csv'

/** Check a socket frame and give it the fields pages read. Null when it can't be used. */
export function normalizeFrame(frame, nowMs = Date.now()) {
  const id = Number(frame?.household_id)
  const kw = toFiniteNumber(frame?.kw ?? frame?.kwh, NaN)
  if (!Number.isInteger(id) || id < 1 || id > FLEET.length || !(kw >= 0)) return null
  const parsed = Date.parse(frame.timestamp)
  const t = Number.isFinite(parsed) ? parsed : nowMs
  const { day, hour } = splitT(msToT(t))
  const flagged = Boolean(frame.is_anomaly)
  return { household_id: id, t, kw, kwh: kw, expected: toFiniteNumber(frame.expected, householdExpected(id - 1, day)[hour]), z: toFiniteNumber(frame.z), r: 0, flagged, is_anomaly: flagged, timestamp: new Date(t).toISOString() }
}

export const createDataSlice = (set, get) => ({
  // KPIs
  kpis: DEFAULT_KPIS,

  // Live data feed. dataSource is 'simulated' (the on-device engine) or 'live' (an opt-in
  // backend socket) — the UI labels these honestly. Readings are keyed by household number.
  liveReadings: {},
  gridPulse: null,
  clockMs: Date.now(),
  dataSource: 'connecting',

  /** Apply one engine tick: clock, per-meter readings and the fleet snapshot, in one update. */
  applyTick: (out, { replaceReadings = true } = {}) =>
    set((s) => {
      let liveReadings = s.liveReadings
      if (replaceReadings) {
        liveReadings = { ...s.liveReadings }
        Object.entries(out.readings).forEach(([id, r]) => {
          const n = parseInt(id.slice(3), 10)
          const entry = { ...r, household_id: n, kwh: r.kw, timestamp: new Date(r.t).toISOString(), is_anomaly: r.flagged }
          liveReadings[n] = [...(liveReadings[n] || []).slice(-(READINGS_KEPT - 1)), entry]
        })
      }
      const p = out.pulse
      return {
        clockMs: out.clockMs,
        liveReadings,
        gridPulse: p,
        kpis: { ...s.kpis, total_kwh: Math.round(p.consumedToday * 10) / 10, grid_stress: Math.round(Math.min(100, p.stress) * 10) / 10 },
      }
    }),

  /** A frame from the opt-in backend socket, checked and given the same shape as engine readings. */
  addLiveReading: (frame) => {
    const reading = normalizeFrame(frame)
    if (!reading) return
    set((s) => {
      const hid = reading.household_id
      return { liveReadings: { ...s.liveReadings, [hid]: [...(s.liveReadings[hid] || []).slice(-(READINGS_KEPT - 1)), reading] } }
    })
  },

  setDataSource: (source) => set({ dataSource: source }),

  // Demo scenarios (persisted for 36 h so totals that included one don't drop after a reload).
  scenarios: [],
  /** Start a scenario. One of each type runs at a time; returns null for an unknown type. */
  triggerScenario: (type) => {
    if (!Object.hasOwn(SCENARIO_TYPES, type)) return null
    const nowT = msToT(Date.now())
    const running = get().scenarios.find((x) => x.type === type && isActive(x, nowT))
    if (running) return running
    const s = makeScenario(type, nowT)
    set((st) => ({ scenarios: [...st.scenarios.filter((x) => x.endT > s.startT - 36), s] }))
    return s
  },
  endScenario: (id) =>
    set((st) => {
      const nowT = msToT(Date.now())
      return { scenarios: st.scenarios.map((x) => (x.id === id && x.endT > nowT ? { ...x, endT: nowT } : x)) }
    }),

  // Export — honours the Profile → Data & Export settings. Returns the number of
  // rows written; with none, no file is downloaded.
  exportData: (formatOverride) => {
    const settings = mergeSettings(get().settings)
    const format = formatOverride || settings.export.format
    const cutoff = Date.now() - settings.export.dateRange * 24 * 3600 * 1000
    const rows = get().alerts.filter((a) => {
      const created = Date.parse(a.createdAt)
      if (Number.isFinite(created) && created < cutoff) return false
      if (!settings.export.includeAnomalies && a.type === 'ANOMALY') return false
      return true
    })
    if (!rows.length) return 0 // an empty file helps nobody; callers say so instead
    const stamp = new Date().toISOString().split('T')[0]
    const base = `${(settings.export.brandingName || 'GridPulse').replace(/[^\w-]+/g, '_')}_Alerts_${stamp}`

    if (format === 'json') {
      const payload = {
        generatedAt: new Date().toISOString(),
        source: get().dataSource,
        rangeDays: settings.export.dateRange,
        includeAnomalies: settings.export.includeAnomalies,
        alerts: rows,
      }
      downloadBlob(JSON.stringify(payload, null, 2), 'application/json', `${base}.json`)
    } else {
      const header = ['ID', 'Type', 'HH', 'Severity', 'Status', 'Message', 'Time', 'Created At', 'Acknowledged By', 'Acknowledged At', 'Resolved By', 'Resolved At']
      const lines = rows.map((a) => [
        a.id, a.type, a.hh, a.severity, a.status, a.message, alertTime(a), a.createdAt,
        a.acknowledgedBy, a.acknowledgedAt, a.resolvedBy, a.resolvedAt,
      ])
      downloadBlob(toCsv(header, lines), 'text/csv', `${base}.csv`)
    }
    return rows.length
  },
})
