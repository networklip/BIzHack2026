// The things people come here to do.
const { readFileSync } = require('node:fs')
const { test, expect, open } = require('./fixtures')

test('a triggered event is detected within seconds and can be triaged', async ({ page }) => {
  await open(page, { path: '/grid/stress', heading: 'Grid stress' })
  await page.getByRole('button', { name: /trigger (a demo )?event/i }).first().click()
  await page.getByRole('dialog', { name: 'Demo events' }).getByRole('button', { name: 'Start' }).first().click()
  await expect(page.getByRole('link', { name: /open alerts/ })).not.toHaveAccessibleName(/^0 open alerts/, { timeout: 10_000 })
  await page.keyboard.press('Escape')
  await page.locator('main li button').filter({ hasText: /ANOMALY|OUTAGE/ }).first().click()
  const details = page.getByRole('dialog')
  await details.getByRole('button', { name: /acknowledge/i }).click()
  await expect(page.getByRole('button', { name: /Acknowledged [1-9]/ })).toBeVisible()
})

test('set a bill target, build a plan, and see both after a reload', async ({ page }) => {
  await open(page, { path: '/', heading: 'Home' })
  await page.getByRole('link', { name: /set a monthly bill target/i }).click()
  await expect(page).toHaveURL(/HH-06\?tab=plan/)
  const input = page.getByLabel('Monthly bill target (₹)')
  for (const bad of ['', 'abc', '12', '150.5', '-500']) {
    await input.fill(bad)
    await input.press('Enter')
    await expect(page.locator('main').getByRole('alert'), `"${bad}"`).toContainText('whole number of rupees')
  }
  await input.fill('₹15,000')
  await input.press('Enter')
  await expect(page.locator('main')).toContainText(/(over|under) the target/)
  await page.getByRole('switch', { name: /Add to plan: Switch to the Green tariff/ }).click()
  await expect(page.locator('main')).toContainText('−₹3,120')
  await page.waitForTimeout(1000) // saved within 800 ms
  await page.reload()
  await expect(page.getByRole('switch', { name: /Add to plan: Switch to the Green tariff/ })).toBeChecked()
  await page.goto('/')
  await expect(page.getByRole('link', { name: /over the target|under the target/ })).toContainText('₹15,000')
  await page.goto('/household/HH-02?tab=plan')
  await expect(page.getByLabel('Monthly bill target (₹)')).toBeVisible() // other homes are untouched
  await page.goto('/household/HH-06?tab=plan')
  await page.getByRole('button', { name: 'Remove' }).click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.locator('main')).toContainText('₹15,000')
})

test('exports exactly the households on screen', async ({ page }) => {
  await open(page, { path: '/insights/households', heading: 'Households' })
  await page.getByRole('button', { name: 'Industrial', exact: true }).click()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV' }).click()])
  expect(download.suggestedFilename()).toMatch(/^GridPulse_Households_simulated_\d{4}-\d\d-\d\d\.csv$/)
  const lines = readFileSync(await download.path(), 'utf8').replace(/^\ufeff/, '').split('\n')
  expect(lines[0]).toMatch(/^Meter,Name,Type/)
  expect(lines.slice(1).map((l) => l.split(',')[0]).sort()).toEqual(['HH-03', 'HH-13', 'HH-15'])
})

test('downloads a household PDF', async ({ page }) => {
  await open(page, { path: '/household/HH-06', heading: 'Kumar Family' })
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 45_000 }), page.getByRole('button', { name: 'PDF', exact: true }).click()])
  const pdf = readFileSync(await download.path())
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')
  expect(pdf.length).toBeGreaterThan(5000)
})

test('the bill simulator and the household pages agree', async ({ page }) => {
  await open(page, { path: '/household/HH-06?tab=bill', heading: 'Kumar Family' })
  await page.getByRole('button', { name: /apply ai plan/i }).click()
  await expect(page.locator('main')).toContainText('₹17,161')
  await expect(page.locator('main')).not.toContainText(/NaN|undefined|Infinity/)
})

test('the assistant answers, acts, and stays out of the way until asked', async ({ page }) => {
  const chunks = []
  page.on('request', (r) => { if (/ChatPanel/.test(r.url())) chunks.push(r.url()) })
  await open(page, { path: '/', heading: 'Home' })
  expect(chunks).toEqual([])
  await page.getByRole('button', { name: 'Open the AI assistant' }).click()
  const input = page.getByLabel('Message the assistant')
  await input.fill('How can my home save money?')
  await input.press('Enter')
  await expect(page.getByRole('log')).toContainText('HH-06', { timeout: 10_000 })
  await expect(page.getByRole('button', { name: 'Send message' })).toBeVisible({ timeout: 10_000 })
  await input.fill('open the stress page')
  await input.press('Enter')
  await expect(page).toHaveURL(/\/grid\/stress/, { timeout: 10_000 })
})

