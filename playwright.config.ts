import { defineConfig, devices } from '@playwright/test';

/**
 * Emulated phones, not physical ones: Chromium stands in for Android Chrome, WebKit for iOS Safari.
 * Needs the H5 and the mock running. `npm test` starts both; to run this alone, `docker compose up` first.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'reports/e2e-artifacts',
  fullyParallel: true,
  forbidOnly: true,
  retries: 0, // a test that only passes the second time is a failure worth seeing
  timeout: 60_000,
  expect: { timeout: 6_000 },
  reporter: [['list'], ['json', { outputFile: process.env.E2E_JSON ?? 'reports/e2e.json' }]],
  use: {
    baseURL: process.env.H5_ORIGIN ?? 'http://localhost:8080',
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    actionTimeout: 6_000,
    serviceWorkers: 'block', // request interception needs this; the specs about offline use turn it back on
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'android', use: devices['Pixel 7'], testIgnore: /perf/ },
    { name: 'iphone', use: devices['iPhone 14'], testIgnore: /perf/ },
    { name: 'perf', use: devices['Pixel 7'], testMatch: /perf/ },
  ],
});
