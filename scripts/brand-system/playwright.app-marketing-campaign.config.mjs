import { fileURLToPath } from 'node:url'

import { defineConfig } from '@playwright/test'

// redesign browser evidence for the detail of a campaign that has no `status` (Marketing/CampaignDetail and its
// General and contact tabs) opened from the /marketing/campaign table, on its own port (5198) so the shared 3018 fixtures and
// the other isolated batches stay untouched.
export default defineConfig({
  testDir: '../../e2e/brand-system-app',
  testMatch: ['marketing-campaign-detail.spec.js'],
  outputDir: '../../test-results/brand-system-app-marketing-campaign',
  timeout: 180000,
  expect: { timeout: 90000 },
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5198',
    browserName: 'chromium',
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure'
  },
  webServer: {
    cwd: fileURLToPath(new URL('../../', import.meta.url)),
    command: 'node node_modules/vite/bin/vite.js --config scripts/brand-system/app-marketing-campaign.vite.config.mjs',
    url: 'http://127.0.0.1:5198/login',
    reuseExistingServer: false,
    timeout: 120000
  }
})
