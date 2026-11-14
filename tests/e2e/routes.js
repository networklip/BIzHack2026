// Every route the app serves, and the legacy URLs that must redirect. Updated with the IA.
const ROUTES = [
  { path: '/' }, { path: '/city' }, { path: '/analytics' }, { path: '/heatmap' }, { path: '/comparison' },
  { path: '/detail' }, { path: '/efficiency' }, { path: '/stress' }, { path: '/globe' },
  { path: '/leaderboard' }, { path: '/challenges' }, { path: '/profile' },
]
const REDIRECTS = [['/hero', '/']]
module.exports = { ROUTES, REDIRECTS }
