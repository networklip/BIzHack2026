/**
 * GridPulse V3 — Decomposed Zustand Store
 * Combines UI, Data, and Alert slices for a modular architecture.
 */
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { createUISlice } from './store/uiSlice'
import { createDataSlice } from './store/dataSlice'
import { createAlertSlice } from './store/alertSlice'
import { restoreState, sharedState, CHAT_KEPT, LIST_KEPT } from './store/persisted'

const STORAGE_KEY = 'gridpulse-v3'
const WRITE_DELAY_MS = 800

// The live feed updates the store every ~2s; writing localStorage on each update is
// wasted work. Coalesce writes and flush when the page is hidden or closed.
const pendingWrites = new Map()
let writeTimer = null
let storageOff = false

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
    if (storageOff) return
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
      merge: (persistedState, currentState) => ({ ...currentState, ...restoreState(persistedState, currentState) }),
      partialize: (s) => ({
        settings: s.settings,
        filters: s.filters,
        timelineMode: s.timelineMode,
        onboardingSeen: s.onboardingSeen,
        myHousehold: s.myHousehold,
        plan: s.plan,
        scenarios: s.scenarios,
        dismissedBanners: s.dismissedBanners,
        joinedChallenges: s.joinedChallenges,
        reportsGenerated: s.reportsGenerated,
        notifications: s.notifications.slice(0, LIST_KEPT),
        chatHistory: s.chatHistory.slice(-CHAT_KEPT).filter((m) => m.content).map(({ streaming: _s, ...m }) => m),
        alerts: s.alerts.slice(0, LIST_KEPT),
      }),
    }
  )
)


/** Forget everything saved on this device and stop saving, so "Reset everything" sticks. */
export function eraseSavedState() {
  storageOff = true
  clearTimeout(writeTimer)
  writeTimer = null
  pendingWrites.clear()
  localStorage.removeItem(STORAGE_KEY)
}

// Keep user-level data in sync across open tabs. View state (filters, page, timeline) stays
// per-tab so one tab doesn't rearrange another.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return
    try {
      const s = useGridStore.getState()
      const next = sharedState(JSON.parse(event.newValue)?.state, s)
      // A reply still streaming here is newer than whatever the other tab saved.
      if (s.chatHistory.some((m) => m.streaming)) next.chatHistory = s.chatHistory
      // Applying triggers our own write (and a storage event in the other tab), so only do it
      // when something shared actually changed, or the two tabs would echo writes forever.
      const changed = Object.keys(next).filter((k) => JSON.stringify(next[k]) !== JSON.stringify(sharedState({ [k]: s[k] }, s)[k]))
      if (!changed.length) return
      useGridStore.setState(Object.fromEntries(changed.map((k) => [k, next[k]])))
    } catch {
      // Ignore malformed payloads from other versions of the app
    }
  })
}
