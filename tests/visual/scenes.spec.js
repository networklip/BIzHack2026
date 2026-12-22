// WebGL scenes, run separately because software rendering is slow:
//   npx playwright test -c playwright.visual.config.js
const { test, expect, open } = require('../e2e/fixtures')

/** Size of a screenshot in kB. A blank or lost scene is one flat colour, which compresses to a few kB. */
const detail = async (canvas) => (await canvas.screenshot()).length / 1000

for (const [name, path, heading] of [['city', '/grid/city', 'City'], ['terrain', '/insights/analytics?tab=heatmap', 'Analytics']]) {
  test(`the 3D ${name} draws`, async ({ page }) => {
    await open(page, { path, heading })
    if (name === 'terrain') await page.getByRole('button', { name: '3D terrain' }).click()
    const canvas = page.locator('main canvas').first()
    await expect(canvas).toBeVisible({ timeout: 20_000 })
    await expect.poll(() => detail(canvas), { timeout: 30_000 }).toBeGreaterThan(25)
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` })
  })
}
