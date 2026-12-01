// (group p6): batch image upload (BatchImageForm), the service form (ServiceDetail), the professionals of a service
// (BusinessServiceProfessionals + BusinessServiceProfessionalDetail) and the simple category/product views (SingleBusinessSubCateogries,
// SingleBusinessProduct) after the move to design tokens and Shared/Product.
// Synthetic session and closed network, like product-options.spec.js. The origin is the one the test is served from (baseURL).
// Reads are answered here; writes (POST/PUT/DELETE) are answered and recorded to check their payloads.
// Set E2E_SCREENS_DIR to keep one screenshot per case and width outside the product tree.
import { expect, test } from '@playwright/test'

const API = '/fixture-api/v1/en/brand-fixture'
const SLUG = 'synthetic-kitchen'
const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } }

const user = { id: 999999, name: 'Synthetic', lastname: 'Operator', email: 'operator@example.invalid', level: 0, enabled: true }
const language = { id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }
const envelope = (result, extra) => ({
  error: false,
  result,
  pagination: { current_page: 1, page_size: 10, total_pages: 1, total: Array.isArray(result) ? result.length : 0, from: 1, to: Array.isArray(result) ? result.length : 0, ...extra }
})

const DISH = {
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
  type: 'item'
}
const SERVICE = { ...DISH, id: 502, name: 'Synthetic Haircut', slug: 'synthetic-haircut', sku: 'SYN-502', duration: 30, type: 'service', description: 'An invented service.' }
const CATEGORY = { id: 401, name: 'Synthetic Category', enabled: true, rank: 1, products: [DISH, SERVICE], subcategories: [] }
const CATEGORY_2 = { id: 402, name: 'Synthetic Drinks', enabled: true, rank: 2, products: [], subcategories: [] }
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
  ribbon: null,
  logo: null,
  header: null,
  types: [{ id: 1, name: 'Restaurant' }],
  delivery_time: '30min',
  pickup_time: '15min',
  featured: false,
  food: true,
  tax: 0,
  tax_type: 1,
  service_fee: 0,
  schedule: [],
  owners: [],
  categories: [CATEGORY, CATEGORY_2]
}
const PROFESSIONALS = Array.from({ length: 10 }, (_, index) => ({
  id: 800 + index,
  name: `Pro${index + 1}`,
  lastname: 'Fixture',
  email: `pro${index + 1}@example.invalid`,
  level: 8,
  enabled: true,
  photo: null,
  phone: null,
  cellphone: null,
  available: true,
  busy: false
}))

// The SDK saves a product with a POST to its path. Reads, by path (without the API root). `hold` is a promise the products list waits for (to see its skeleton).
function answer (method, path, search, body) {
  if (method === 'GET') {
    if (/\/business$/.test(path)) return envelope([BUSINESS])
    if (/\/categories\/\d+\/products\/\d+$/.test(path)) return envelope([DISH, SERVICE].find(p => path.endsWith(`/${p.id}`)))
    if (/\/products$/.test(path)) return envelope([DISH, SERVICE])
    if (/\/categories$/.test(path)) return envelope([CATEGORY, CATEGORY_2])
    if (/\/business\/[^/]+$/.test(path)) return envelope(BUSINESS)
    if (/^\/users$/.test(path)) return envelope(PROFESSIONALS, { total: 12, total_pages: 2, from: 1, to: 10 })
    return envelope([])
  }
  if (method === 'DELETE') return envelope('ok')
  if (/\/products\/\d+$/.test(path)) return envelope({ ...(path.endsWith('/502') ? SERVICE : DISH), ...body })
  return envelope({})
}

// A console error is the app's, unless the closed boundary caused it: a blocked external request or the dev server's blocked HMR socket.
const harnessNoise = text => /ERR_BLOCKED_BY_CLIENT|\[vite\] failed to connect to websocket|Failed to load resource: net::ERR_FAILED/.test(text)
// A development-only warning that exists outside this group's folders and is reported, not hidden by the closed boundary:
// the UserFormDetails controller declares accessToken required when UserProfileForm does not pass the session flag.
const knownElsewhere = text => /Invalid prop `accessToken` is required/.test(text)

