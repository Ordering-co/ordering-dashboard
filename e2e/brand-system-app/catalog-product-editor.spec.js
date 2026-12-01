// the product editor (/stores/products/<slug>?category=&product=&section=&tab=) after the move to design tokens and
// Shared/Product. A synthetic session and a closed network: every API read is answered here and every write (POST/PUT/DELETE) is
// intercepted, so the payload the controller sends can be checked. Cases: Information (save), Advanced (tax dialog, fee delete),
// Preview dialog, and the product's custom fields (add). Each at 1440x900 and 390x844.
// Set E2E_SCREENS_DIR to keep one screenshot per case and width outside the product tree.
import { expect, test } from '@playwright/test'
import { tokens } from '../../src/brand/ordering.tokens.generated'

const API = '/fixture-api/v1/en/brand-fixture'
const SLUG = 'synthetic-kitchen'

const user = { id: 999999, name: 'Synthetic', lastname: 'Operator', email: 'operator@example.invalid', level: 0, enabled: true }
const language = { id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }

const PRODUCT = {
  id: 501,
  name: 'Synthetic Dish',
  price: 12.5,
  description: 'An invented dish for a fixture.',
  enabled: true,
  category_id: 401,
  images: null,
  sku: 'SYN-501',
  slug: 'synthetic-dish',
  quantity: 10,
  inventoried: false,
  in_offer: false,
  offer_price: null,
  cost_price: 6,
  featured: false,
  upselling: false,
  extras: [],
  gallery: [],
  tags: [],
  ingredients: [],
  metafields: [],
  taxes: [],
  duration: 15,
  type: 'product'
}
const CATEGORY = { id: 401, name: 'Synthetic Category', enabled: true, rank: 1, products: [PRODUCT], subcategories: [] }
const BUSINESS = {
  id: 1,
  name: 'Synthetic Kitchen',
  slug: SLUG,
  email: 'store@example.invalid',
  enabled: true,
  city_id: 1,
  address: '1 Example Street',
  location: { lat: 0, lng: 0 },
  timezone: 'UTC',
  logo: null,
  header: null,
  types: [{ id: 1, name: 'Restaurant' }],
  tax: 0,
  tax_type: 1,
  service_fee: 0,
  schedule: [],
  owners: [],
  categories: [CATEGORY]
}
const TAX = { id: 930001, name: 'Synthetic VAT', description: 'Invented tax', rate: 10, type: 1, recipient: 'business', apply_to_fees: false, order_type_rates: null }
const FEE = { id: 931001, name: 'Synthetic service fee', description: 'Invented fee', fixed: 2, percentage: 5, taxable: false, recipient: 'business', target: 'product' }

// a click that cannot land fails in seconds with its locator, not at the test timeout
test.use({ actionTimeout: 15000 })

const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } }

const envelope = result => ({
  error: false,
  result,
  pagination: { current_page: 1, page_size: 10, total_pages: 1, total: Array.isArray(result) ? result.length : 0, from: 1, to: Array.isArray(result) ? result.length : 0 }
})

// What every read answers. Anything not named is the empty envelope (the unknown ones are kept in `log.unknownReads` for a failing run).
const readFor = pathname => {
  const path = pathname.slice(API.length)
  if (path === '/users/me' || path === `/users/${user.id}`) return user
  if (path === '/languages') return [language]
  if (path === '/translations' || path === '/configs' || path === '/controls/orders') return {}
  if (path === '/current') return { code: 'brand-fixture', name: 'Synthetic test tenant', status: 'active' }
  if (path === '/order_options') return { carts: [] }
  if (path === '/plugins/key/braintree' || path === '/billing/subscriptions/upgrade-offer') return null
  if (path === '/current/support' || path === '/google_actions/status') return {}
  if (path === '/business') return [BUSINESS]
  if (path === `/business/${SLUG}`) return BUSINESS
  if (path === '/business/1/categories') return [CATEGORY]
  if (path === '/business/1/categories/401/products') return [PRODUCT]
  if (path === '/business/1/categories/401/products/501') return PRODUCT
  if (path === '/taxes') return [TAX]
  if (path === '/fees') return [FEE]
  return []
}

