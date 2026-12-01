// (group p3): the options section of the product editor (/stores/products/<slug>?section=product_options):
// the extras list (ProductExtras), an extra's options (ProductExtraOptions, ProductExtraOptionForm), an option's detail with its
// suboptions (ProductExtraOptionDetails, ProductExtraSuboption) and the custom fields (…MetaFields).
// Synthetic session and closed network, like l4-c1-product-core.spec.js. The origin is the one the test is served from (baseURL), so
// it runs against any port. Reads are answered here; writes (POST/PUT/DELETE) are answered and recorded to check their payloads.
// Set E2E_SCREENS_DIR to keep one screenshot per case and width outside the product tree.
import { expect, test } from '@playwright/test'

const API = '/fixture-api/v1/en/brand-fixture'
const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } }
const EDITOR = '/stores/products/synthetic-kitchen?category=401&product=501&section=product_options'

const user = { id: 999999, name: 'Synthetic', lastname: 'Operator', email: 'operator@example.invalid', level: 0, enabled: true }
const language = { id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }
const envelope = result => ({
  error: false,
  result,
  pagination: { current_page: 1, page_size: 10, total_pages: 1, total: Array.isArray(result) ? result.length : 0, from: 1, to: Array.isArray(result) ? result.length : 0 }
})

const SUBOPTION = { id: 901, name: 'Ketchup', price: 0.5, rank: 1, enabled: true, max: 1, half_price: null, preselected: false }
const OPTION = { id: 801, name: 'Choose a sauce', min: 1, max: 2, rank: 1, enabled: true, conditioned: false, image: null, suboptions: [SUBOPTION] }
const EXTRA = { id: 701, name: 'Sauces', business_id: 1, rank: 1, enabled: true, external_id: null, metafields: [], options: [OPTION] }
const PRODUCT = {
  id: 501,
  name: 'Synthetic Dish',
  price: 12.5,
  description: 'An invented dish for a fixture.',
  enabled: true,
  category_id: 401,
  images: null,
  sku: 'SYN-501',
  quantity: 10,
  inventoried: false,
  in_offer: false,
  offer_price: null,
  cost_price: 6,
  featured: false,
  upselling: false,
  extras: [EXTRA],
  gallery: [],
  tags: [],
  ingredients: [],
  metafields: [],
  duration: 15,
  type: 'product'
}
const CATEGORY = { id: 401, name: 'Synthetic Category', enabled: true, rank: 1, products: [PRODUCT], subcategories: [] }
const BUSINESS = {
  id: 1,
  name: 'Synthetic Kitchen',
  slug: 'synthetic-kitchen',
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
  laundry: false,
  alcohol: false,
  groceries: false,
  use_business_schedule: false,
  schedule: [],
  owners: [],
  categories: [CATEGORY],
  extras: [EXTRA]
}
const METAFIELDS = [
  { id: 1, key: 'allergen', value: 'nuts', value_type: 'text' },
  { id: 2, key: 'spicy', value: '1', value_type: 'boolean' }
]

// What the API answers, by method and path (without the API root). `body` is the parsed payload of a write.
function answer (method, path, body) {
  if (method === 'GET') {
    if (/\/business$/.test(path)) return envelope([BUSINESS])
    if (/\/categories\/\d+\/products\/\d+$/.test(path)) return envelope(PRODUCT)
    if (/\/categories\/\d+\/products$/.test(path)) return envelope([PRODUCT])
    if (/\/categories$/.test(path)) return envelope([CATEGORY])
    if (/\/business\/[^/]+\/extras$/.test(path)) return envelope([EXTRA])
    if (/\/metafields$/.test(path)) return envelope(METAFIELDS)
    if (/\/business\/[^/]+$/.test(path)) return envelope(BUSINESS)
    return envelope([])
  }
  if (method === 'POST' && /\/extras$/.test(path)) return envelope({ id: 703, rank: 2, enabled: true, options: [], metafields: [], business_id: 1, ...body })
  if (method === 'PUT' && /\/extras\/701$/.test(path)) return envelope({ ...EXTRA, ...body })
  if (method === 'POST' && /\/extras\/701\/options$/.test(path)) return envelope({ id: 802, rank: 2, image: null, ...body })
  if (method === 'POST' && /\/options\/801\/suboptions$/.test(path)) return envelope({ id: 902, rank: 2, ...body })
  if (method === 'DELETE') return envelope('ok')
  return envelope({})
}

// A console error is the app's, unless the closed boundary caused it: a blocked external request or the dev server's blocked HMR socket.
const harnessNoise = text => /ERR_BLOCKED_BY_CLIENT|\[vite\] failed to connect to websocket/.test(text)

