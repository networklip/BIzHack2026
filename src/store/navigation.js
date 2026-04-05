export const PAGE_ROUTE_MAP = {
  hero: '/',
  city: '/city',
  analytics: '/analytics',
  heatmap: '/heatmap',
  comparison: '/comparison',
  detail: '/detail',
  efficiency: '/efficiency',
  stress: '/stress',
  globe: '/globe',
  leaderboard: '/leaderboard',
  challenges: '/challenges',
  profile: '/profile',
}

const ROUTE_PAGE_MAP = Object.fromEntries(
  Object.entries(PAGE_ROUTE_MAP).map(([page, route]) => [route, page])
)

export function pageToPath(page) {
  if (!page) return PAGE_ROUTE_MAP.hero
  return PAGE_ROUTE_MAP[page] || (page === 'hero' ? '/' : `/${page}`)
}

export function pathToPage(pathname) {
  const normalized = pathname && pathname !== '/'
    ? pathname.replace(/\/+$/, '')
    : '/'

  if (normalized === '/hero') return 'hero'
  return ROUTE_PAGE_MAP[normalized] || 'hero'
}
