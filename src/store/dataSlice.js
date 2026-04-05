export const DEFAULT_KPIS = { total_kwh: 847.3, active_alerts: 7, avg_efficiency: 58.4, grid_stress: 68, carbon_kg: 694 }

export function mergeKpis(kpis) {
  const source = kpis && typeof kpis === 'object' ? kpis : {}
  return {
    ...DEFAULT_KPIS,
    ...source,
  }
}

export const createDataSlice = (set, get) => ({
  // KPIs
  kpis: DEFAULT_KPIS,
  setKpis: (kpis) => set({ kpis }),

  // Live WebSocket
  liveReadings: {},
  gridPulse: null,
  wsConnected: false,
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

  getLiveKwh: (hhId) => {
    const r = get().liveReadings[hhId]
    return r?.length ? r[r.length - 1].kwh : null
  },

  // Challenge Events
  challengeEvents: [],
  addChallengeEvent: (ev) =>
    set((s) => ({ challengeEvents: [ev, ...s.challengeEvents.slice(0, 19)] })),

  // Export
  exportData: (format) => {
    const { alerts } = get()
    if (format === 'csv') {
      let csv = 'ID,Type,HH,Severity,Status,Message,Time,Acknowledged By,Acknowledged At,Resolved By,Resolved At\n'
      alerts.forEach(a => {
        csv += `${a.id},${a.type},${a.hh},${a.severity},${a.status},"${a.message.replace(/"/g, '""')}",${a.time},${a.acknowledgedBy || ''},${a.acknowledgedAt || ''},${a.resolvedBy || ''},${a.resolvedAt || ''}\n`
      })
      const blob = new Blob([csv], { type: 'text/csv' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `GridPulse_Export_${new Date().toISOString().split('T')[0]}.csv`
      a.click()
      URL.revokeObjectURL(url)
    }
  },
})