async function setUp ({ context, page }, viewport, origin) {
  const log = { writes: [], blockedExternal: [], unknownLocal: [], localAssets: 0 }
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
      const body = method === 'GET' ? undefined : JSON.parse(request.postData() || '{}')
      if (method !== 'GET') log.writes.push({ method, path, body })
      return route.fulfill({ json: answer(method, path, body) })
    }
    if (url.origin === origin && method === 'GET') {
      log.localAssets += 1
      return route.continue()
    }
    log.blockedExternal.push(`${method} ${url.origin}${url.pathname}`)
    return route.abort('blockedbyclient')
  })
  await context.routeWebSocket(/.*/, socket => socket.close())
  const problems = []
  page.on('pageerror', error => problems.push(`pageerror: ${error.message}`))
  page.on('console', message => {
    if (message.type() !== 'error' || harnessNoise(message.text())) return
    problems.push(`console.error: ${message.text().slice(0, 240)} (${message.location().url})`)
  })
  await page.setViewportSize(viewport)
  return { log, problems }
}

const shot = (page, name, slug) => process.env.E2E_SCREENS_DIR
  ? page.screenshot({ path: `${process.env.E2E_SCREENS_DIR}/${name}-${slug}.png`, fullPage: true })
  : undefined

// No sideways scroll in the document, nor in the open panel or dialog.
const expectNoSidewaysScroll = (page, what) => expect.poll(
  () => page.evaluate(() => {
    const root = document.scrollingElement
    const overlays = [...document.querySelectorAll('[role="dialog"], #extra_options')]
    return Math.max(root.scrollWidth - root.clientWidth, ...overlays.map(el => el.scrollWidth - el.clientWidth))
  }),
  { message: `${what}: no sideways scroll in the document, the panel or the dialog`, timeout: 6000 }
).toBeLessThanOrEqual(0)

