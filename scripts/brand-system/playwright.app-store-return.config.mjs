import { defineConfig } from '@playwright/test'

// Start app-delivery-2.vite.config.mjs on port 5212 before running this spec.
const origin = process.env.DELIVERY_2_APP_ORIGIN ?? 'http://127.0.0.1:5212'
process.env.DELIVERY_2_APP_ORIGIN = origin

export default defineConfig({
  testDir: '../../e2e/brand-system-app',
  testMatch: 'driver-groups-store-return.spec.js',
  outputDir: '../../test-results/brand-system-app-store-return',
  use: {
    baseURL: origin,
    browserName: 'chromium',
    serviceWorkers: 'block'
  }
})
