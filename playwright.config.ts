import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests',
  testMatch: /\.spec\.ts$/,
  workers: 1,
  timeout: 50000,
  use: {
    baseURL: process.env.MK_URL || 'http://127.0.0.1:4199',
    channel: process.env.MK_BROWSER || 'chrome',
    locale: 'ru-RU',
    timezoneId: 'Asia/Aqtobe',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer:
    process.env.MK_URL || process.env.MK_OFFLINE === '1'
      ? undefined
      : {
          env: { PORT: '4199', MK_TEST_DB: 'memory' },
          command: 'node --import ./tests/clock-fixture.mjs --import tsx src/server/local.ts',
          url: 'http://127.0.0.1:4199/api/health',
          reuseExistingServer: true,
        },
})