async function setUp ({ context, page }, viewport, origin) {
  const log = { writes: [], reads: [], blockedExternal: [], hold: null }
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
  await context.route('**/*', async route => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    if (url.origin === origin && url.pathname.startsWith('/fixture-api/')) {
      const path = url.pathname.slice(API.length)
      let body
      if (method !== 'GET') {
        try { body = JSON.parse(request.postData() || '{}') } catch (error) { body = { __raw: (request.postData() || '').slice(0, 200) } }
        log.writes.push({ method, path, body })
      } else {
        log.reads.push(`${path}${url.search}`)
        if (log.hold && /\/products$/.test(path)) await log.hold
      }
      return route.fulfill({ json: answer(method, path, url.search, body) })
    }
    if (url.origin === origin && method === 'GET') return route.continue()
    log.blockedExternal.push(`${method} ${url.origin}${url.pathname}`)
    return route.abort('blockedbyclient')
  })
  await context.routeWebSocket(/.*/, socket => socket.close())
  const problems = []
  page.on('pageerror', error => problems.push(`pageerror: ${error.message}`))
  page.on('console', message => {
    if (message.type() !== 'error' || harnessNoise(message.text()) || knownElsewhere(message.text())) return
    problems.push(`console.error: ${message.text().slice(0, 240)} (${message.location().url})`)
  })
  await page.setViewportSize(viewport)
  return { log, problems }
}

const shot = (page, name, slug) => process.env.E2E_SCREENS_DIR
  ? page.screenshot({ path: `${process.env.E2E_SCREENS_DIR}/${name}-${slug}.png`, fullPage: false })
  : undefined

// No sideways scroll in the document, nor in the open panel, dialog or sheet (measured at rest: they animate in).
const expectNoSidewaysScroll = (page, what) => expect.poll(
  () => page.evaluate(() => {
    const root = document.scrollingElement
    const overlays = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"], #business_service, #product_details, .odc-dialog, .odc-dialog .odc-overlay-body')]
    return Math.max(root.scrollWidth - root.clientWidth, ...overlays.map(el => el.scrollWidth - el.clientWidth))
  }),
  { message: `${what}: no sideways scroll in the document, the panel or the dialog`, timeout: 6000 }
).toBeLessThanOrEqual(0)

const lastWrite = (log, method, pattern) => log.writes.filter(write => write.method === method && pattern.test(write.path)).at(-1)

const openEditor = async (page, query, product = 502) => {
  await page.goto(`/stores/products/${SLUG}?category=401&product=${product}${query}`, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('#product_details')).toBeVisible({ timeout: 90000 })
}

