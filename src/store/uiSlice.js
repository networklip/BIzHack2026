import { pageToPath, pathToPage, normalizePage, householdPath } from './navigation'
import { istHour as getIstHour } from '../sim/clock'
import { HOUSEHOLDS } from '../data/households'

export const DEFAULT_FILTERS = { zone: 'all', type: 'all', hour: getIstHour(), city: 'all' }

export const DEFAULT_SETTINGS = {
  defaultPage: 'home',
  defaultZone: 'all',
  autoRotateCity: true,
  profile: { name: 'Grid Administrator' },
  notifications: { enabled: true, critical: true, warnings: true, info: true, sound: false },
  ai: { verbosity: 'concise', languageMode: 'technical', proactiveAlerts: true, showPoweredBy: true },
  visual: { bloomIntensity: 1.5, particleSpeed: 1.0, scanlines: false, reducedMotion: false },
  export: { format: 'csv', dateRange: 30, includeAnomalies: true, brandingName: 'GridPulse' },
}

export function mergeSettings(settings) {
  const source = settings && typeof settings === 'object' ? settings : {}
  const { layout: _legacyLayout, ...rest } = source
  return {
    ...DEFAULT_SETTINGS,
    ...rest,
    defaultPage: normalizePage(rest.defaultPage || DEFAULT_SETTINGS.defaultPage),
    profile: { ...DEFAULT_SETTINGS.profile, ...(source.profile || {}) },
    notifications: { ...DEFAULT_SETTINGS.notifications, ...(source.notifications || {}) },
    ai: { ...DEFAULT_SETTINGS.ai, ...(source.ai || {}) },
    visual: { ...DEFAULT_SETTINGS.visual, ...(source.visual || {}) },
    export: { ...DEFAULT_SETTINGS.export, ...(source.export || {}) },
  }
}

const validId = (id) => HOUSEHOLDS.some((h) => h.id === id)

