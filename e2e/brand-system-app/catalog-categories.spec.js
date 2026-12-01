// /stores/products/<slug> (catalog) after the move to design tokens and Shared/Product: the category panel
// (BusinessProductsCategoyDetails + BusinessProductsCategoyInfo) and the add-product panel (BusinessProductAddForm) in the Product Sheet.
// Synthetic session and closed network, like drivers-groups.spec.js, but on the origin of the baseURL (the one dev server of the
// session). The reads are answered here; the writes (POST/PUT/DELETE of categories and products) are intercepted to check their payload.
// Set E2E_SCREENS_DIR to keep one screenshot per case and width outside the product tree.
import { expect, test } from '@playwright/test'
import { tokens } from '../../src/brand/ordering.tokens.generated'

const API = '/fixture-api/v1/en/brand-fixture'
const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } }
const SLUG = 'synthetic-kitchen'

const publicFiles = new Set(['/config.json', '/default-favicon.png', '/default-logo.png', '/env.js', '/favicon.ico', '/favicon.png', '/manifest.json'])
const localAssetPath = pathname =>
  /^\/(src\/|node_modules\/|i18n\/|@vite\/|@id\/|@fs\/|brand\/ordering\/)/.test(pathname) ||
  pathname === '/@react-refresh' ||
  publicFiles.has(pathname)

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
  quantity: 10,
  inventoried: false,
  extras: [],
  gallery: [],
  tags: [],
  ingredients: [],
  metafields: [],
  duration: 15,
  type: 'item'
}
const SUB = { id: 403, name: 'Synthetic Starters', enabled: true, rank: 1, parent_category_id: 401, products: [], subcategories: [] }
const CATEGORY = { id: 401, name: 'Synthetic Mains', slug: 'synthetic_mains', enabled: true, rank: 1, parent_category_id: null, products: [PRODUCT], subcategories: [SUB] }
const CATEGORY_2 = { id: 402, name: 'Synthetic Drinks', slug: 'synthetic_drinks', enabled: true, rank: 2, parent_category_id: null, products: [], subcategories: [] }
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
  food: true,
  schedule: [],
  owners: [],
  categories: [CATEGORY, CATEGORY_2]
}

const page2 = (result, extra) => ({
  error: false,
  result,
  pagination: { current_page: 1, page_size: 10, total_pages: 1, total: Array.isArray(result) ? result.length : 0, from: 1, to: Array.isArray(result) ? result.length : 0, ...extra }
})

// Reads of the shell and of the catalog. Anything else answers the empty envelope (and is listed in `unknownReads` for the report).
const shellReads = {
  '/users/me': user,
  [`/users/${user.id}`]: user,
  '/languages': [language],
  '/translations': {},
  '/current': { code: 'brand-fixture', name: 'Synthetic test tenant', status: 'active' },
  '/configs': {},
  '/order_options': { carts: [] },
  '/validationfields': [],
  '/billing/subscriptions': [],
  '/billing/subscriptions/upgrade-offer': null,
  '/current/support': {},
  '/google_actions/status': {},
  '/sites': [],
  '/builder/apps': [],
  '/plugins': [],
  '/plugins/key/braintree': null,
  '/ai/agents': [],
  '/orders': [],
  '/business': [BUSINESS],
  [`/business/${SLUG}`]: BUSINESS,
  '/business_types': [],
  '/taxes': [],
  '/fees': []
}

/**
 * One boundary for the context + the writes of the catalog, per test.
 * Writes answer a synthetic success and are recorded in `writes` with their parsed payload.
 */
