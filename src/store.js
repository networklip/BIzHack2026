/**
 * GridPulse V3 — Decomposed Zustand Store
 * Combines UI, Data, and Alert slices for a modular architecture.
 */
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { createUISlice, mergeSettings, DEFAULT_FILTERS, normalizeJoined } from './store/uiSlice'
import { createDataSlice, mergeKpis } from './store/dataSlice'
import { createAlertSlice, makeAlert } from './store/alertSlice'

const STORAGE_KEY = 'gridpulse-v3'
const WRITE_DELAY_MS = 800

// The live feed updates the store every ~2s; writing localStorage on each update is
// wasted work. Coalesce writes and flush when the page is hidden or closed.
const pendingWrites = new Map()
let writeTimer = null

function flushWrites() {
  clearTimeout(writeTimer)
  writeTimer = null
  pendingWrites.forEach((value, name) => {
    try { localStorage.setItem(name, value) } catch { /* quota / private mode */ }
  })
  pendingWrites.clear()
}

const debouncedStorage = {
  getItem: (name) => pendingWrites.get(name) ?? localStorage.getItem(name),
  setItem: (name, value) => {
    pendingWrites.set(name, value)
    if (!writeTimer) writeTimer = setTimeout(flushWrites, WRITE_DELAY_MS)
  },
  removeItem: (name) => {
    pendingWrites.delete(name)
    localStorage.removeItem(name)
  },
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushWrites)
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushWrites() })
}

export const useGridStore = create(
  persist(
    (set, get) => ({
      ...createUISlice(set, get),
      ...createDataSlice(set, get),
      ...createAlertSlice(set, get),
      // A mechanism to sync react-router with the store if needed
      setNavigate: (navigateFn) => set({ navigate: navigateFn }),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => debouncedStorage),
      merge: (persistedState, currentState) => {
        const source = persistedState && typeof persistedState === 'object' ? persistedState : {}
        const alerts = Array.isArray(source.alerts)
          ? source.alerts.filter((a) => a && typeof a === 'object').map((a) => makeAlert(a)).slice(0, 50)
          : currentState.alerts
        
        // Using DEFAULT values directly to ensure no undefined property errors
        const { date: _legacyDate, ...savedFilters } = source.filters || currentState.filters
        // Light theme was retired (DESIGN.md is dark-only); ignore any persisted value.
        // focusedCityId / chat ids / kpis from older versions are dropped or normalised here.
        const { theme: _legacyTheme, focusedCityId: _legacyCity, kpis: _legacyKpis, ...rest } = source
        return {
          ...currentState,
          ...rest,
          filters: { ...DEFAULT_FILTERS, ...savedFilters },
          kpis: mergeKpis(currentState.kpis),
          settings: mergeSettings(source.settings || currentState.settings),
          alerts,
          joinedChallenges: normalizeJoined(source.joinedChallenges),
          notifications: Array.isArray(source.notifications) ? source.notifications.filter((n) => n && typeof n.id === 'string') : currentState.notifications,
        }
      },
      partialize: (s) => ({
        settings: s.settings,
        filters: s.filters,
        selectedHousehold: s.selectedHousehold,
        timelineMode: s.timelineMode,
        onboardingSeen: s.onboardingSeen,
        myHousehold: s.myHousehold,
        scenarios: s.scenarios,
        dismissedBanners: s.dismissedBanners,
        joinedChallenges: s.joinedChallenges,
        reportsGenerated: s.reportsGenerated,
        notifications: s.notifications.slice(0, 50),
        chatHistory: s.chatHistory.slice(-30).map(({ streaming: _s, ...m }) => m),
        alerts: s.alerts.slice(0, 50),
      }),
    }
  )
)


// Keep user-level data in sync across open tabs. View state (filters, page, timeline,
// focused city) stays per-tab so one tab doesn't rearrange another.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return
    try {
      const incoming = JSON.parse(event.newValue)?.state
      if (!incoming) return
      const s = useGridStore.getState()
      const next = {
        settings: mergeSettings(incoming.settings || s.settings),
        onboardingSeen: incoming.onboardingSeen ?? s.onboardingSeen,
        joinedChallenges: incoming.joinedChallenges ? normalizeJoined(incoming.joinedChallenges) : s.joinedChallenges,
        reportsGenerated: incoming.reportsGenerated ?? s.reportsGenerated,
        alerts: Array.isArray(incoming.alerts) ? incoming.alerts.map(makeAlert) : s.alerts,
        notifications: Array.isArray(incoming.notifications) ? incoming.notifications : s.notifications,
        chatHistory: Array.isArray(incoming.chatHistory) ? incoming.chatHistory : s.chatHistory,
      }
      const current = {
        settings: mergeSettings(s.settings), onboardingSeen: s.onboardingSeen, joinedChallenges: s.joinedChallenges,
        reportsGenerated: s.reportsGenerated, alerts: s.alerts.slice(0, 50), notifications: s.notifications.slice(0, 50), chatHistory: s.chatHistory.slice(-20),
      }
      // Applying triggers our own write (and a storage event in the other tab) — only do it
      // when something shared actually changed, or the two tabs would echo writes forever.
      if (JSON.stringify(next) === JSON.stringify(current)) return
      pendingWrites.delete(STORAGE_KEY) // the other tab's write is newer than ours
      useGridStore.setState(next)
    } catch {
      // Ignore malformed payloads from other versions of the app
    }
  })
}