async function openEditor (page) {
  await page.goto(EDITOR, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Product options', exact: true })).toBeVisible({ timeout: 90000 })
  await expect(page.getByText('Sauces', { exact: true }).first()).toBeVisible()
}

// Opens the extra «Sauces»: a side panel from 1000px, a Product Dialog under it.
async function openExtra (page) {
  await page.locator('.draggable-extra').filter({ hasText: 'Sauces' }).locator('.name').click()
  await expect(page.getByText('Choose a sauce', { exact: true })).toBeVisible()
}

const lastWrite = (log, method, pattern) => log.writes.filter(write => write.method === method && pattern.test(write.path)).at(-1)

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test.describe(`${name} ${viewport.width}px`, () => {
    test.describe.configure({ timeout: 120000 })

    test('extras list: add an extra (POST) and rename it (PUT)', async ({ context, page, baseURL }) => {
      const { log, problems } = await setUp({ context, page }, viewport, new URL(baseURL).origin)
      await openEditor(page)
      await expectNoSidewaysScroll(page, 'list')
      const add = page.getByRole('button', { name: 'Add product option', exact: true }).first()
      await expect.soft(add, 'list: the add button is a Product button').toHaveClass(/odc-btn/)
      await shot(page, name, 'extras-list')

      await add.click()
      await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Toppings')
      await page.getByRole('button', { name: 'Add', exact: true }).click()
      await expect(page.getByText('Toppings', { exact: true }).first()).toBeVisible()
      expect(lastWrite(log, 'POST', /\/business\/1\/extras$/)?.body).toEqual({ business_id: 1, name: 'Toppings' })

      await page.getByRole('button', { name: 'Edit Sauces', exact: true }).click()
      const dialog = page.getByRole('dialog', { name: 'Product option' })
      await expect(dialog).toBeVisible()
      await expect.soft(dialog.getByRole('button', { name: 'Save', exact: true }), 'rename: Save is a Product button').toHaveClass(/odc-btn/)
      await expectNoSidewaysScroll(page, 'rename dialog')
      await shot(page, name, 'extras-rename')
      await dialog.getByRole('textbox', { name: 'Name' }).fill('Sauces and dips')
      await dialog.getByRole('button', { name: 'Save', exact: true }).click()
      await expect.poll(() => lastWrite(log, 'PUT', /\/business\/1\/extras\/701$/)?.body).toEqual({ name: 'Sauces and dips' })

      expect(problems).toEqual([])
      expect(log.localAssets, 'the application loaded its local assets').toBeGreaterThan(0)
    })

    test('options of an extra: panel or dialog, add an option (POST with min/max)', async ({ context, page, baseURL }) => {
      const { log, problems } = await setUp({ context, page }, viewport, new URL(baseURL).origin)
      await openEditor(page)
      await openExtra(page)
      if (viewport.width >= 1000) await expect(page.locator('#extra_options')).toBeVisible()
      else await expect(page.getByRole('dialog', { name: 'Product option' })).toBeVisible()
      await expectNoSidewaysScroll(page, 'options')
      await shot(page, name, 'extra-options')

      // min and max first: the name is the last field, because a typed name submits the form after a pause
      const scope = viewport.width >= 1000 ? page.locator('#extra_options') : page.getByRole('dialog', { name: 'Product option' })
      await scope.locator('input[name="min"]').fill('1')
      await scope.locator('input[name="max"]').fill('3')
      await scope.getByPlaceholder('Write a name').fill('Pick a dip')
      await expect.poll(() => lastWrite(log, 'POST', /\/extras\/701\/options$/)?.body, { timeout: 8000 }).toMatchObject({ name: 'Pick a dip', enabled: true })
      const body = lastWrite(log, 'POST', /\/extras\/701\/options$/).body
      expect([Number(body.min), Number(body.max)]).toEqual([1, 3])
      // the new option opens its detail dialog
      const detail = page.getByRole('dialog', { name: 'Product option' }).last()
      await expect(detail).toBeVisible()
      await expect.soft(detail, 'detail dialog is the Product dialog').toHaveClass(/odc-dialog/)
      await expectNoSidewaysScroll(page, 'option detail')
      await shot(page, name, 'option-detail-new')

      expect(problems).toEqual([])
    })

    test('option detail: add a suboption with a price (POST), delete one with the confirm (DELETE)', async ({ context, page, baseURL }) => {
      const { log, problems } = await setUp({ context, page }, viewport, new URL(baseURL).origin)
      await openEditor(page)
      await openExtra(page)
      await page.getByText('Choose a sauce', { exact: true }).click()
      const detail = page.getByRole('dialog', { name: 'Product option' }).last()
      await expect(detail.getByRole('heading', { name: 'Modifier options' })).toBeVisible()
      // the suboption names are inputs, so they are found by their value attribute
      await expect(detail.locator('input[value="Ketchup"]')).toBeVisible()
      // a suboption name keeps a usable width (under 768px it was squeezed to nothing)
      expect((await detail.locator('input[value="Ketchup"]').boundingBox()).width, 'suboption name width').toBeGreaterThan(120)
      await expectNoSidewaysScroll(page, 'option detail')
      await shot(page, name, 'option-detail')

      await detail.getByRole('textbox', { name: 'Name', exact: true }).last().fill('Mayo')
      await detail.getByRole('textbox', { name: 'Price' }).last().fill('1.25')
      await detail.getByRole('button', { name: 'Add', exact: true }).click()
      await expect.poll(() => lastWrite(log, 'POST', /\/options\/801\/suboptions$/)?.body).toEqual({ name: 'Mayo', price: '1.25', enabled: true })
      await expect(detail.locator('input[value="Mayo"]')).toBeVisible()

      // «More actions»: the option's own, then one per suboption in rank order (Ketchup, Mayo)
      await detail.getByRole('button', { name: 'More actions' }).nth(1).click()
      await page.getByRole('menuitem', { name: 'Delete' }).click()
      const confirm = page.getByRole('alertdialog')
      await expect(confirm).toBeVisible()
      await expect.soft(confirm.getByRole('button', { name: 'Accept' }), 'confirm: Accept is a Product button').toHaveClass(/odc-btn/)
      await shot(page, name, 'suboption-delete-confirm')
      await confirm.getByRole('button', { name: 'Accept' }).click()
      await expect.poll(() => lastWrite(log, 'DELETE', /\/options\/801\/suboptions\/901$/)).toBeTruthy()
      await expect(detail.locator('input[value="Ketchup"]')).toHaveCount(0)

      expect(problems).toEqual([])
    })

    test('custom fields of the option: the dialog opens and lists the fields', async ({ context, page, baseURL }) => {
      const { problems } = await setUp({ context, page }, viewport, new URL(baseURL).origin)
      await openEditor(page)
      await openExtra(page)
      await page.getByText('Choose a sauce', { exact: true }).click()
      const detail = page.getByRole('dialog', { name: 'Product option' }).last()
      await expect(detail.getByRole('heading', { name: 'Modifier options' })).toBeVisible()
      // the option's own menu is the first «More actions» of its dialog
      await detail.getByRole('button', { name: 'More actions' }).first().click()
      await page.getByRole('menuitem', { name: 'Custom Fields' }).click()
      const fields = page.getByRole('dialog', { name: 'Custom Fields' })
      await expect(fields).toBeVisible()
      await expect(fields.getByText('allergen', { exact: true })).toBeVisible()
      await expect(fields.getByText('nuts', { exact: true })).toBeVisible()
      await expect.soft(fields, 'custom fields dialog is the Product dialog').toHaveClass(/odc-dialog/)
      await expectNoSidewaysScroll(page, 'custom fields')
      await shot(page, name, 'option-custom-fields')

      expect(problems).toEqual([])
    })
  })
}