test('search opens from the keyboard and goes to a household', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'needs a keyboard')
  await open(page, { path: '/', heading: 'Home' })
  await page.keyboard.press('Control+k')
  await page.keyboard.type('forge')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/HH-13/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('the guided tour stays paused, and Escape leaves it', async ({ page }) => {
  await open(page, { path: '/profile', heading: 'Profile' })
  await page.getByRole('button', { name: /start tour/i }).click()
  await page.getByRole('button', { name: /pause/i }).click()
  const url = page.url()
  await page.waitForTimeout(9000) // longer than one stop
  expect(page.url()).toBe(url)
  await expect(page.getByRole('button', { name: /resume|play/i })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /resume|play/i })).toHaveCount(0)
})

test('reset clears everything saved and it stays cleared', async ({ page }) => {
  await open(page, { path: '/household/HH-06?tab=plan', heading: 'Kumar Family' })
  await page.getByRole('group', { name: 'Suggested targets' }).getByRole('button').first().click()
  await page.waitForTimeout(1000)
  await page.goto('/profile')
  await page.getByRole('button', { name: /^Reset/ }).click()
  await Promise.all([page.waitForEvent('load'), page.getByRole('dialog').getByRole('button', { name: /reset/i }).click()])
  await page.waitForTimeout(1200)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('gridpulse-v3') || '{}').state?.plan?.budgets ?? {})).toEqual({})
})

test('every stop of the guided tour gets its full time', async ({ page }) => {
  await open(page, { path: '/profile', heading: 'Profile' })
  await page.getByRole('button', { name: /start tour/i }).click()
  const stop = page.getByRole('region', { name: 'Guided tour' }).locator('.gp-label').first()
  await expect(stop).toContainText('2', { timeout: 12_000 })
  await page.waitForTimeout(4000)
  await expect(stop).toContainText('2') // it used to run straight on to the third
})

test('links to a section land on that section', async ({ page }) => {
  const top = (sel) => page.locator(sel).evaluate((el) => Math.round(el.getBoundingClientRect().top))
  await open(page, { path: '/grid/stress#planner', heading: 'Grid stress' })
  await expect.poll(() => page.locator('#planner').isVisible()).toBe(true)
  await expect(page.locator('#planner')).toBeInViewport({ ratio: 0.5 })
  expect(await top('#planner')).toBeGreaterThanOrEqual(44) // clear of the sticky strip
  await page.goto('/')
  await page.getByRole('link', { name: /open alerts/ }).click()
  await expect(page.getByRole('heading', { name: 'Alert triage' })).toBeInViewport()
})

test('shortcuts still work after clicking the page', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'needs a keyboard')
  await open(page, { path: '/community', heading: 'Community' })
  await page.locator('main h1').click()
  await page.keyboard.press('ArrowLeft')
  await expect(page).toHaveURL(/mode=replay/)
})

test('an unknown address is not called Home', async ({ page }) => {
  await open(page, { path: '/no/such/page', heading: 'Page not found' })
  await expect(page).toHaveTitle(/^Page not found/)
  await expect(page.locator('nav [aria-current="page"]')).toHaveCount(0)
})

test('households can be compared at every size', async ({ page }) => {
  await open(page, { path: '/insights/households', heading: 'Households' })
  const boxes = page.getByRole('checkbox', { name: /^Compare HH/ })
  for (let k = 0; k < 4; k++) await boxes.nth(k).check()
  await expect(page.getByText(/can be compared at once/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Compare typical days' })).toBeAttached()
  await expect(boxes.and(page.locator(':checked'))).toHaveCount(3)
  await expect(page).toHaveURL(/\/insights\/households$/) // ticking a box doesn't open the household
})

test('the map opens a city with all of its meters', async ({ page }) => {
  await open(page, { path: '/grid/map?zone=South', heading: 'Map' })
  await page.getByRole('button', { name: /Show Delhi in the City view/ }).click()
  await expect(page).toHaveURL((u) => u.pathname === '/grid/city' && u.search === '?city=Delhi')
  await expect(page.locator('main')).not.toContainText('No meters match')
})
