// Manual visual check of the WebGL scenes (not part of the default suite): run with
//   npx playwright test -c playwright.visual.config.js
const { test, expect } = require('@playwright/test')
const OUT = process.env.SHOT_DIR || 'test-results'
test('3D city and terrain render', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.addInitScript(() => localStorage.setItem('gridpulse-v3', JSON.stringify({ state: { onboardingSeen: true }, version: 0 })))
  await page.goto('/grid/city')
  const canvas = page.locator('main canvas').first()
  await expect(canvas).toBeVisible({ timeout: 20000 })
  await page.waitForTimeout(4000)
  await page.screenshot({ path: OUT + '/city.png' })
  const lit = await canvas.evaluate((c) => { const g = c.getContext('webgl2') || c.getContext('webgl'); return Boolean(g) })
  await page.goto('/insights/analytics?tab=heatmap')
  await page.getByRole('button', { name: '3D terrain' }).click()
  await expect(page.locator('main canvas').first()).toBeVisible({ timeout: 20000 })
  await page.waitForTimeout(4000)
  await page.screenshot({ path: OUT + '/terrain.png' })
  expect(errors).toEqual([])
  expect(lit).toBe(true)
})
