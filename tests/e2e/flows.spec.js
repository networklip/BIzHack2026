const { test, expect } = require('@playwright/test')
const { ROUTES } = require('./routes')

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      if (!sessionStorage.getItem('gp-flow-init')) {
        localStorage.clear()
        localStorage.setItem('gridpulse-v3', JSON.stringify({ state: { onboardingSeen: true }, version: 0 }))
        sessionStorage.setItem('gp-flow-init', '1')
      }
    } catch { /* ignore */ }
  })
})

test('triggering a demo event raises an alert within seconds', async ({ page }) => {
  await page.goto('/grid/stress')
  await expect(page.locator('main h1')).toHaveText(/grid stress/i)
  const menu = page.getByRole('button', { name: /trigger (a demo )?event/i })
  await menu.click()
  const started = Date.now()
  await page.getByRole('dialog', { name: 'Demo events' }).getByRole('button', { name: 'Start' }).first().click()
  const alerts = page.getByRole('link', { name: /open alerts/ })
  await expect(alerts).not.toHaveAccessibleName(/^0 open alerts/, { timeout: 10_000 })
  expect(Date.now() - started).toBeLessThan(10_000)
  await expect(page.locator('main').getByText(/ANOMALY|OUTAGE|GRID/).first()).toBeVisible()
})

test('the on-device assistant answers and drives the dashboard', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open the AI assistant' }).click()
  const input = page.getByLabel('Message the assistant')
  await input.fill('How can my home save money?')
  await input.press('Enter')
  await expect(page.getByRole('log')).toContainText('HH-06', { timeout: 10_000 })
  // A new message is accepted once the answer has finished streaming.
  await expect(page.getByRole('button', { name: 'Send message' })).toBeVisible({ timeout: 10_000 })
  await input.fill('open the stress page')
  await input.press('Enter')
  await expect(page).toHaveURL(/\/grid\/stress/, { timeout: 10_000 })
})

test('content starts within 110px of the top on every page', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'measured at 1440x900')
  for (const route of ROUTES) {
    await page.goto(route.path)
    const h1 = page.locator('main h1').first()
    await expect(h1).toBeVisible({ timeout: 15_000 })
    const top = await h1.evaluate((el) => el.getBoundingClientRect().top)
    expect(top, route.path).toBeLessThanOrEqual(110)
  }
})

test('no page scrolls sideways on a phone', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'phone layout only')
  for (const route of ROUTES) {
    await page.goto(route.path)
    await expect(page.locator('main h1').first()).toBeVisible({ timeout: 15_000 })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow, route.path).toBeLessThanOrEqual(0)
  }
})
