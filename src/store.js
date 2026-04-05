/**
 * GridPulse V3 — Decomposed Zustand Store
 * Combines UI, Data, and Alert slices for a modular architecture.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createUISlice, DEFAULT_SETTINGS, mergeSettings } from './store/uiSlice'
import { createDataSlice, DEFAULT_KPIS, mergeKpis } from './store/dataSlice'
import { createAlertSlice, makeAlert } from './store/alertSlice'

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
      name: 'gridpulse-v3',
      merge: (persistedState, currentState) => {
        const source = persistedState && typeof persistedState === 'object' ? persistedState : {}
        const alerts = Array.isArray(source.alerts)
          ? source.alerts.filter((a) => a && typeof a === 'object').map((a) => makeAlert(a)).slice(0, 50)
          : currentState.alerts
        
        // Using DEFAULT values directly to ensure no undefined property errors
        const DEFAULT_FILTERS = { zone: 'all', type: 'all', hour: 14, date: null }
        return {
          ...currentState,
          ...source,
          filters: { ...DEFAULT_FILTERS, ...(source.filters || currentState.filters) },
          kpis: mergeKpis(source.kpis || currentState.kpis),
          settings: mergeSettings(source.settings || currentState.settings),
          alerts,
        }
      },
      partialize: (s) => ({
        theme: s.theme,
        settings: s.settings,
        filters: s.filters,
        selectedHousehold: s.selectedHousehold,
        timelineMode: s.timelineMode,
        onboardingSeen: s.onboardingSeen,
        focusedCityId: s.focusedCityId,
        notifications: s.notifications.slice(0, 50),
        chatHistory: s.chatHistory.slice(-20),
        alerts: s.alerts.slice(0, 50),
      }),
    }
  )
)
