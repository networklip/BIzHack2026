const { test, expect } = require('@playwright/test')
const AxeBuilder = require('@axe-core/playwright').default
const { ROUTES } = require('./routes')

// axe on the styleguide (every primitive) and on every route. Contrast and target-size are
// the rules the plan calls out; the full WCAG 2.1 AA set runs too.
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async function scan(page) {
  const results = await new AxeBuilder({ page }).withTags(TAGS)
    .exclude('canvas') // WebGL scenes are images with text alternatives; axe can't inspect them
    .analyze()
  return results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try { if (!localStorage.getItem('gp-a11y-init')) { localStorage.clear(); localStorage.setItem('gp-a11y-init', '1'); localStorage.setItem('gridpulse-v3', JSON.stringify({ state: { onboardingSeen: true }, version: 0 })) } } catch { /* ignore */ }
  })
})

// /styleguide only exists in dev builds; these tests skip against a production build.
async function openStyleguide(page) {
  await page.goto('/styleguide')
  await page.locator('main h1').first().waitFor({ timeout: 15_000 })
  test.skip(!/styleguide/i.test(await page.locator('main h1').first().innerText()), 'styleguide is dev-only')
}

test('styleguide has no axe violations', async ({ page }) => {
  await openStyleguide(page)
  await expect(page.locator('h1')).toContainText('Styleguide')
  for (const tab of ['Controls', 'Readouts', 'Data', 'Overlays']) {
    await page.getByRole('tab', { name: tab }).click()
    expect(await scan(page), tab).toEqual([])
  }
})

test('dialog traps focus, closes on Escape and restores focus', async ({ page }) => {
  await openStyleguide(page)
  await page.getByRole('tab', { name: 'Overlays' }).click()
  const trigger = page.getByRole('button', { name: 'Open dialog' })
  await trigger.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  for (let k = 0; k < 6; k++) {
    await page.keyboard.press('Tab')
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true)
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
})

test('tabs move with arrow keys', async ({ page }) => {
  await openStyleguide(page)
  await page.getByRole('tab', { name: 'Controls' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: 'Readouts' })).toBeFocused()
  await expect(page.getByRole('tab', { name: 'Readouts' })).toHaveAttribute('aria-selected', 'true')
})

for (const route of ROUTES) {
  test(`axe: ${route.path}`, async ({ page }) => {
    test.skip(!process.env.A11Y_ALL, 'set A11Y_ALL=1 to scan every route')
    await page.goto(route.path)
    await page.waitForTimeout(1500)
    expect(await scan(page)).toEqual([])
  })
}