/** Answers the app's reads, intercepts its writes and closes everything else; returns what the test checks afterwards. */
async function installBoundary (context, origin) {
  const log = { writes: [], unknownReads: [], blocked: [], websockets: [] }
  await context.route('**/*', async route => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    if (url.origin === origin && url.pathname.startsWith('/fixture-api/')) {
      if (method === 'GET') {
        const found = readFor(url.pathname)
        if (Array.isArray(found) && found.length === 0) log.unknownReads.push(url.pathname)
        return route.fulfill({ json: envelope(found) })
      }
      let body = null
      try { body = JSON.parse(request.postData() || 'null') } catch (error) { body = request.postData() }
      const path = url.pathname.slice(API.length)
      log.writes.push({ method, path, body })
      if (path === '/business/1/categories/401/products/501' && method !== 'DELETE') return route.fulfill({ json: envelope({ ...PRODUCT, ...body }) })
      if (path === '/taxes') return route.fulfill({ json: envelope({ ...TAX, id: 930002, ...body }) })
      if (path.endsWith('/metafields')) return route.fulfill({ json: envelope({ id: 940001, ...body }) })
      if (method === 'DELETE') return route.fulfill({ json: envelope('OK') })
      log.blocked.push(`${method} ${url.pathname}`)
      return route.abort('blockedbyclient')
    }
    if (url.origin === origin && method === 'GET') return route.continue()
    log.blocked.push(`${method} ${url.origin}${url.pathname}`)
    return route.abort('blockedbyclient')
  })
  await context.routeWebSocket(/.*/, socket => { log.websockets.push(socket.url()); socket.close() })
  return log
}

async function installSession (context, origin) {
  await context.addInitScript(({ language, user, origin }) => {
    window.__CONFIG__ = {
      project: 'brand-fixture',
      use_project_domain: false,
      use_project_subdomain: false,
      api: { url: `${origin}/fixture-api`, version: 'v1', language: 'en' },
      socket: { url: `${origin}/fixture-socket` },
      billing_url: '',
      google_maps_key: '',
      google_tag_manager: '',
      posthog_api_key: '',
      posthog_analytics_enabled: false
    }
    localStorage.clear()
    localStorage.setItem('project', 'brand-fixture')
    localStorage.setItem('language', JSON.stringify(language))
    localStorage.setItem('token', 'synthetic-not-a-credential')
    localStorage.setItem('user', JSON.stringify(user))
  }, { language, user, origin })
}

// A console error is the app's, unless the closed boundary caused it: a blocked external request or the dev server's blocked HMR socket.
const harnessNoise = text => /ERR_BLOCKED_BY_CLIENT|\[vite\] failed to connect to websocket/.test(text)

async function setUp ({ context, page }, viewport, testInfo) {
  const origin = new URL(testInfo.project.use.baseURL).origin
  const log = await installBoundary(context, origin)
  await installSession(context, origin)
  const messages = []
  page.on('pageerror', error => messages.push({ text: `pageerror: ${error.message}` }))
  page.on('console', message => {
    if (message.type() === 'error' && !harnessNoise(message.text())) messages.push({ message })
  })
  await page.setViewportSize(viewport)
  // React formats its warnings with %s: the arguments carry the key and the component, so they are read before reporting
  const problems = {
    async list () {
      const lines = await Promise.all(messages.map(async ({ text, message }) => text ?? `console.error: ${(await Promise.all(message.args().map(arg => arg.jsonValue().catch(() => '?')))).join(' | ').replace(/\s+/g, ' ').slice(0, 1500)}`))
      return [...new Set(lines)]
    }
  }
  return { log, problems }
}

const shot = (page, testInfo, name, slug) => process.env.E2E_SCREENS_DIR
  ? page.screenshot({ path: `${process.env.E2E_SCREENS_DIR}/${name}-${slug}.png` })
  : undefined

// The document, the editor panel and the open dialog (when there is one) must not scroll sideways. The panel and the dialogs animate in: measured at rest.
const expectNoSidewaysScroll = (page, what) => expect.poll(
  () => page.evaluate(() => {
    const root = document.scrollingElement
    const overflow = selector => [...document.querySelectorAll(selector)].map(node => node.scrollWidth - node.clientWidth)
    return Math.max(root.scrollWidth - root.clientWidth, ...overflow('#product_details'), ...overflow('.odc-dialog'), ...overflow('.odc-dialog .odc-overlay-body'))
  }),
  { message: `${what}: no sideways scroll in the document, the panel or the dialog`, timeout: 6000 }
).toBeLessThanOrEqual(0)