async function install ({ context, page }, origin, viewport) {
  const log = { localAssets: 0, fixtureReads: 0, blockedExternal: [], blockedWrites: [], unknownLocalReads: [], unknownReads: [] }
  const writes = []
  const problems = []
  const root = `${origin}${API}`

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

  const parse = request => {
    const raw = request.postData() || ''
    try { return JSON.parse(raw) } catch (_) { return { __raw: raw.slice(0, 300) } }
  }

  await context.route('**/*', async route => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    const label = `${method} ${url.origin}${url.pathname}`
    if (url.origin === origin && url.pathname.startsWith(`${API}/`)) {
      const path = url.pathname.slice(API.length)
      if (method === 'GET') {
        log.fixtureReads += 1
        if (path in shellReads) return route.fulfill({ json: page2(shellReads[path]) })
        // /business/1/categories/401/products and /business/1/products
        if (/^\/business\/1(\/categories\/\d+)?\/products$/.test(path)) {
          const match = path.match(/categories\/(\d+)/)
          const rows = match ? (match[1] === '401' ? [PRODUCT] : []) : [PRODUCT]
          return route.fulfill({ json: page2(rows) })
        }
        if (/^\/business\/1\/categories$/.test(path)) return route.fulfill({ json: page2(BUSINESS.categories) })
        log.unknownReads.push(path)
        return route.fulfill({ json: page2([]) })
      }
      // the writes of the catalog are answered by the test's page.route below; anything else is blocked
      log.blockedWrites.push(label)
      return route.abort('blockedbyclient')
    }
    if (url.origin === origin && method === 'GET' && (url.pathname === '/login' || url.pathname.startsWith('/stores/') || localAssetPath(url.pathname))) {
      log.localAssets += 1
      return route.continue()
    }
    if (url.origin === origin && method === 'GET') log.unknownLocalReads.push(label)
    else if (method !== 'GET') log.blockedWrites.push(label)
    else log.blockedExternal.push(label)
    return route.abort('blockedbyclient')
  })
  await context.routeWebSocket(/.*/, socket => socket.close())

  // writes: they run before the fence above (`page.route` is matched first)
  await page.route(url => url.pathname.startsWith(`${API}/business/1/categor`) || url.pathname.startsWith(`${API}/business/1/products`), async route => {
    const request = route.request()
    const method = request.method()
    if (method === 'GET') return route.fallback()
    const path = new URL(request.url()).pathname.slice(API.length)
    const body = parse(request)
    writes.push({ method, path, body })
    if (method === 'DELETE') return route.fulfill({ json: page2({ id: 401 }) })
    // the SDK sends nested arrays as JSON text; the API answers the arrays
    if (method !== 'DELETE' && /^\/business\/1\/categories\/401$/.test(path)) return route.fulfill({ json: page2({ ...CATEGORY, ...body, products: CATEGORY.products, subcategories: CATEGORY.subcategories }) })
    if (method === 'POST' && path === '/business/1/categories') return route.fulfill({ json: page2({ id: 404, parent_category_id: null, products: [], subcategories: [], ...body }) })
    if (method === 'POST' && /^\/business\/1\/categories\/\d+\/products$/.test(path)) return route.fulfill({ json: page2({ id: 502, category_id: 401, ...body }) })
    return route.fulfill({ status: 404, json: { error: true, result: ['unexpected synthetic write'] } })
  })

  // a console error is the app's, unless the closed boundary caused it: a blocked external request or the dev server's blocked HMR socket
  const harnessNoise = text => /ERR_BLOCKED_BY_CLIENT|\[vite\] failed to connect to websocket|Failed to load resource: net::ERR_FAILED/.test(text)
  page.on('pageerror', error => problems.push(`pageerror: ${error.message}`))
  page.on('console', message => {
    if (message.type() !== 'error' || harnessNoise(message.text())) return
    problems.push(`console.error: ${message.text().slice(0, 240)} (${message.location().url})`)
  })
  await page.setViewportSize(viewport)
  return { log, writes, problems, root }
}

const expectClosedBoundary = log => {
  expect(log.unknownLocalReads, 'only explicit application documents and local assets may reach Vite').toEqual([])
  expect(log.localAssets, 'the application must load local assets').toBeGreaterThan(0)
  expect(log.fixtureReads, 'the application must use synthetic API responses').toBeGreaterThan(0)
  expect(log.blockedWrites, 'every write of the flows is intercepted by the test, none reaches the fence').toEqual([])
  expect(log.blockedExternal.every(label => !label.includes('/fixture-api/'))).toBe(true)
}

const shot = (page, name, slug) => process.env.E2E_SCREENS_DIR
  ? page.screenshot({ path: `${process.env.E2E_SCREENS_DIR}/${name}-${slug}.png`, fullPage: false })
  : Promise.resolve()