// A 1x1 PNG; the batch names the file after the product id.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64')

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test.describe(`${name} ${viewport.width}px`, () => {
    test.describe.configure({ timeout: 120000 })

    test('batch images: Product dialog from the spreadsheet, no overflow, saving sends the image of the product (POST)', async ({ context, page, baseURL }) => {
      const { log, problems } = await setUp({ context, page }, viewport, new URL(baseURL).origin)
      await page.goto(`/stores/products/${SLUG}`, { waitUntil: 'domcontentloaded' })
      await expect(page.getByText('Synthetic Dish', { exact: false }).first()).toBeVisible({ timeout: 90000 })
      await page.getByRole('button', { name: 'Spreadsheet', exact: true }).click()
      await page.getByRole('button', { name: 'Upload images in batch', exact: true }).click()
      const dialog = page.getByRole('dialog', { name: 'Upload images in batch' })
      await expect(dialog).toBeVisible()
      await expect.soft(dialog, 'the batch dialog is the Product dialog').toHaveClass(/odc-dialog/)
      await expect(dialog.getByRole('heading', { name: 'Upload images in batch' }), 'the title is shown once').toHaveCount(1)
      const save = dialog.getByRole('button', { name: 'Save', exact: true })
      await expect.soft(save, 'Save is a Product button').toHaveClass(/odc-btn/)
      await expect(save).toBeDisabled()
      await expectNoSidewaysScroll(page, 'batch images')
      await shot(page, name, 'p6-batch-images')

      // a file that is not a product id goes to the issues list; the one named after the product is uploaded
      await dialog.locator('#batch-images').setInputFiles([
        { name: 'dish.png', mimeType: 'image/png', buffer: PNG },
        { name: '501.png', mimeType: 'image/png', buffer: PNG }
      ])
      await expect(dialog.getByText('dish.png', { exact: true }), 'the unmatched file is listed as an issue').toBeVisible()
      await expect(save).toBeEnabled()
      await expectNoSidewaysScroll(page, 'batch images with a file')
      await save.click()
      await expect.poll(() => lastWrite(log, 'POST', /\/categories\/401\/products\/501$/), { message: 'the image is saved on the product' }).toBeTruthy()
      const write = lastWrite(log, 'POST', /\/products\/501$/)
      expect(write.body.images, 'the payload is the image as a data URI').toMatch(/^data:image\/png;base64,/)
      await expect(dialog, 'the dialog closes when every image is saved').toHaveCount(0)

      expect(problems).toEqual([])
    })

    test('service form: edit the name and save sends the POST of the product', async ({ context, page, baseURL }) => {
      const { log, problems } = await setUp({ context, page }, viewport, new URL(baseURL).origin)
      await openEditor(page, '&section=service_details')
      await expect(page.getByRole('heading', { name: 'Service details', exact: true })).toBeVisible({ timeout: 30000 })
      const nameField = page.getByRole('textbox', { name: /^Name/ })
      await expect(nameField).toHaveValue('Synthetic Haircut')
      await expect.soft(nameField, 'Name is a Product TextField').toHaveClass(/odc-field-input/)
      await expect(page.getByText('Duration', { exact: true }).first(), 'a service shows its duration').toBeVisible()
      const save = page.getByRole('button', { name: 'Save', exact: true })
      await expect(save).toBeDisabled()
      await expect.soft(save, 'Save is a Product button').toHaveClass(/odc-btn/)
      for (const label of ['Featured', 'Upselling']) {
        await expect.soft(page.getByRole('switch', { name: label }), `${label} is a Product switch`).toHaveClass(/odc-switch/)
      }
      await nameField.fill('Synthetic Haircut XL')
      await expect(save).toBeEnabled()
      await expectNoSidewaysScroll(page, 'service form')
      await shot(page, name, 'p6-service-detail')
      await save.click()
      await expect.poll(() => lastWrite(log, 'POST', /\/categories\/401\/products\/502$/)?.body).toEqual({ name: 'Synthetic Haircut XL' })
      await expect(save).toBeDisabled()

      expect(problems).toEqual([])
    })

    test('professionals: list with search and pagination, open one (panel or dialog), delete asks first and sends the DELETE', async ({ context, page, baseURL }) => {
      const { log, problems } = await setUp({ context, page }, viewport, new URL(baseURL).origin)
      await openEditor(page, '&section=professionals')
      await expect(page.getByRole('heading', { name: 'Professionals', exact: true })).toBeVisible({ timeout: 30000 })
      await expect(page.getByText('Pro1', { exact: true })).toBeVisible()
      const search = page.getByRole('searchbox', { name: 'Search', exact: true })
      await expect.soft(search, 'the search is a Product field').toHaveClass(/odc-/)
      const pagination = page.getByRole('navigation', { name: 'Pagination' }).filter({ hasText: 'of 12' })
      await expect(pagination, 'Pagination is the Product one').toBeVisible()
      await expect.soft(pagination).toHaveClass(/odc-/)
      await expect.soft(page.getByRole('button', { name: 'Add professional', exact: true }).first(), 'Add is a Product button').toHaveClass(/odc-btn/)
      await expectNoSidewaysScroll(page, 'professionals list')
      await shot(page, name, 'p6-professionals-list')

      await search.fill('Pro3')
      await expect.poll(() => log.reads.some(read => /^\/users\?/.test(read) && decodeURIComponent(read).includes('Pro3')), { message: 'the typed search reaches the users query', timeout: 8000 }).toBe(true)

      await page.getByText('Pro2', { exact: true }).click()
      if (viewport.width >= 1000) {
        const panel = page.locator('#business_service')
        await expect(panel.getByRole('heading', { name: 'Pro2', exact: true })).toBeVisible()
        await expect.poll(() => panel.evaluate(el => el.getBoundingClientRect().width), { message: 'the panel opens' }).toBeGreaterThan(300)
      } else {
        const detail = page.getByRole('dialog', { name: 'Pro2' })
        await expect(detail).toBeVisible()
        await expect.soft(detail, 'the professional is in the Product dialog').toHaveClass(/odc-dialog/)
      }
      await expectNoSidewaysScroll(page, 'professional detail')
      await shot(page, name, 'p6-professional-detail')

      const scope = viewport.width >= 1000 ? page.locator('#business_service') : page.getByRole('dialog', { name: 'Pro2' })
      await scope.getByRole('button', { name: 'More actions', exact: true }).click()
      await page.getByRole('menuitem', { name: 'Delete', exact: true }).click()
      const confirm = page.getByRole('alertdialog')
      await expect(confirm).toBeVisible()
      await expect.soft(confirm, 'the confirmation is a Product dialog').toHaveClass(/odc-dialog/)
      await expect.soft(confirm.getByRole('button', { name: 'Accept', exact: true }), 'Accept is a Product button').toHaveClass(/odc-btn/)
      expect(lastWrite(log, 'DELETE', /\/users\/\d+$/), 'nothing is deleted before the confirmation').toBeUndefined()
      await shot(page, name, 'p6-professional-delete-confirm')
      await confirm.getByRole('button', { name: 'Accept', exact: true }).click()
      await expect.poll(() => lastWrite(log, 'DELETE', /\/users\/801$/), { message: 'the professional is deleted with a DELETE' }).toBeTruthy()

      expect(problems).toEqual([])
    })

    test('catalog list: Product skeleton while the products load, the rows when they answer', async ({ context, page, baseURL }) => {
      const { log, problems } = await setUp({ context, page }, viewport, new URL(baseURL).origin)
      let release
      log.hold = new Promise(resolve => { release = resolve })
      await page.goto(`/stores/products/${SLUG}`, { waitUntil: 'domcontentloaded' })
      const skeleton = page.locator('[data-skeleton]').first()
      await expect(skeleton, 'the products show a skeleton while they load').toBeAttached({ timeout: 90000 })
      await expect.soft(page.locator('.odc-skeleton, [class*="odc-skel"]').first(), 'the skeleton is the Product one').toBeAttached()
      await expectNoSidewaysScroll(page, 'products skeleton')
      await shot(page, name, 'p6-products-skeleton')
      release()
      await expect(page.getByText('Synthetic Dish', { exact: false }).first()).toBeVisible({ timeout: 30000 })
      await expect(page.getByText('Synthetic Haircut', { exact: false }).first()).toBeVisible()
      await expect(page.locator('[data-skeleton]')).toHaveCount(0)
      await expectNoSidewaysScroll(page, 'products list')
      await shot(page, name, 'p6-products-list')
      expect(log.writes, 'looking at the list writes nothing').toEqual([])

      expect(problems).toEqual([])
    })

    test('categories of a product: the picker lists the category as a Product row', async ({ context, page, baseURL }) => {
      const { log, problems } = await setUp({ context, page }, viewport, new URL(baseURL).origin)
      await openEditor(page, '&section=product_details&tab=categories', 501) // a service has no Categories tab
      const editor = page.locator('#product_details')
      await editor.getByRole('button', { name: /Synthetic Category|Business category/ }).click()
      const drinks = editor.getByRole('radio', { name: 'Synthetic Drinks' })
      await expect(editor.getByRole('radio', { name: 'Synthetic Category' }), 'the picker lists the categories').toBeVisible({ timeout: 30000 })
      await expect(drinks).toBeVisible()
      await expectNoSidewaysScroll(page, 'categories picker')
      await shot(page, name, 'p6-categories-picker')
      expect(log.writes, 'looking at the picker writes nothing').toEqual([])
      await drinks.click()
      await expect.poll(() => lastWrite(log, 'POST', /\/products\/501$/)?.body, { message: 'moving the product sends its new category' }).toMatchObject({ category_id: 402 })

      expect(problems).toEqual([])
    })
  })
}
