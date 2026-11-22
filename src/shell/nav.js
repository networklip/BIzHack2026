import { Home, Building2, Activity, Map as MapIcon, LineChart, Users, House, Trophy, Zap, Sparkles } from 'lucide-react'

/**
 * Navigation model: four groups, eight pages. `clock: true` pages read the shared clock,
 * so the replay control in the status strip applies to them; on the others it is read-only.
 */
export const NAV_GROUPS = [
  { id: 'home', label: 'Home', icon: Home, items: [
    { page: 'home', label: 'Home', icon: Home, key: '1', description: 'Your home and the fleet at a glance' },
  ] },
  { id: 'grid', label: 'Grid', icon: Zap, items: [
    { page: 'city', label: 'City', icon: Building2, key: '2', description: '3D city: one building per meter' },
    { page: 'stress', label: 'Stress', icon: Activity, key: '3', description: 'Grid stress, load shedding, alert triage' },
    { page: 'map', label: 'Map', icon: MapIcon, key: '4', description: 'The fleet across Indian cities' },
  ] },
  { id: 'insights', label: 'Insights', icon: Sparkles, items: [
    { page: 'analytics', label: 'Analytics', icon: LineChart, key: '5', description: 'Forecast, anomalies, clusters, heatmap' },
    { page: 'households', label: 'Households', icon: Users, key: '6', description: 'Compare every meter' },
    { page: 'household', label: 'My home', icon: House, key: '7', description: 'Usage, bill and insights for your household' },
  ] },
  { id: 'community', label: 'Community', icon: Trophy, items: [
    { page: 'community', label: 'Community', icon: Trophy, key: '8', description: 'Leaderboard and challenges' },
  ] },
]

export const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g.id })))

export const PAGE_META = {
  home: { title: 'Home', clock: true },
  city: { title: 'City', clock: true },
  stress: { title: 'Grid stress', clock: true },
  map: { title: 'Map', clock: true },
  analytics: { title: 'Analytics', clock: true },
  households: { title: 'Households', clock: true },
  household: { title: 'Household', clock: true },
  community: { title: 'Community', clock: false },
  profile: { title: 'Profile', clock: false },
  styleguide: { title: 'Styleguide', clock: false },
}

export const groupOf = (page) => NAV_ITEMS.find((i) => i.page === page)?.group || null
