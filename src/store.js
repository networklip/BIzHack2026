/**
 * GridPulse V2 — Zustand Global Store
 * Navigation, filters, chat, live data, notifications, theme, settings, demo mode.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

let _notifId = 100
function makeNotif(type, severity, hh, message) {
  return { id: ++_notifId, type, severity, hh, message, timestamp: new Date().toISOString(), read: false }
}

export const useGridStore = create(
  persist(
    (set, get) => ({
      // ── Navigation ──────────────────────────────────────────────
      currentPage: 'hero',
      prevPage: null,
      pageTransition: false,
      setPage: (page) => {
        set((s) => ({ prevPage: s.currentPage, currentPage: page, pageTransition: true }))
        setTimeout(() => set({ pageTransition: false }), 450)
      },

      // ── Household ────────────────────────────────────────────────
      selectedHousehold: null,
      setSelectedHousehold: (hh) => set({ selectedHousehold: hh }),

      // ── Filters ──────────────────────────────────────────────────
      filters: { zone: 'all', type: 'all', hour: 14, date: null },
      setFilter: (key, val) => set((s) => ({ filters: { ...s.filters, [key]: val } })),
      resetFilters: () => set({ filters: { zone: 'all', type: 'all', hour: 14, date: null } }),

      // ── KPIs ─────────────────────────────────────────────────────
      kpis: { total_kwh: 847.3, active_alerts: 7, avg_efficiency: 58.4, grid_stress: 68, carbon_kg: 694 },
      setKpis: (kpis) => set({ kpis }),

      // ── Live WebSocket ────────────────────────────────────────────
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

      // ── Chat ─────────────────────────────────────────────────────
      chatOpen: false,
      setChatOpen: (v) => set({ chatOpen: v }),
      chatHistory: [],
      addMessage: (msg) => set((s) => ({ chatHistory: [...s.chatHistory.slice(-19), msg] })),
      clearChat: () => set({ chatHistory: [] }),

      // ── Alerts ───────────────────────────────────────────────────
      alerts: [
        { id:1, household_id:13, type:'ANOMALY',    severity:'critical', message:'Voltage spike: 248V',          time:'14:32', hh:'HH-13' },
        { id:2, household_id:9,  type:'PEAK',       severity:'warning',  message:'Peak load: 12.1 kWh',          time:'14:15', hh:'HH-09' },
        { id:3, household_id:3,  type:'ANOMALY',    severity:'warning',  message:'Power factor drop: 0.71',      time:'13:58', hh:'HH-03' },
        { id:4, household_id:6,  type:'BILLING',    severity:'info',     message:'Bill +18% vs last month',      time:'13:30', hh:'HH-06' },
        { id:5, household_id:15, type:'ANOMALY',    severity:'critical', message:'Reactive surge: 4.2 kVAR',     time:'12:45', hh:'HH-15' },
        { id:6, household_id:11, type:'EFFICIENCY', severity:'warning',  message:'Efficiency: 51→42',            time:'12:00', hh:'HH-11' },
        { id:7, household_id:5,  type:'PEAK',       severity:'info',     message:'Peak forecast: 18:00–20:00',   time:'11:30', hh:'HH-05' },
      ],
      prependAlert: (alert) => set((s) => ({ alerts: [alert, ...s.alerts.slice(0, 49)] })),

      // ── Notifications ─────────────────────────────────────────────
      notifications: [
        makeNotif('ANOMALY',    'critical', 'HH-13', 'Voltage spike detected: 248V at Heavy Forge Ltd'),
        makeNotif('PEAK',       'warning',  'HH-09', 'City Mall peak load exceeded: 12.1 kWh'),
        makeNotif('EFFICIENCY', 'info',     'HH-07', 'Reddy Bungalow efficiency improved 8 points'),
        makeNotif('BILLING',    'warning',  'HH-06', 'Kumar Family on track to exceed budget by ₹800'),
        makeNotif('PEAK',       'info',     'ALL',   'High demand predicted 8pm — North Zone'),
      ],
      notifDrawerOpen: false,
      notifTab: 'all',
      setNotifDrawerOpen: (v) => set({ notifDrawerOpen: v }),
      setNotifTab: (t) => set({ notifTab: t }),
      addNotification: (notif) =>
        set((s) => ({ notifications: [{ ...notif, id: ++_notifId, timestamp: new Date().toISOString(), read: false }, ...s.notifications.slice(0, 49)] })),
      markAllRead: () => set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) })),
      dismissNotif: (id) => set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) })),
      getUnreadCount: () => get().notifications.filter((n) => !n.read).length,

      // ── Theme ──────────────────────────────────────────────────────
      theme: 'dark',
      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),

      // ── Settings ───────────────────────────────────────────────────
      settings: {
        defaultPage: 'hero',
        defaultZone: 'all',
        autoRotateCity: true,
        notifications: { enabled: true, critical: true, warnings: true, info: true, sound: false },
        ai: { verbosity: 'concise', languageMode: 'technical', proactiveAlerts: true, showPoweredBy: true },
        visual: { bloomIntensity: 1.5, particleSpeed: 1.0, scanlines: true, reducedMotion: false },
        export: { format: 'csv', dateRange: 30, includeAnomalies: true, brandingName: 'GridPulse' },
      },
      updateSettings: (path, value) =>
        set((s) => {
          const parts = path.split('.')
          const settings = JSON.parse(JSON.stringify(s.settings))
          let obj = settings
          for (let i = 0; i < parts.length - 1; i++) obj = obj[parts[i]]
          obj[parts[parts.length - 1]] = value
          return { settings }
        }),

      // ── Demo mode ──────────────────────────────────────────────────
      demoMode: false,
      demoPage: 0,
      toggleDemoMode: () => set((s) => ({ demoMode: !s.demoMode, demoPage: 0 })),
      advanceDemoPage: () => set((s) => ({ demoPage: (s.demoPage + 1) % 11 })),

      // ── Challenge Events ────────────────────────────────────────
      challengeEvents: [],
      addChallengeEvent: (ev) =>
        set((s) => ({ challengeEvents: [ev, ...s.challengeEvents.slice(0, 19)] })),

      // ── AI dispatch ────────────────────────────────────────────────
      dispatchAction: (action, target) => {
        const pageMap = {
          page1:'hero', page2:'city', page3:'analytics', page4:'heatmap',
          page5:'comparison', page6:'detail', page7:'efficiency', page8:'stress',
          page9:'globe', page10:'leaderboard', page11:'challenges', profile:'profile',
        }
        if (action === 'navigate') get().setPage(pageMap[target] || target)
        if (action === 'filter') {
          if (target === 'reset') get().resetFilters()
          else { const [k,v]=target.split(':'); get().setFilter(k,v) }
        }
        if (action === 'open_panel' && target.startsWith('household:')) {
          set({ currentPage:'detail', selectedHousehold: parseInt(target.split(':')[1])-1 })
        }
        if (action === 'export') window.dispatchEvent(new CustomEvent('gridpulse:export', { detail: target }))
      },
    }),
    {
      name: 'gridpulse-v3',
      partialize: (s) => ({ theme: s.theme, settings: s.settings, notifications: s.notifications.slice(0,50), chatHistory: s.chatHistory.slice(-20) }),
    }
  )
)
