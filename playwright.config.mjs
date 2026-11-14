import { defineConfig } from '@playwright/test'

// SMOKE_URL points the suite at an already-running server (e.g. a Vercel preview);
// otherwise Playwright starts the Vite dev server itself.
const baseURL = process.env.SMOKE_URL || 'http://localhost:3000'
// No browser download needed on Windows: use the installed Edge (override with PW_CHANNEL).
const channel = process.env.PW_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined)

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: /.*\.spec\.mjs$/,
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL, channel, trace: 'off' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
  ],
  webServer: process.env.SMOKE_URL ? undefined : {
    command: 'npm run dev -- --port 3000 --strictPort',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
