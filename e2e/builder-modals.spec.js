import { mkdirSync } from 'node:fs'

import { expect, installAppNetworkBoundary, installSyntheticSession, test } from './brand-system-app/fixtures'
import { modalsSchema } from '../src/@/components-dashboard/src/ui/src/components/Builder/__tests__/modalsSchemaFixture.js'

// browser check of the Builder's Modals tab (list, editor and live preview) at 1440 and 390 px.
// The app runs on a synthetic session (brand-system-app/fixtures) and every call to the API is answered here: nothing real is
// written. A write the mocks don't know is refused and recorded, and each test asserts there were none.
// BUILDER_SHOTS_DIR=<dir> saves one screenshot per scene and width into it.

const API = '/fixture-api/v1/en/brand-fixture'
const SITE = 45
const SHOTS = process.env.BUILDER_SHOTS_DIR

const ok = (result, extra = {}) => ({ json: { error: false, result, ...extra } })
const refuse = (status, codes) => ({ status, json: { error: true, result: codes, error_codes: codes } })

const MODALS = {
  m1: { enabled: true, name: 'App: 15% on the first order', template: 'app', variant: 'a', title: '15% off your first app order', text: 'Get 15% off your first order with the app.', cta_label: 'Open the App', cta_target: 'app_store', trigger: 'delay', delay_seconds: 5, devices: 'mobile' },
  m2: { enabled: true, name: '$12 Meals', template: 'offer', variant: 'b', title: '10% off', text: 'On party trays.', code: 'PARTY10', cta_label: 'Order party trays', cta_target: 'promotions', starts_on: '2999-12-01' },
  m3: { enabled: false, name: 'Thanksgiving hours', template: 'announcement', variant: 'b', eyebrow: 'Holiday', title: 'Our Thanksgiving hours', text: 'Wed · 9am–5pm\nThu · Closed\nFri · 10am–6pm', cta_label: 'See the menu', cta_target: 'url', cta_url: '/store' }
}

async function installApi (page, { modals = MODALS, withModals = true, appIds = true } = {}) {
  const store = {
    product: {
      id: SITE,
      name: 'Burger Town website',
      product_type: 'marketplace_website',
      product_status: 'active',
      settings: { ...(appIds ? { smart_banner: { apple_id: '123456789' } } : {}), modals }
    }
  }
  const writes = []
  const stray = []
  await page.route(url => url.pathname.startsWith('/fixture-api/'), async (route) => {
    const request = route.request()
    const method = request.method()
    const path = new URL(request.url()).pathname.slice(API.length)
    const body = method === 'GET' || method === 'DELETE' ? null : request.postDataJSON()
    if (/\/builder\/products\/45$/.test(path)) {
      if (method === 'GET') return route.fulfill(ok(store.product))
      if (method === 'PUT') {
        writes.push({ method, path, body })
        const modalsNow = JSON.parse(JSON.stringify(store.product.settings.modals || {}))
        Object.entries(body.settings?.modals || {}).forEach(([slot, values]) => {
          modalsNow[slot] = modalsNow[slot] || {}
          Object.entries(values).forEach(([key, value]) => { if (value === null) delete modalsNow[slot][key]; else modalsNow[slot][key] = value })
        })
        store.product = { ...store.product, settings: { ...store.product.settings, modals: modalsNow } }
        return route.fulfill(ok(store.product))
      }
    }
    if (/\/builder\/products\/45\/theme\/schema$/.test(path) && method === 'GET') return route.fulfill(ok({ schema: modalsSchema({ withModals }) }))
    if (method !== 'GET') {
      stray.push(`${method} ${path}`)
      return route.fulfill(refuse(405, ['fixture.write_refused']))
    }
    return route.fallback()
  })
  return { store, writes, stray }
}

async function open (page, context, { tab = 'modals', ...options } = {}) {
  await installSyntheticSession(context, { authenticated: true })
  await installAppNetworkBoundary(context, { paths: [`/builder/${SITE}`] })
  const api = await installApi(page, options)
  const problems = []
  page.on('pageerror', error => problems.push(error.message))
  page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource|^\[vite\]/.test(message.text())) problems.push(message.text()) })
  await page.goto(`/builder/${SITE}?tab=${tab}`)
  return { ...api, problems }
}

async function expectSound (page, api, scene) {
  expect(api.stray, `${scene}: writes the mocks don't know`).toEqual([])
  expect(api.problems, `${scene}: page errors`).toEqual([])
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, `${scene}: horizontal overflow`).toBeLessThanOrEqual(0)
}

async function shoot (page, name, width) {
  if (!SHOTS) return
  mkdirSync(SHOTS, { recursive: true })
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  await page.setViewportSize({ width, height: Math.min(height, 3000) })
  await page.screenshot({ path: `${SHOTS}/${name}-${width}.png` })
  await page.setViewportSize({ width, height: 900 })
}

