import { fileURLToPath } from 'node:url'

import { defineConfig } from '@playwright/test'

// redesign the batch owns its spec here; the shared 3018 suite keeps its own config.
export default defineConfig({
  testDir: '../../e2e/brand-system-app',
  testMatch: ['l4-c2-whatsapp-brand-create.spec.js', 'l4-c2-whatsapp-bots-list.spec.js', 'l4-c2-whatsapp-bot-settings.spec.js', 'l4-c2-whatsapp-bot-create.spec.js'],
  outputDir: '../../test-results/brand-system-app-whatsapp-brand-create',
  timeout: 120000,
  expect: { timeout: 90000 },
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5182',
    browserName: 'chromium',
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure'
  },
  webServer: {
    cwd: fileURLToPath(new URL('../../', import.meta.url)),
    command: 'node node_modules/vite/bin/vite.js --config scripts/brand-system/app-whatsapp-brand-create.vite.config.mjs',
    url: 'http://127.0.0.1:5182/connect/whatsapp-bots',
    reuseExistingServer: false,
    timeout: 120000
  }
})
