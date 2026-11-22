import { mergeSettings } from './uiSlice'
import { alertTime } from './alertSlice'

import { DEFAULT_KPIS } from '../utils/normalize'
import { makeScenario } from '../sim/scenarios'
import { msToT } from '../sim/clock'
import { READINGS_KEPT } from '../sim/engine'

export function mergeKpis(kpis) {
  const source = kpis && typeof kpis === 'object' ? kpis : {}
  return {
    ...DEFAULT_KPIS,
    ...source,
  }
}

function csvCell(value) {
  const s = value === null || value === undefined ? '' : String(value)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function downloadBlob(content, type, filename) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const createDataSlice = (set, get) => ({
  // KPIs
  kpis: DEFAULT_KPIS,
  setKpis: (kpis) => set({ kpis }),

  // Live data feed. dataSource is 'simulated' (the on-device engine) or 'live' (an opt-in
  // backend socket) — the UI labels these honestly. Readings are keyed by household number.
  liveReadings: {},
  gridPulse: null,
  clockMs: Date.now(),
  dataSource: 'connecting',
  lastWsUpdate: null,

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
        gridPulse: { ...p, total_kwh_now: p.consumedToday, grid_stress_pct: Math.min(100, p.stress), active_anomalies: s.alerts.filter((a) => a.status !== 'resolved' && a.type !== 'GRID').length },
        kpis: { ...s.kpis, total_kwh: Math.round(p.consumedToday * 10) / 10, grid_stress: Math.round(Math.min(100, p.stress) * 10) / 10 },
      }
    }),

  addLiveReading: (reading) =>
    set((s) => {
      const hid = reading.household_id
      const prev = s.liveReadings[hid] || []
      return { liveReadings: { ...s.liveReadings, [hid]: [...prev.slice(-(READINGS_KEPT - 1)), reading] }, lastWsUpdate: reading.timestamp }
    }),

  setDataSource: (source) => set({ dataSource: source }),

  // Demo scenarios (persisted for 36 h so totals that included one don't drop after a reload).
  scenarios: [],
  triggerScenario: (type) => {
    const s = makeScenario(type, msToT(Date.now()))
    set((st) => ({ scenarios: [...st.scenarios.filter((x) => x.endT > s.startT - 36), s] }))
    return s
  },
  endScenario: (id) =>
    set((st) => {
      const nowT = msToT(Date.now())
      return { scenarios: st.scenarios.map((x) => (x.id === id && x.endT > nowT ? { ...x, endT: nowT } : x)) }
    }),

  // Challenge Events
  challengeEvents: [],
  addChallengeEvent: (ev) =>
    set((s) => ({ challengeEvents: [ev, ...s.challengeEvents.slice(0, 19)] })),

  // Export — honours the Profile → Data & Export settings. Returns the number of rows written.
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
      ].map(csvCell).join(','))
      downloadBlob([header.join(','), ...lines].join('\n'), 'text/csv', `${base}.csv`)
    }
    return rows.length
  },
})