// The panel slides in: measured once it rests. The document and the open panel/dialog must not scroll sideways.
const expectNoSidewaysScroll = (page, what) => expect.poll(
  () => page.evaluate(() => {
    const root = document.scrollingElement
    const open = [...document.querySelectorAll('.odc-sheet, .odc-dialog')].map(node => node.scrollWidth - node.clientWidth)
    return Math.max(root.scrollWidth - root.clientWidth, ...open, 0)
  }),
  { message: `${what}: no sideways scroll in the document or the open panel`, timeout: 6000 }
).toBeLessThanOrEqual(0)

async function openCatalog (page, query = '') {
  await page.goto(`/stores/products/${SLUG}${query}`, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('h1', { hasText: 'Synthetic Kitchen' }).first()).toBeVisible({ timeout: 90000 })
  await expect(page.getByText('Synthetic Dish', { exact: false }).first()).toBeVisible({ timeout: 30000 })
}

const phone = page => (page.viewportSize()?.width ?? 1440) < 768

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test.describe(`${name} ${viewport.width}px`, () => {
    test.describe.configure({ timeout: 240000 })

    let ctx
    test.beforeEach(async ({ context, page }, testInfo) => {
      ctx = await install({ context, page }, new URL(testInfo.project.use.baseURL).origin, viewport)
    })

    // ---- 1. the catalog: list and category tree ----
    test('catalog: categories tree and products list', async ({ page }) => {
      await openCatalog(page)
      const tree = page.getByRole('region', { name: 'Categories' })
      await expect(tree).toBeVisible()
      if (phone(page)) await tree.locator('button.odc-cc-toggle').click()
      await expect(tree.getByText('Synthetic Mains').first()).toBeVisible()
      await expect(tree.getByText('Synthetic Drinks').first()).toBeVisible()
      // the sub-category is one level in
      await tree.getByRole('button', { name: 'Expand Synthetic Mains', exact: true }).click()
      await expect(tree.getByText('Synthetic Starters').first()).toBeVisible()
      // the primary of the page head is the Product button, at the Product text size
      const add = page.getByRole('button', { name: 'Add product', exact: true })
      await expect(add).toHaveClass(/odc-btn/)
      await expect(add).toHaveCSS('font-size', tokens.font.size.productUi)
      await expectNoSidewaysScroll(page, 'catalog')
      await shot(page, name, 'catalog')
      expect(ctx.problems).toEqual([])
      expectClosedBoundary(ctx.log)
    })

    // ---- 2. the category panel: edit -> PUT, create -> POST, delete -> DELETE ----
    test('category panel: edit saves (POST of the id), new category with POST, delete confirms and sends DELETE', async ({ page }) => {
      await openCatalog(page)
      // open the category the page chose by itself (the first one) with the pencil of the head
      await page.getByRole('button', { name: 'Edit Synthetic Mains', exact: true }).click()
      const sheet = page.locator('.odc-sheet')
      await expect(sheet).toBeVisible()
      const nameField = sheet.getByRole('textbox', { name: /^Category name/ })
      await expect(nameField).toHaveValue('Synthetic Mains')
      // the Sheet and its Save are Product's
      await expect(sheet.getByRole('button', { name: 'Save', exact: true })).toHaveClass(/odc-btn/)
      await expect(sheet.getByRole('button', { name: 'Save', exact: true })).toHaveCSS('font-size', tokens.font.size.productUi)
      await expect(nameField).toHaveClass(/odc-field-input/)
      await expectNoSidewaysScroll(page, 'category panel (edit)')
      await shot(page, name, 'category-edit')

      // edit the name and save: POST /business/1/categories/401 (the SDK's «save» of an existing category) with the model plus the new name (null keys and rank are dropped)
      await nameField.fill('Synthetic Mains Renamed')
      await sheet.getByRole('button', { name: 'Save', exact: true }).click()
      await expect.poll(() => ctx.writes.filter(w => w.path === '/business/1/categories/401' && w.method !== 'DELETE').length, { timeout: 15000 }).toBe(1)
      const put = ctx.writes.find(w => w.path === '/business/1/categories/401' && w.method !== 'DELETE')
      // the SDK sends a category save with an id as POST to /categories/<id> (as in main), not PUT
      expect(put.method).toBe('POST')
      expect(put.body).toMatchObject({ id: 401, name: 'Synthetic Mains Renamed', enabled: true })
      expect(put.body).not.toHaveProperty('rank')
      expect(Object.values(put.body).every(value => value !== null)).toBe(true)

      // delete: More actions > Delete opens the Product ConfirmDialog; Accept sends the DELETE
      await sheet.getByRole('button', { name: 'More actions', exact: true }).click()
      await page.getByRole('menuitem', { name: 'Delete', exact: true }).click()
      const confirm = page.locator('.odc-dialog').filter({ hasText: 'Are you sure that you want to delete this category?' })
      await expect(confirm).toBeVisible()
      await expect(confirm.getByRole('button', { name: 'Accept', exact: true })).toHaveClass(/odc-btn/)
      await expectNoSidewaysScroll(page, 'delete confirm')
      await shot(page, name, 'category-delete')
      await confirm.getByRole('button', { name: 'Accept', exact: true }).click()
      await expect.poll(() => ctx.writes.filter(w => w.method === 'DELETE').length, { timeout: 15000 }).toBe(1)
      expect(ctx.writes.find(w => w.method === 'DELETE').path).toBe('/business/1/categories/401')

      expect(ctx.problems).toEqual([])
      expectClosedBoundary(ctx.log)
    })

    test('category panel: a new category is created with POST', async ({ page }) => {
      await openCatalog(page)
      const tree = page.getByRole('region', { name: 'Categories' })
      await tree.getByRole('button', { name: 'Add new category', exact: true }).click()
      const sheet = page.locator('.odc-sheet')
      await expect(sheet).toBeVisible()
      await expect(sheet.getByText('New category', { exact: true })).toBeVisible()
      const nameField = sheet.getByRole('textbox', { name: /^Category name/ })
      await expect(nameField).toHaveValue('')
      await expectNoSidewaysScroll(page, 'category panel (new)')
      await nameField.fill('Synthetic Desserts')
      await shot(page, name, 'category-new')
      await sheet.getByRole('button', { name: 'Add', exact: true }).click()
      await expect.poll(() => ctx.writes.filter(w => w.path === '/business/1/categories').length, { timeout: 15000 }).toBe(1)
      const post = ctx.writes.find(w => w.path === '/business/1/categories')
      expect(post.method).toBe('POST')
      expect(post.body).toMatchObject({ name: 'Synthetic Desserts', slug: 'synthetic_desserts' })
      expect(ctx.problems).toEqual([])
      expectClosedBoundary(ctx.log)
    })

    // ---- 3. the add-product panel, in the Product Sheet ----
    test('add product panel: filling the form creates the product with POST', async ({ page }) => {
      await openCatalog(page)
      await page.getByRole('button', { name: 'Add product', exact: true }).click()
      const sheet = page.locator('.odc-sheet')
      await expect(sheet).toBeVisible()
      await expect(sheet.getByRole('heading', { name: 'New product' })).toBeVisible()
      const nameField = sheet.getByRole('textbox', { name: /^Product name/ })
      await expect(nameField).toHaveClass(/odc-field-input/)
      await expect(nameField).toHaveCSS('font-size', phone(page) ? '16px' : tokens.font.size.productUi)
      await nameField.fill('Synthetic Soup')
      await sheet.getByRole('spinbutton', { name: /^Price/ }).fill('7.5')
      await sheet.getByRole('textbox', { name: /^Description/ }).fill('An invented soup.')
      const save = sheet.getByRole('button', { name: 'Save', exact: true })
      await expect(save).toBeEnabled()
      await expect(save).toHaveClass(/odc-btn/)
      await expect(save).toHaveCSS('font-size', tokens.font.size.productUi)
      await expectNoSidewaysScroll(page, 'add product panel')
      await shot(page, name, 'product-add')
      await save.click()
      await expect.poll(() => ctx.writes.filter(w => w.method === 'POST').length, { timeout: 15000 }).toBe(1)
      const post = ctx.writes.find(w => w.method === 'POST')
      expect(post.path).toBe('/business/1/categories/401/products')
      expect(post.body).toMatchObject({ enabled: true, name: 'Synthetic Soup', slug: 'synthetic_soup', description: 'An invented soup.' })
      expect(Number(post.body.price)).toBe(7.5)
      expect(ctx.problems).toEqual([])
      expectClosedBoundary(ctx.log)
    })
  })
}
