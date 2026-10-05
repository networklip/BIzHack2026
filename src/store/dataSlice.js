import { mergeSettings } from './uiSlice'

export const DEFAULT_KPIS = { total_kwh: 847.3, active_alerts: 7, avg_efficiency: 58.4, grid_stress: 68, carbon_kg: 694 }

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

  // Live data feed. dataSource is 'connecting' until the backend socket opens ('live')
  // or the on-device simulator takes over ('simulated') — the UI labels these honestly.
  liveReadings: {},
  gridPulse: null,
  wsConnected: false,
  dataSource: 'connecting',
  lastWsUpdate: null,

  addLiveReading: (reading) =>
    set((s) => {
      const hid = reading.household_id
      const prev = s.liveReadings[hid] || []
      return { liveReadings: { ...s.liveReadings, [hid]: [...prev.slice(-59), reading] }, lastWsUpdate: reading.timestamp }
    }),

  setGridPulse: (pulse) =>
    set((s) => ({
      gridPulse: pulse,
      kpis: { ...s.kpis, total_kwh: Math.round(pulse.total_kwh_now * 10) / 10, grid_stress: Math.round(pulse.grid_stress_pct * 10) / 10 },
    })),

  setWsConnected: (v) => set({ wsConnected: v }),
  setDataSource: (source) => set({ dataSource: source, wsConnected: source !== 'connecting' }),

  getLiveKwh: (hhId) => {
    const r = get().liveReadings[hhId]
    return r?.length ? r[r.length - 1].kwh : null
  },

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
        a.id, a.type, a.hh, a.severity, a.status, a.message, a.time, a.createdAt,
        a.acknowledgedBy, a.acknowledgedAt, a.resolvedBy, a.resolvedAt,
      ].map(csvCell).join(','))
      downloadBlob([header.join(','), ...lines].join('\n'), 'text/csv', `${base}.csv`)
    }
    return rows.length
  },
})