async function openEditor (page, query) {
  await page.goto(`/stores/products/${SLUG}?category=401&product=501${query}`, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('#product_details')).toBeVisible({ timeout: 90000 })
  await expect(page.locator('#product_details .odc-pe-title')).toHaveText('Synthetic Dish', { timeout: 30000 })
}

const writesTo = (log, method, path) => log.writes.filter(write => write.method === method && write.path === path)

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test.describe(`${name} ${viewport.width}px`, () => {
    test.describe.configure({ timeout: 240000 })

    test('Information: rename and save sends the POST of the product (SDK save); Product switches are visible', async ({ context, page }, testInfo) => {
      const { log, problems } = await setUp({ context, page }, viewport, testInfo)
      await openEditor(page, '&section=product_details&tab=information')
      const nameField = page.getByRole('textbox', { name: /^Name/ })
      await expect(nameField).toHaveValue('Synthetic Dish')
      await expect.soft(nameField, 'Name is a Product TextField').toHaveClass(/odc-field-input/)
      for (const label of [/^Regular Price/, /^Inventory/, /^Ribbon/, /^Enable Synthetic Dish/]) {
        const toggle = page.getByRole('switch', { name: label }).first()
        await expect(toggle, `switch ${label}`).toBeVisible()
        await expect.soft(toggle, `switch ${label} is a Product switch`).toHaveClass(/odc-switch/)
      }
      const save = page.getByRole('button', { name: 'Save', exact: true })
      await expect(save).toBeDisabled()
      await expect.soft(save, 'Save is a Product button').toHaveClass(/odc-btn/)
      await expect.soft(save, 'Save text at the Product size').toHaveCSS('font-size', tokens.font.size.productUi)

      await nameField.fill('Renamed Dish')
      await expect(save).toBeEnabled()
      await expectNoSidewaysScroll(page, 'Information')
      await shot(page, testInfo, name, 'information')
      expect(await problems.list(), 'typing a name raises no console error').toEqual([])
      await save.click()
      await expect.poll(() => writesTo(log, 'POST', '/business/1/categories/401/products/501').length, { message: 'the product is saved with a POST (the SDK save of main)' }).toBe(1)
      expect(writesTo(log, 'POST', '/business/1/categories/401/products/501')[0].body).toEqual({ name: 'Renamed Dish' })
      await expect(save).toBeDisabled() // the saved changes are no longer pending

      // the saved product comes back with the new name: the fields keep their first value, so Base UI has nothing to warn about
      expect(await problems.list()).toEqual([])
    })

    test('Advanced: the tax dialog is Product and saves a tax; deleting a fee asks first and sends the DELETE', async ({ context, page }, testInfo) => {
      const { log, problems } = await setUp({ context, page }, viewport, testInfo)
      await openEditor(page, '&section=product_details&tab=advanced')
      const addTax = page.getByText('Add new tax', { exact: true })
      await expect(addTax).toBeVisible({ timeout: 30000 })
      await expectNoSidewaysScroll(page, 'Advanced')
      await shot(page, testInfo, name, 'advanced')

      await addTax.click()
      const dialog = page.locator('.odc-dialog').filter({ has: page.getByText('Add tax', { exact: true }) })
      await expect(dialog, 'the tax dialog is a Product Dialog').toBeVisible()
      await expect.soft(dialog.getByRole('button', { name: 'Accept', exact: true }), 'Accept is a Product button').toHaveClass(/odc-btn/)
      await expect.soft(dialog.locator('.odc-overlay-title'), 'the dialog title uses the Product title').toHaveText('Add tax')
      await dialog.getByRole('textbox', { name: /^Name/ }).fill('Synthetic city tax')
      await dialog.getByRole('textbox', { name: /^Description/ }).fill('Invented city tax')
      await dialog.getByRole('textbox', { name: /^Rate/ }).fill('8')
      await expectNoSidewaysScroll(page, 'tax dialog')
      await shot(page, testInfo, name, 'advanced-tax-dialog')
      await dialog.getByRole('button', { name: 'Accept', exact: true }).click()
      await expect.poll(() => writesTo(log, 'POST', '/taxes').length, { message: 'the tax is created with a POST' }).toBe(1)
      expect(writesTo(log, 'POST', '/taxes')[0].body).toMatchObject({ name: 'Synthetic city tax', description: 'Invented city tax', rate: 8, type: 1, target: 'product' })
      await expect(page.locator('.odc-dialog').filter({ has: page.getByText('Add tax', { exact: true }) })).toHaveCount(0)

      // Fees: the select's option carries Edit and Delete for a level 0 user; Delete asks first (ConfirmDialog), Accept deletes
      await page.locator('.od-first-select-trigger').filter({ hasText: /Inherit from business/ }).first().click()
      const option = page.getByRole('option', { name: /Synthetic service fee/ })
      await expect(option).toBeVisible()
      await option.hover()
      await option.getByRole('button', { name: 'Delete', exact: true }).click()
      const confirm = page.getByRole('alertdialog')
      await expect(confirm, 'Delete fee asks first').toBeVisible()
      await expect.soft(confirm, 'the confirmation is a Product dialog').toHaveClass(/odc-dialog/)
      await expect(confirm.locator('.odc-overlay-title')).toHaveText('Delete fee')
      expect(writesTo(log, 'DELETE', `/fees/${FEE.id}`), 'nothing is deleted before the confirmation').toHaveLength(0)
      await expectNoSidewaysScroll(page, 'confirm delete fee')
      await shot(page, testInfo, name, 'advanced-confirm-delete')
      await confirm.getByRole('button', { name: 'Accept', exact: true }).click()
      await expect.poll(() => writesTo(log, 'DELETE', `/fees/${FEE.id}`).length, { message: 'the fee is deleted with a DELETE' }).toBe(1)

      expect(await problems.list()).toEqual([])
    })

    test('Preview: the dialog opens with the storefront simulation and does not scroll sideways', async ({ context, page }, testInfo) => {
      const { log, problems } = await setUp({ context, page }, viewport, testInfo)
      await openEditor(page, '')
      await page.locator('#product_details').getByRole('button', { name: 'More actions', exact: true }).click()
      await page.getByRole('menuitem', { name: 'Preview', exact: true }).click()
      const dialog = page.locator('.odc-dialog.odc-pe-preview-dialog')
      await expect(dialog, 'Preview is a Product Dialog').toBeVisible()
      await expect(dialog.locator('.odc-overlay-title')).toHaveText('Preview')
      await expect.soft(dialog.getByRole('button', { name: 'Reload', exact: true }), 'Reload is a Product primary button').toHaveClass(/odc-btn-primary|odc-btn/)
      await expect(dialog.getByText('Synthetic Dish').first(), 'the simulation shows the product').toBeVisible()
      await expectNoSidewaysScroll(page, 'Preview desktop view')
      await shot(page, testInfo, name, 'preview')
      await dialog.getByRole('button', { name: 'Mobile view' }).click()
      await expectNoSidewaysScroll(page, 'Preview mobile view')
      await dialog.getByRole('button', { name: 'Close', exact: true }).first().click()
      await expect(dialog).toHaveCount(0)

      expect(log.writes, 'looking at the preview writes nothing').toEqual([])
      expect(await problems.list()).toEqual([])
    })

    test('Custom fields: adding a field sends the POST of the metafield', async ({ context, page }, testInfo) => {
      const { log, problems } = await setUp({ context, page }, viewport, testInfo)
      await openEditor(page, '&section=custom_fields')
      await expect(page.getByText('No MetaField')).toBeVisible({ timeout: 30000 })
      await page.getByPlaceholder('key', { exact: true }).fill('allergen_note')
      await page.getByPlaceholder('Value', { exact: true }).fill('contains nuts')
      await expectNoSidewaysScroll(page, 'Custom fields')
      await shot(page, testInfo, name, 'custom-fields')
      await page.locator('form button[type="submit"]').last().click()
      const path = '/business/1/categories/401/products/501/metafields'
      await expect.poll(() => writesTo(log, 'POST', path).length, { message: 'the field is created with a POST' }).toBe(1)
      expect(writesTo(log, 'POST', path)[0].body).toEqual({
        key: 'allergen_note',
        business_id: 1,
        category_id: 401,
        product_id: 501,
        value: 'contains nuts',
        value_type: 'text'
      })
      await expect(page.getByText('allergen_note')).toBeVisible()

      expect(await problems.list()).toEqual([])
    })
  })
}
