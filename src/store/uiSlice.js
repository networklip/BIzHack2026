import { pageToPath, pathToPage } from './navigation'
import { istHour as getIstHour } from '../sim/clock'

export const DEFAULT_FILTERS = { zone: 'all', type: 'all', hour: getIstHour() }

export const DEFAULT_SETTINGS = {
  defaultPage: 'hero',
  defaultZone: 'all',
  autoRotateCity: true,
  profile: { name: 'Grid Administrator' },
  notifications: { enabled: true, critical: true, warnings: true, info: true, sound: false },
  ai: { verbosity: 'concise', languageMode: 'technical', proactiveAlerts: true, showPoweredBy: true },
  visual: { bloomIntensity: 1.5, particleSpeed: 1.0, scanlines: true, reducedMotion: false },
  export: { format: 'csv', dateRange: 30, includeAnomalies: true, brandingName: 'GridPulse' },
  layout: { briefingCollapsed: false },
}

export function mergeSettings(settings) {
  const source = settings && typeof settings === 'object' ? settings : {}
  return {
    ...DEFAULT_SETTINGS,
    ...source,
    profile: { ...DEFAULT_SETTINGS.profile, ...(source.profile || {}) },
    notifications: { ...DEFAULT_SETTINGS.notifications, ...(source.notifications || {}) },
    ai: { ...DEFAULT_SETTINGS.ai, ...(source.ai || {}) },
    visual: { ...DEFAULT_SETTINGS.visual, ...(source.visual || {}) },
    export: { ...DEFAULT_SETTINGS.export, ...(source.export || {}) },
    layout: { ...DEFAULT_SETTINGS.layout, ...(source.layout || {}) },
  }
}

const AI_PAGE_TARGETS = {
  page1: 'hero', page2: 'city', page3: 'analytics', page4: 'heatmap',
  page5: 'comparison', page6: 'detail', page7: 'efficiency', page8: 'stress',
  page9: 'globe', page10: 'leaderboard', page11: 'challenges', profile: 'profile',
}

export const createUISlice = (set, get) => ({
  // Navigation
  currentPage: 'hero',
  prevPage: null,
  pageTransition: false,
  setPage: (page, options = {}) => {
    const nextPage = pathToPage(pageToPath(page))
    const nextPath = pageToPath(nextPage)
    const shouldNavigate = options.navigate !== false
    const shouldTransition = options.transition !== false && get().currentPage !== nextPage

    if (shouldNavigate && get().navigate) {
      get().navigate(nextPath, options.replace ? { replace: true } : undefined)
    }

    set((s) => ({
      prevPage: s.currentPage,
      currentPage: nextPage,
      pageTransition: shouldTransition,
    }))

    if (shouldTransition) {
      setTimeout(() => set({ pageTransition: false }), 450)
    }
  },
  syncCurrentPage: (pathname) => {
    const nextPage = pathToPage(pathname)
    set((s) => (
      s.currentPage === nextPage
        ? { currentPage: nextPage }
        : { prevPage: s.currentPage, currentPage: nextPage, pageTransition: false }
    ))
  },

  // Household
  // "My home": the household the viewer identifies as (personal views use it).
  myHousehold: 'HH-06',
  setMyHousehold: (id) => set({ myHousehold: id }),
  selectedHousehold: null,
  setSelectedHousehold: (hh) => set({ selectedHousehold: hh }),
  openHousehold: (idx) => {
    set({ selectedHousehold: idx })
    get().setPage('detail')
  },

  // Filters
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
    timelineMode: s.timelineMode === 'live' ? 'replay' : s.timelineMode,
    timelinePlaying: s.timelineMode === 'live' ? true : !s.timelinePlaying,
  })),
  setTimelineHour: (hour) => set((s) => ({
    filters: { ...s.filters, hour: ((parseInt(hour, 10) % 24) + 24) % 24 },
  })),

  // Chat
  chatOpen: false,
  setChatOpen: (v) => set({ chatOpen: v }),
  chatHistory: [],
  addMessage: (msg) => set((s) => ({ chatHistory: [...s.chatHistory.slice(-19), msg] })),
  clearChat: () => set({ chatHistory: [] }),

  // Overlays
  commandPaletteOpen: false,
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  toggleCommandPalette: () => set((s) => ({ commandPaletteOpen: !s.commandPaletteOpen })),
  shortcutsOpen: false,
  setShortcutsOpen: (open) => set({ shortcutsOpen: open }),
  onboardingSeen: false,
  dismissOnboarding: () => set({ onboardingSeen: true }),
  replayOnboarding: () => set({ onboardingSeen: false }),
  focusedCityId: null,
  setFocusedCityId: (cityId) => set({ focusedCityId: cityId || null }),
  clearFocusedCity: () => set({ focusedCityId: null }),

  // Notifications Drawer
  notifDrawerOpen: false,
  notifTab: 'all',
  setNotifDrawerOpen: (v) => set({ notifDrawerOpen: v }),
  setNotifTab: (t) => set({ notifTab: t }),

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

  // Gamification
  joinedChallenges: [],
  toggleChallenge: (id) => set((s) => ({
    joinedChallenges: s.joinedChallenges.includes(id)
      ? s.joinedChallenges.filter((c) => c !== id)
      : [...s.joinedChallenges, id],
  })),
  reportsGenerated: 0,
  recordReportGenerated: () => set((s) => ({ reportsGenerated: s.reportsGenerated + 1 })),

  // Demo mode
  demoMode: false,
  demoPage: 0,
  toggleDemoMode: () => set((s) => ({ demoMode: !s.demoMode, demoPage: 0 })),
  advanceDemoPage: (count) => set((s) => ({ demoPage: (s.demoPage + 1) % count })),
  setDemoPage: (page) => set({ demoPage: page }),

  // AI dispatch — the chat assistant returns {action, target} JSON for dashboard control
  dispatchAction: (action, target = '') => {
    const t = String(target)
    if (action === 'navigate') {
      get().setPage(AI_PAGE_TARGETS[t] || t)
    }
    if (action === 'filter') {
      if (t === 'reset') get().resetFilters()
      else {
        const [k, v] = t.split(':')
        if (k === 'hour') {
          get().setTimelineMode('replay')
          get().setTimelineHour(v)
        } else if (k === 'zone' || k === 'type') {
          const normalized = v ? v.charAt(0).toUpperCase() + v.slice(1).toLowerCase() : 'all'
          get().setFilter(k, v === 'all' ? 'all' : normalized)
        }
      }
    }
    if (action === 'open_panel' && t.startsWith('household:')) {
      const idx = parseInt(t.split(':')[1], 10) - 1
      if (Number.isFinite(idx) && idx >= 0 && idx < 15) get().openHousehold(idx)
    }
    if (action === 'export') get().exportData(t === 'json' ? 'json' : undefined)
  },
})
