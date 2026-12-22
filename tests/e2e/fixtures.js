const base = require('@playwright/test')

/** Every page (heading = text its h1 contains) and every old link that must still work. */
const PAGES = [
  { path: '/', heading: 'Home' },
  { path: '/grid/city', heading: 'City' },
  { path: '/grid/stress', heading: 'Grid stress' },
  { path: '/grid/map', heading: 'Map' },
  { path: '/insights/analytics', heading: 'Analytics' },
  { path: '/insights/analytics?tab=heatmap', heading: 'Analytics' },
  { path: '/insights/households', heading: 'Households' },
  { path: '/insights/households?view=gauges', heading: 'Households' },
  { path: '/household/HH-06', heading: 'Kumar Family' },
  { path: '/household/HH-13?tab=bill', heading: 'Heavy Forge' },
  { path: '/household/HH-06?tab=plan', heading: 'Kumar Family' },
  { path: '/household/HH-06?tab=insights', heading: 'Kumar Family' },
  { path: '/household/HH-06?tab=report', heading: 'Kumar Family' },
  { path: '/community', heading: 'Community' },
  { path: '/community?tab=challenges', heading: 'Community' },
  { path: '/profile', heading: 'Profile' },
]
const OLD_LINKS = [
  ['/hero', '/'], ['/city', '/grid/city'], ['/stress', '/grid/stress'], ['/globe', '/grid/map'],
  ['/analytics', '/insights/analytics'], ['/heatmap', '/insights/analytics?tab=heatmap'],
  ['/comparison', '/insights/households'], ['/efficiency', '/insights/households?view=gauges'],
  ['/detail?household=3', '/household/HH-03'], ['/detail', '/household/HH-06'],
  ['/leaderboard', '/community?tab=leaderboard'], ['/challenges', '/community?tab=challenges'],
]

/**
 * `page` starts as a returning visitor with nothing else saved, and the test fails on any
 * console error, uncaught exception or failed request to this site.
 */
const test = base.test.extend({
  saved: [{ onboardingSeen: true }, { option: true }],
  page: async ({ page, saved }, use) => {
    const problems = []
    page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`) })
    page.on('pageerror', (e) => problems.push(`exception: ${e.message}`))
    page.on('response', (r) => { if (r.status() >= 400 && new URL(r.url()).host === new URL(page.url() || r.url()).host) problems.push(`${r.status()} ${r.url()}`) })
    await page.addInitScript((state) => {
      if (sessionStorage.getItem('gp-test')) return
      sessionStorage.setItem('gp-test', '1')
      localStorage.clear()
      localStorage.setItem('gridpulse-v3', typeof state === 'string' ? state : JSON.stringify({ state, version: 0 }))
    }, saved)
    await use(page)
    base.expect(problems, 'errors while the test ran').toEqual([])
  },
})

const open = async (page, { path, heading }) => {
  await page.goto(path)
  await base.expect(page.locator('main h1').first()).toContainText(heading, { timeout: 15_000 })
}

module.exports = { test, expect: base.expect, PAGES, OLD_LINKS, open }