export const createUISlice = (set, get) => ({
  // Navigation
  currentPage: 'home',
  setPage: (page, options = {}) => {
    const key = normalizePage(page)
    const path = pageToPath(key, { household: options.household || get().myHousehold })
    if (options.navigate !== false && get().navigate) get().navigate(path + (options.search || ''), options.replace ? { replace: true } : undefined)
    set({ currentPage: key })
  },
  syncCurrentPage: (pathname) => set({ currentPage: pathToPage(pathname) }),

  // Households. "My home" is the household the viewer identifies as (default HH-06, the one
  // with the most to gain); personal views use it. selectedHousehold is the one on screen.
  myHousehold: 'HH-06',
  setMyHousehold: (id) => { if (validId(id)) set({ myHousehold: id }) },
  selectedHousehold: null,
  setSelectedHousehold: (idx) => set({ selectedHousehold: idx }),
  openHousehold: (idxOrId, options = {}) => {
    const id = typeof idxOrId === 'number' ? HOUSEHOLDS[idxOrId]?.id : idxOrId
    if (!validId(id)) return
    set({ selectedHousehold: HOUSEHOLDS.findIndex((h) => h.id === id), currentPage: 'household' })
    get().navigate?.(householdPath(id) + (options.tab ? `?tab=${options.tab}` : ''))
  },

  // Filters (zone / type / city) and the shared clock's replay hour
  filters: DEFAULT_FILTERS,
  setFilter: (key, val) => set((s) => ({ filters: { ...s.filters, [key]: val } })),
  resetFilters: () => set((s) => ({ filters: { ...DEFAULT_FILTERS, hour: s.filters.hour } })),
  timelineMode: 'live',
  timelinePlaying: false,
  setTimelineMode: (mode) => set((s) => ({
    timelineMode: mode,
    timelinePlaying: mode === 'replay' ? s.timelinePlaying : false,
    filters: mode === 'live' ? { ...s.filters, hour: getIstHour() } : s.filters,
  })),
  toggleTimelinePlaying: () => set((s) => ({
    timelineMode: 'replay',
    timelinePlaying: s.timelineMode === 'live' ? true : !s.timelinePlaying,
  })),
  setTimelineHour: (hour) => set((s) => ({
    filters: { ...s.filters, hour: ((parseInt(hour, 10) % 24) + 24) % 24 },
  })),

  // Chat (docked panel on desktop, full-screen sheet on phones)
  chatOpen: false,
  setChatOpen: (v) => set({ chatOpen: v }),
  chatHistory: [],
  addMessage: (msg) => set((s) => ({ chatHistory: [...s.chatHistory.slice(-29), msg] })),
  updateMessage: (id, patch) => set((s) => ({ chatHistory: s.chatHistory.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
  clearChat: () => set({ chatHistory: [] }),

  // Overlays
  commandPaletteOpen: false,
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  shortcutsOpen: false,
  setShortcutsOpen: (open) => set({ shortcutsOpen: open }),
  notifDrawerOpen: false,
  setNotifDrawerOpen: (v) => set({ notifDrawerOpen: v }),
  scenarioMenuOpen: false,
  setScenarioMenuOpen: (v) => set({ scenarioMenuOpen: v }),

  // First run: no blocking modal — Home shows a dismissible tour card instead.
  onboardingSeen: false,
  dismissOnboarding: () => set({ onboardingSeen: true }),
  /** Attention banner dismissals, keyed by the condition that raised it. */
  dismissedBanners: [],
  dismissBanner: (key) => set((s) => ({ dismissedBanners: [...s.dismissedBanners.slice(-19), key] })),

  // Settings
  settings: DEFAULT_SETTINGS,
  updateSettings: (path, value) =>
    set((s) => {
      const parts = path.split('.')
      const settings = JSON.parse(JSON.stringify(mergeSettings(s.settings)))
      let obj = settings
      for (let i = 0; i < parts.length - 1; i++) obj = obj[parts[i]]
      obj[parts[parts.length - 1]] = value
      return { settings }
    }),

  // Gamification: joining records when, so progress and history are real state.
  joinedChallenges: {},
  toggleChallenge: (id) => set((s) => {
    const joined = { ...normalizeJoined(s.joinedChallenges) }
    if (joined[id]) delete joined[id]
    else joined[id] = new Date().toISOString()
    return { joinedChallenges: joined }
  }),
  reportsGenerated: 0,
  recordReportGenerated: () => set((s) => ({ reportsGenerated: s.reportsGenerated + 1 })),

  // Guided tour (the single onboarding path)
  demoMode: false,
  demoPage: 0,
  toggleDemoMode: () => set((s) => ({ demoMode: !s.demoMode, demoPage: 0, onboardingSeen: true })),
  setDemoPage: (page) => set({ demoPage: page }),

  /**
   * Dashboard control used by the assistant's tools and the on-device fallback.
   * Returns a short description of what changed (shown in the chat as an action chip).
   */
  dispatchAction: (action, target = '') => {
    const t = String(target)
    const s = get()
    if (action === 'navigate') {
      s.setPage(t)
      return `Opened ${t}`
    }
    if (action === 'filter') {
      if (t === 'reset') { s.resetFilters(); return 'Filters reset' }
      const [k, v] = t.split(':')
      if (k === 'hour') { s.setTimelineMode('replay'); s.setTimelineHour(v); return `Replaying ${String(v).padStart(2, '0')}:00` }
      if (k === 'zone' || k === 'type') {
        const normalized = !v || v.toLowerCase() === 'all' ? 'all' : v.charAt(0).toUpperCase() + v.slice(1).toLowerCase()
        s.setFilter(k, normalized)
        return `Filtered ${k}: ${normalized}`
      }
      if (k === 'live') { s.setTimelineMode('live'); return 'Back to live' }
    }
    if (action === 'open_panel' || action === 'open_household') {
      const raw = t.replace(/^household:/, '')
      const id = /^HH-\d{2}$/i.test(raw) ? raw.toUpperCase() : `HH-${String(parseInt(raw, 10)).padStart(2, '0')}`
      s.openHousehold(id)
      return `Opened ${id}`
    }
    if (action === 'export') { const n = s.exportData(t === 'json' ? 'json' : undefined); return `Exported ${n} alerts` }
    if (action === 'scenario') { s.triggerScenario(t); return `Triggered ${t}` }
    return null
  },
})

/** Older versions stored joined challenges as an array of ids. */
export function normalizeJoined(value) {
  if (Array.isArray(value)) return Object.fromEntries(value.map((id) => [id, new Date().toISOString()]))
  return value && typeof value === 'object' ? value : {}
}
