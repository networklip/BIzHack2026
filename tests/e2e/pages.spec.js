// Every page, at the project's own viewport: loads cleanly, fits the screen, passes axe.
const AxeBuilder = require('@axe-core/playwright').default
const { test, expect, PAGES, OLD_LINKS, open } = require('./fixtures')

const axe = async (page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).exclude('canvas').analyze()
  return violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)
}
const sideways = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

for (const p of PAGES) {
  test(`${p.path} loads, fits and is accessible`, async ({ page }, info) => {
    await open(page, p)
    if (info.project.name === 'desktop') expect((await page.locator('main h1').first().boundingBox()).y).toBeLessThanOrEqual(110)
    await page.waitForTimeout(2200) // at least one engine tick
    expect(await sideways(page), 'sideways scroll').toBeLessThanOrEqual(0)
    expect(await axe(page)).toEqual([])
  })
}

test('old links still work', async ({ page }) => {
  for (const [from, to] of OLD_LINKS) {
    await page.goto(from)
    await expect(page, from).toHaveURL((u) => u.pathname + u.search === to)
  }
})

test('the layout holds at in-between widths', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'sets its own sizes')
  for (const width of [320, 600, 768, 1024, 1180, 1300]) {
    await page.setViewportSize({ width, height: 800 })
    for (const path of ['/', '/grid/stress', '/insights/households', '/household/HH-06?tab=plan']) {
      await page.goto(path)
      await page.locator('main h1').first().waitFor()
      expect(await sideways(page), `${path} at ${width}px`).toBeLessThanOrEqual(0)
    }
  }
})

test('bad links explain themselves and lead somewhere', async ({ page }) => {
  await open(page, { path: '/household/HH-77', heading: 'No such household' })
  await expect(page.locator('main')).toContainText('HH-77')
  await page.getByRole('link', { name: 'All households' }).click()
  await expect(page).toHaveURL(/\/insights\/households$/)
  await open(page, { path: '/no/such/page', heading: 'Page not found' })
  expect(await axe(page)).toEqual([])
})

test.describe('with damaged saved data', () => {
  test.use({ saved: '{"state":{"alerts":"x","settings":5,"plan":[1],"filters":{"zone":"Moon"},"chatHistory":{"a":1},"onboardingSeen":true},"version":0}' })
  test('every section still opens', async ({ page }) => {
    for (const p of PAGES.filter((x) => !x.path.includes('?'))) await open(page, p)
  })
})

// The styleguide exists in dev builds only.
test('every shared component is accessible', async ({ page }) => {
  await page.goto('/styleguide')
  await page.locator('main h1').first().waitFor()
  test.skip(!/styleguide/i.test(await page.locator('main h1').first().innerText()), 'dev build only')
  for (const tab of ['Controls', 'Readouts', 'Data', 'Overlays']) {
    await page.getByRole('tab', { name: tab }).click()
    expect(await axe(page), tab).toEqual([])
  }
  await page.getByRole('tab', { name: 'Controls' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: 'Readouts' })).toBeFocused()
  await page.getByRole('tab', { name: 'Overlays' }).click()
  const trigger = page.getByRole('button', { name: 'Open dialog' })
  await trigger.click()
  const dialog = page.getByRole('dialog')
  for (let k = 0; k < 6; k++) {
    await page.keyboard.press('Tab')
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true)
  }
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
})
