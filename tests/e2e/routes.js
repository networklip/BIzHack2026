// Every route the app serves (heading = text the page's h1 must contain), and the legacy URLs
// that must redirect. Kept in step with src/store/navigation.js.
const ROUTES = [
  { path: '/', heading: 'Home' },
  { path: '/grid/city', heading: 'City' },
  { path: '/grid/stress', heading: 'Grid stress' },
  { path: '/grid/map', heading: 'Map' },
  { path: '/insights/analytics', heading: 'Analytics' },
  { path: '/insights/analytics?tab=heatmap', heading: 'Analytics' },
  { path: '/insights/households', heading: 'Households' },
  { path: '/household/HH-06', heading: 'Kumar Family' },
  { path: '/household/HH-13?tab=bill', heading: 'Heavy Forge' },
  { path: '/community', heading: 'Community' },
  { path: '/community?tab=challenges', heading: 'Community' },
  { path: '/profile', heading: 'Profile' },
]

const REDIRECTS = [
  ['/hero', '/'],
  ['/city', '/grid/city'],
  ['/stress', '/grid/stress'],
  ['/globe', '/grid/map'],
  ['/analytics', '/insights/analytics'],
  ['/heatmap', '/insights/analytics?tab=heatmap'],
  ['/comparison', '/insights/households'],
  ['/efficiency', '/insights/households?view=gauges'],
  ['/detail?household=3', '/household/HH-03'],
  ['/detail', '/household/HH-06'],
  ['/leaderboard', '/community?tab=leaderboard'],
  ['/challenges', '/community?tab=challenges'],
]

module.exports = { ROUTES, REDIRECTS }
