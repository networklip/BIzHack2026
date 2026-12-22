/**
 * Validation for state that comes back from localStorage or from another tab. It may have been
 * written by an older version of the app or edited by hand, so every field is checked before it
 * reaches a page. Each reader returns a safe value, falling back to what the app already has.
 */
import { HOUSEHOLDS } from '../data/households'
import { SCENARIO_TYPES } from '../sim/scenarios'
import { mergeSettings, normalizeJoined, normalizePlan, DEFAULT_FILTERS } from './uiSlice'
import { makeAlert } from './alertSlice'

export const ZONES = ['North', 'South', 'East', 'West']
export const TYPES = ['Residential', 'Commercial', 'Industrial']
export const CITIES = [...new Set(HOUSEHOLDS.map((h) => h.city))]
export const CHAT_KEPT = 30
export const LIST_KEPT = 50

const list = (v) => (Array.isArray(v) ? v : [])
const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v)
const oneOf = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback)

export function cleanFilters(f, fallback = DEFAULT_FILTERS) {
  const s = isObject(f) ? f : {}
  return {
    zone: oneOf(s.zone, ['all', ...ZONES], 'all'),
    type: oneOf(s.type, ['all', ...TYPES], 'all'),
    city: oneOf(s.city, ['all', ...CITIES], 'all'),
    hour: Number.isInteger(s.hour) && s.hour >= 0 && s.hour <= 23 ? s.hour : fallback.hour,
  }
}

export const cleanScenarios = (v) => list(v).filter((s) => isObject(s) && Object.hasOwn(SCENARIO_TYPES, s.type)
  && typeof s.id === 'string' && Number.isFinite(s.startT) && Number.isFinite(s.endT))

export const cleanNotifications = (v) => list(v)
  .filter((n) => isObject(n) && typeof n.id === 'string' && typeof n.message === 'string' && Number.isFinite(Date.parse(n.timestamp)))
  .slice(0, LIST_KEPT)

export const cleanChat = (v) => list(v)
  .filter((m) => isObject(m) && typeof m.id === 'string' && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content)
  .map((m) => ({ ...m, actions: list(m.actions).filter((a) => typeof a === 'string') }))
  .slice(-CHAT_KEPT)

export const cleanAlerts = (v) => list(v).filter(isObject).map(makeAlert).slice(0, LIST_KEPT)

/** State that belongs to the viewer rather than to one tab: kept the same in every open tab. */
export function sharedState(source, current) {
  const s = isObject(source) ? source : {}
  const has = (k) => s[k] !== undefined && s[k] !== null
  return {
    settings: mergeSettings(has('settings') ? s.settings : current.settings),
    onboardingSeen: has('onboardingSeen') ? Boolean(s.onboardingSeen) : current.onboardingSeen,
    myHousehold: oneOf(s.myHousehold, HOUSEHOLDS.map((h) => h.id), current.myHousehold),
    plan: has('plan') ? normalizePlan(s.plan) : current.plan,
    scenarios: has('scenarios') ? cleanScenarios(s.scenarios) : current.scenarios,
    joinedChallenges: has('joinedChallenges') ? normalizeJoined(s.joinedChallenges) : current.joinedChallenges,
    reportsGenerated: Number.isInteger(s.reportsGenerated) ? s.reportsGenerated : current.reportsGenerated,
    alerts: has('alerts') ? cleanAlerts(s.alerts) : current.alerts.slice(0, LIST_KEPT),
    notifications: has('notifications') ? cleanNotifications(s.notifications) : current.notifications.slice(0, LIST_KEPT),
    chatHistory: has('chatHistory') ? cleanChat(s.chatHistory) : current.chatHistory,
  }
}

/** Everything restored on load: the shared state plus this tab's own view. */
export function restoreState(source, current) {
  const s = isObject(source) ? source : {}
  return {
    ...sharedState(s, current),
    filters: cleanFilters(s.filters, current.filters),
    timelineMode: oneOf(s.timelineMode, ['live', 'replay'], 'live'),
    dismissedBanners: list(s.dismissedBanners).filter((k) => typeof k === 'string').slice(-20),
  }
}
