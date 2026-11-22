const { test, expect } = require('@playwright/test')
const { ROUTES, REDIRECTS } = require('./routes')

// Loads every route at the project's viewport and fails on any console error, uncaught
// exception or failed same-origin request. WebGL scenes may not render in headless runs;
// those pages are still required to load without errors (they fall back to a list view).

function watch(page) {
  const problems = []
  page.on('console', (msg) => { if (msg.type() === 'error') problems.push(`console: ${msg.text()}`) })
  page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`))
  page.on('requestfailed', (req) => {
    const url = req.url()
    if (url.startsWith(new URL(page.url() || 'http://x').origin) && !/fonts\.g/.test(url)) {
      problems.push(`requestfailed: ${url} ${req.failure()?.errorText}`)
    }
  })
  return problems
}

test.beforeEach(async ({ page }) => {
  // A returning visitor: skip the first-run card so every route renders its content.
  await page.addInitScript(() => {
    try {
      if (!localStorage.getItem('gp-smoke-init')) {
        localStorage.clear()
        localStorage.setItem('gp-smoke-init', '1'); localStorage.setItem('gridpulse-v3', JSON.stringify({ state: { onboardingSeen: true }, version: 0 }))
      }
    } catch { /* storage blocked */ }
  })
})

for (const route of ROUTES) {
  test(`loads ${route.path} without console errors`, async ({ page }) => {
    const problems = watch(page)
    await page.goto(route.path)
    await expect(page.locator('#main-content')).toBeVisible({ timeout: 15_000 })
    if (route.heading && process.env.SMOKE_HEADINGS !== '0') await expect(page.locator('main h1').first()).toContainText(route.heading, { ignoreCase: true, timeout: 15_000 })
    await page.waitForTimeout(2500) // let the simulator tick a few times
    expect(problems, problems.join('\n')).toEqual([])
  })
}

for (const [from, to] of REDIRECTS) {
  test(`redirects ${from} → ${to}`, async ({ page }) => {
    await page.goto(from)
    await expect(page).toHaveURL(new RegExp(`${to.replace(/[?]/g, '\\?')}$`))
  })
}