for (const width of [1440, 390]) {
  test.describe(`Builder Modals at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } })

    test('the Modals tab comes last, and lists the three modals with their status and pending numbers', async ({ page, context }) => {
      const api = await open(page, context)
      await expect(page.getByRole('tablist').getByRole('tab')).toHaveText(['General', 'Website settings', 'Theme', 'Modals'])
      const table = page.getByRole('table', { name: 'Modals' })
      await expect(table.getByRole('row')).toHaveCount(4)
      await expect(table).toContainText('Active')
      await expect(table).toContainText('Scheduled')
      await expect(table).toContainText('Draft')
      await expect(table.getByText('Pending backend').first()).toBeVisible()
      await expect(page.getByRole('button', { name: 'Create modal' })).toBeDisabled()
      expect(api.writes).toEqual([])
      await shoot(page, 'modals-list', width)
      await expectSound(page, api, 'list')
    })

    test('has no Modals tab when the schema doesn’t have them', async ({ page, context }) => {
      const api = await open(page, context, { tab: 'general', withModals: false })
      await expect(page.getByRole('tablist').getByRole('tab')).toHaveText(['General', 'Website settings', 'Theme'])
      await expectSound(page, api, 'no modals')
    })

    test('edits the app modal with the live preview, and saves only what changed under site.modals.m1', async ({ page, context }) => {
      const api = await open(page, context)
      await page.getByRole('button', { name: 'App: 15% on the first order', exact: true }).click()
      const preview = page.getByRole('complementary', { name: 'Preview' })
      await expect(preview.getByText('15% off your first app order')).toBeVisible()
      await page.getByRole('textbox', { name: 'Headline' }).fill('20% off your first order')
      await expect(preview.getByText('20% off your first order')).toBeVisible()
      await shoot(page, 'modals-editor-mobile', width)
      await preview.getByRole('button', { name: 'Computer' }).click()
      await expect(preview.locator('.odc-bm-modal')).toHaveAttribute('data-device', 'desktop')
      await shoot(page, 'modals-editor-desktop', width)
      await page.getByRole('button', { name: 'B', exact: true }).click()
      await expect(preview.locator('.odc-bm-modal')).toHaveAttribute('data-variant', 'b')
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await expect(page.getByText('Modals saved')).toBeVisible()
      expect(api.writes).toHaveLength(1)
      expect(api.writes[0].body.settings).toEqual({ modals: { m1: { title: '20% off your first order', variant: 'b' } } })
      await expectSound(page, api, 'edit app')
    })

    test('the offer and the announcement have their own variants in the preview', async ({ page, context }) => {
      const api = await open(page, context)
      await page.getByRole('button', { name: '$12 Meals', exact: true }).click()
      await expect(page.getByRole('textbox', { name: 'Code' })).toHaveValue('PARTY10')
      await expect(page.getByRole('complementary', { name: 'Preview' }).getByText('PARTY10')).toBeVisible()
      await shoot(page, 'modals-editor-offer', width)
      await page.getByRole('button', { name: 'Modals', exact: true }).click()
      await page.getByRole('button', { name: 'Thanksgiving hours', exact: true }).click()
      await expect(page.getByRole('complementary', { name: 'Preview' }).getByText('Thu')).toBeVisible()
      await shoot(page, 'modals-editor-announcement', width)
      expect(api.writes).toEqual([])
      await expectSound(page, api, 'offer and announcement')
    })

    test('creates a modal in the first free slot; the App template needs an app ID', async ({ page, context }) => {
      const { m1, m2 } = MODALS
      const api = await open(page, context, { modals: { m1, m2 }, appIds: false })
      await page.getByRole('button', { name: 'Create modal' }).click()
      const dialog = page.getByRole('dialog', { name: 'Choose a template' })
      await expect(dialog.getByRole('radio', { name: /App with discount/ })).toBeDisabled()
      await expect(dialog.getByText(/Set up the app in Settings › Your app\./)).toBeVisible()
      await shoot(page, 'modals-pick', width)
      await dialog.getByRole('radio', { name: /Announcement/ }).click()
      await dialog.getByRole('button', { name: 'Use template' }).click()
      await page.getByRole('textbox', { name: 'Headline' }).fill('Closed on Sunday')
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await expect(page.getByText('Modals saved')).toBeVisible()
      expect(api.writes).toHaveLength(1)
      expect(api.writes[0].body.settings).toEqual({ modals: { m3: { template: 'announcement', cta_target: 'url', title: 'Closed on Sunday' } } })
      await expectSound(page, api, 'create')
    })
  })
}
