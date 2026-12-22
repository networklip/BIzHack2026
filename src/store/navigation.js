/**
 * Information architecture: 8 pages in four groups, plus Profile.
 *
 *   Home        /                       personal + fleet overview
 *   Grid        /grid/city /grid/stress /grid/map
 *   Insights    /insights/analytics /insights/households /household/:id
 *   Community   /community              leaderboard + challenges (tabs)
 *   Profile     /profile                (top-right menu)
 *
 * Old URLs redirect (see LEGACY_REDIRECTS). Page keys are what setPage() and the AI
 * assistant's navigate tool accept.
 */

import { HOUSEHOLDS } from '../data/households'

export const PAGE_ROUTE_MAP = {
  home: '/',
  city: '/grid/city',
  stress: '/grid/stress',
  map: '/grid/map',
  analytics: '/insights/analytics',
  households: '/insights/households',
  household: '/household',
  community: '/community',
  profile: '/profile',
  styleguide: '/styleguide',
}

/** Old page keys (from saved settings, the old assistant prompt, deep links) → new pages. */
export const PAGE_ALIASES = {
  hero: 'home',
  globe: 'map',
  heatmap: 'analytics',
  comparison: 'households',
  efficiency: 'households',
  detail: 'household',
  leaderboard: 'community',
  challenges: 'community',
}

/** Aliases that name one tab or view of a page keep it, so "open the heatmap" opens the heatmap. */
export const ALIAS_SEARCH = {
  heatmap: '?tab=heatmap',
  efficiency: '?view=gauges',
  leaderboard: '?tab=leaderboard',
  challenges: '?tab=challenges',
}

/** Legacy path → new location (path + query). `/detail?household=N` is handled separately. */
export const LEGACY_REDIRECTS = {
  '/hero': '/',
  '/city': '/grid/city',
  '/stress': '/grid/stress',
  '/globe': '/grid/map',
  '/analytics': '/insights/analytics',
  '/heatmap': '/insights/analytics?tab=heatmap',
  '/comparison': '/insights/households',
  '/efficiency': '/insights/households?view=gauges',
  '/leaderboard': '/community?tab=leaderboard',
  '/challenges': '/community?tab=challenges',
}

export const householdPath = (id) => `/household/${id}`

export function normalizePage(page) {
  return PAGE_ALIASES[page] || page || 'home'
}

export function pageToPath(page, { household } = {}) {
  const key = normalizePage(page)
  if (key === 'household') return householdPath(household || 'HH-06')
  return PAGE_ROUTE_MAP[key] || '/'
}

export function pathToPage(pathname) {
  const p = pathname && pathname !== '/' ? pathname.replace(/\/+$/, '') : '/'
  if (p === '/') return 'home'
  if (p.startsWith('/household/')) return 'household'
  const hit = Object.entries(PAGE_ROUTE_MAP).find(([, route]) => route === p)
  if (hit) return hit[0]
  const legacy = LEGACY_REDIRECTS[p]
  return legacy ? pathToPage(legacy.split('?')[0]) : p === '/detail' ? 'household' : 'home'
}

/** False for addresses that show the "not found" page, so nothing else claims to be current. */
export function isKnownPath(pathname) {
  const p = pathname && pathname !== '/' ? pathname.replace(/\/+$/, '') : '/'
  if (p.startsWith('/household/')) return validHousehold(householdFromPath(p))
  return p === '/detail' || Object.values(PAGE_ROUTE_MAP).includes(p) || Object.hasOwn(LEGACY_REDIRECTS, p)
}
const validHousehold = (id) => HOUSEHOLDS.some((h) => h.id === id)

/** Household id from a /household/:id path, or null. */
export function householdFromPath(pathname) {
  const m = /^\/household\/(HH-\d{2})\/?$/i.exec(pathname || '')
  return m ? m[1].toUpperCase() : null
}
