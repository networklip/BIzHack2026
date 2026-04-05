import { pageToPath, pathToPage } from './navigation'

const DEFAULT_FILTERS = { zone: 'all', type: 'all', hour: 14, date: null }
function getIstHour() {
  return parseInt(
    new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false }),
    10
  )
}

export const DEFAULT_SETTINGS = {
  defaultPage: 'hero',
  defaultZone: 'all',
  autoRotateCity: true,
  notifications: { enabled: true, critical: true, warnings: true, info: true, sound: false },
  ai: { verbosity: 'concise', languageMode: 'technical', proactiveAlerts: true, showPoweredBy: true },
  visual: { bloomIntensity: 1.5, particleSpeed: 1.0, scanlines: true, reducedMotion: false },
  export: { format: 'csv', dateRange: 30, includeAnomalies: true, brandingName: 'GridPulse' },
}

export function mergeSettings(settings) {
  const source = settings && typeof settings === 'object' ? settings : {}
  return {
    ...DEFAULT_SETTINGS,
    ...source,
    notifications: { ...DEFAULT_SETTINGS.notifications, ...(source.notifications || {}) },
    ai: { ...DEFAULT_SETTINGS.ai, ...(source.ai || {}) },
    visual: { ...DEFAULT_SETTINGS.visual, ...(source.visual || {}) },
    export: { ...DEFAULT_SETTINGS.export, ...(source.export || {}) },
  }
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
    const shouldTransition = options.transition !== false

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
  selectedHousehold: null,
  setSelectedHousehold: (hh) => set({ selectedHousehold: hh }),

  // Filters
  filters: DEFAULT_FILTERS,
  setFilter: (key, val) => set((s) => ({ filters: { ...s.filters, [key]: val } })),
  resetFilters: () => set({ filters: DEFAULT_FILTERS }),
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
  commandPaletteOpen: false,
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  toggleCommandPalette: () => set((s) => ({ commandPaletteOpen: !s.commandPaletteOpen })),
  onboardingSeen: false,
  dismissOnboarding: () => set({ onboardingSeen: true }),
  focusedCityId: null,
  setFocusedCityId: (cityId) => set({ focusedCityId: cityId || null }),
  clearFocusedCity: () => set({ focusedCityId: null }),

  // Notifications Drawer
  notifDrawerOpen: false,
  notifTab: 'all',
  setNotifDrawerOpen: (v) => set({ notifDrawerOpen: v }),
  setNotifTab: (t) => set({ notifTab: t }),

  // Theme
  theme: 'dark',
  toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),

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

  // Demo mode
  demoMode: false,
  demoPage: 0,
  toggleDemoMode: () => set((s) => ({ demoMode: !s.demoMode, demoPage: 0 })),
  advanceDemoPage: () => set((s) => ({ demoPage: (s.demoPage + 1) % 11 })),

  // AI dispatch
  dispatchAction: (action, target) => {
    const pageMap = {
      page1:'hero', page2:'city', page3:'analytics', page4:'heatmap',
      page5:'comparison', page6:'detail', page7:'efficiency', page8:'stress',
      page9:'globe', page10:'leaderboard', page11:'challenges', profile:'profile',
    }
    if (action === 'navigate') {
      get().setPage(pageMap[target] || target)
    }
    if (action === 'filter') {
      if (target === 'reset') get().resetFilters()
      else { const [k,v]=target.split(':'); get().setFilter(k,v) }
    }
    if (action === 'open_panel' && target.startsWith('household:')) {
      set({ selectedHousehold: parseInt(target.split(':')[1], 10)-1 })
      get().setPage('detail')
    }
    if (action === 'export') window.dispatchEvent(new CustomEvent('gridpulse:export', { detail: target }))
  },
})
