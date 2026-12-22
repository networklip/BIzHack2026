import { pageToPath, pathToPage, normalizePage, householdPath, PAGE_ROUTE_MAP, ALIAS_SEARCH } from './navigation'
import { istHour as getIstHour } from '../sim/clock'
import { HOUSEHOLDS } from '../data/households'
import { SCENARIO_TYPES } from '../sim/scenarios'
import { budgetStatus, monthKey } from '../sim/budget'
import { msToT, dayOf } from '../sim/clock'

export const DEFAULT_FILTERS = { zone: 'all', type: 'all', hour: getIstHour(), city: 'all' }

export const DEFAULT_SETTINGS = {
  defaultPage: 'home',
  defaultZone: 'all',
  autoRotateCity: true,
  profile: { name: 'Grid Administrator' },
  notifications: { enabled: true, critical: true, warnings: true, info: true, sound: false },
  ai: { verbosity: 'concise', languageMode: 'technical', showPoweredBy: true },
  visual: { bloomIntensity: 1.5, reducedMotion: false },
  export: { format: 'csv', dateRange: 30, includeAnomalies: true, brandingName: 'GridPulse' },
}

/** Pages the app can open on. */
export const START_PAGES = Object.keys(PAGE_ROUTE_MAP).filter((k) => k !== 'styleguide')

export function mergeSettings(settings) {
  const source = settings && typeof settings === 'object' ? settings : {}
  const page = normalizePage(source.defaultPage)
  return {
    defaultPage: START_PAGES.includes(page) ? page : DEFAULT_SETTINGS.defaultPage,
    defaultZone: ['all', 'North', 'South', 'East', 'West'].includes(source.defaultZone) ? source.defaultZone : 'all',
    autoRotateCity: source.autoRotateCity !== false,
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
    if (options.navigate !== false && get().navigate) get().navigate(path + (options.search || ALIAS_SEARCH[page] || ''), options.replace ? { replace: true } : undefined)
    set({ currentPage: key })
  },
  syncCurrentPage: (pathname) => set({ currentPage: pathToPage(pathname) }),

  // Households. "My home" is the household the viewer identifies as (default HH-06, the one
  // with the most to gain); personal views use it. selectedHousehold is the one on screen.
  myHousehold: 'HH-06',
  setMyHousehold: (id) => { if (validId(id)) set({ myHousehold: id }) },
  selectedHousehold: null,
  setSelectedHousehold: (idx) => set((s) => (s.selectedHousehold === idx ? s : { selectedHousehold: idx })),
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

  // Savings plans, per household
  plan: EMPTY_PLAN,
  /** Set a monthly bill target in whole rupees, or clear it with null. */
  setBudget: (id, budget) => set((s) => {
    const { [id]: _old, ...budgets } = s.plan.budgets
    const { [id]: _warned, ...warned } = s.plan.warned
    // Already heading over when it is set: the page says so, so a notification would add nothing.
    const T = msToT(Date.now())
    if (budget !== null && isBudget(budget) && validId(id) && budgetStatus(HOUSEHOLDS.findIndex((h) => h.id === id), T, s.scenarios, budget).state !== 'ok') warned[id] = monthKey(dayOf(T))
    return { plan: normalizePlan({ ...s.plan, warned, budgets: budget === null ? budgets : { ...budgets, [id]: budget } }) }
  }),
  /** Notify, once a month per household, when a projected bill moves above its target. */
  checkBudgets: (nowMs = Date.now()) => {
    const T = msToT(nowMs)
    const month = monthKey(dayOf(T))
    for (const [id, target] of Object.entries(get().plan.budgets)) {
      if (get().plan.warned[id] === month) continue
      const status = budgetStatus(HOUSEHOLDS.findIndex((h) => h.id === id), T, get().scenarios, target)
      if (status.state === 'ok') continue
      set((s) => ({ plan: { ...s.plan, warned: { ...s.plan.warned, [id]: month } } }))
      get().addNotification({ type: 'BUDGET', severity: 'warning', hh: id, message: `${id} is heading for ₹${status.projected.toLocaleString('en-IN')} this month, above its ₹${target.toLocaleString('en-IN')} target` })
    }
  },
  togglePlanAction: (householdId, recId) => set((s) => {
    const key = `${householdId}:${recId}`
    const { [key]: had, ...rest } = s.plan.actions
    return { plan: { ...s.plan, actions: had ? rest : { ...rest, [key]: new Date().toISOString() } } }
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
      const page = normalizePage(t)
      if (!START_PAGES.includes(page)) return null
      s.setPage(t) // the original name: an alias such as "heatmap" also picks the tab
      return `Opened ${ALIAS_SEARCH[t] ? t : page}`
    }
    if (action === 'filter') {
      if (t === 'reset') { s.resetFilters(); return 'Filters reset' }
      const [k, v] = t.split(':')
      if (k === 'hour') {
        const h = Number(v)
        if (!Number.isInteger(h) || h < 0 || h > 23) return null
        s.setTimelineMode('replay'); s.setTimelineHour(h)
        return `Replaying ${String(h).padStart(2, '0')}:00`
      }
      if (k === 'zone' || k === 'type') {
        const normalized = !v || v.toLowerCase() === 'all' ? 'all' : v.charAt(0).toUpperCase() + v.slice(1).toLowerCase()
        const allowed = k === 'zone' ? ['all', 'North', 'South', 'East', 'West'] : ['all', 'Residential', 'Commercial', 'Industrial']
        if (!allowed.includes(normalized)) return null
        s.setFilter(k, normalized)
        return `Filtered ${k}: ${normalized}`
      }
      if (k === 'live') { s.setTimelineMode('live'); return 'Back to live' }
    }
    if (action === 'open_household') {
      const raw = t.replace(/^household:/, '')
      const id = /^HH-\d{2}$/i.test(raw) ? raw.toUpperCase() : `HH-${String(parseInt(raw, 10)).padStart(2, '0')}`
      if (!validId(id)) return null
      s.openHousehold(id)
      return `Opened ${id}`
    }
    if (action === 'export') { const n = s.exportData(t === 'json' ? 'json' : undefined); return n ? `Exported ${n} alert${n === 1 ? '' : 's'}` : 'No alerts to export' }
    if (action === 'scenario') {
      const started = s.triggerScenario(t)
      return started ? `Triggered ${SCENARIO_TYPES[t].label}` : null
    }
    return null
  },
})

/** Older versions stored joined challenges as an array of ids. */
export function normalizeJoined(value) {
  if (Array.isArray(value)) return Object.fromEntries(value.map((id) => [id, new Date().toISOString()]))
  return value && typeof value === 'object' ? value : {}
}

export const EMPTY_PLAN = { budgets: {}, actions: {}, warned: {} }

export const isBudget = (b) => Number.isInteger(b) && b >= 100 && b <= 1e7

/**
 * Savings plans: a monthly bill target per household, the recommendations committed to, and the
 * month each target was last warned about.
 */
export function normalizePlan(value) {
  const v = value && typeof value === 'object' ? value : {}
  const entries = (o) => Object.entries(o && typeof o === 'object' ? o : {})
  return {
    budgets: Object.fromEntries(entries(v.budgets).filter(([id, b]) => validId(id) && isBudget(b))),
    actions: Object.fromEntries(entries(v.actions).filter(([k, d]) => /^HH-\d{2}:[\w-]+$/.test(k) && Number.isFinite(Date.parse(d)))),
    warned: Object.fromEntries(entries(v.warned).filter(([id, m]) => validId(id) && /^\d{4}-\d{2}$/.test(m))),
  }
}
