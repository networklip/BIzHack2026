const { defineConfig } = require('@playwright/test')
module.exports = defineConfig({
  testDir: 'tests/visual',
  testMatch: /.*\.spec\.js$/,
  timeout: 90_000,
  use: { baseURL: process.env.SMOKE_URL || 'http://localhost:3000', channel: process.env.PW_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined), viewport: { width: 1440, height: 900 }, launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] } },
})
