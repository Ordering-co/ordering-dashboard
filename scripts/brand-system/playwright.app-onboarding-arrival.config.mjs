import { fileURLToPath } from 'node:url'

import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: '../../e2e/brand-system-app',
  // the batch owns one spec here, on its own port.
  testMatch: 'onboarding-arrival.spec.js',
  outputDir: '../../test-results/brand-system-app-onboarding-arrival',
  timeout: 180000,
  expect: { timeout: 60000 },
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4333',
    browserName: 'chromium',
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure'
  },
  webServer: {
    cwd: fileURLToPath(new URL('../../', import.meta.url)),
    command: 'node node_modules/vite/bin/vite.js --config scripts/brand-system/app-onboarding-arrival.vite.config.mjs',
    url: 'http://127.0.0.1:4333/login',
    reuseExistingServer: false,
    timeout: 120000
  }
})
