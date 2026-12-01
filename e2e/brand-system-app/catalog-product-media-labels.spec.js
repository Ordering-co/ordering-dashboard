// (group P4): the media and label sections of the product editor (/stores/products/<slug>?category=&product=&section=)
// after the move to design tokens and Shared/Product: Product images (ProductGallery), Product video (ProductVideos), Labels
// (ProductTagsList + ProductTagDetails) and Ingredients (ProductIngredient + ProductIngredientDetails).
//
// Synthetic boundary: a stored session, every API read answered here and closed to anything else; every write (POST/PUT/DELETE)
// is answered by this spec and recorded, so each flow can check the payload it sends (the one main sends: see the controllers in
// src/@/components-dashboard/src/components/{ProductGallery,ProductTagsList,ProductTagDetails,ProductIngredient}).
// The origin is the one the browser loads (baseURL), so the same spec runs on any port.
// Set E2E_SCREENS_DIR to keep one screenshot per case and width outside the product tree.
import { expect, test } from '@playwright/test'
import { tokens } from '../../src/brand/ordering.tokens.generated'

const API = '/fixture-api/v1/en/brand-fixture'
const ROOT = '/stores/products/synthetic-kitchen'
const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } }
const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAUEBAAAACwAAAAAAQABAAACAkQBADs='

const user = { id: 999999, name: 'Synthetic', lastname: 'Operator', email: 'operator@example.invalid', level: 0, enabled: true }
const language = { id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }

const PHOTOS = [
  { id: 9001, type: 1, title: 'Front view', file: PIXEL },
  { id: 9002, type: 1, title: 'Side view', file: PIXEL }
]
const PRODUCT = {
  id: 501,
  name: 'Synthetic Dish',
  price: 12.5,
  description: 'An invented dish for a fixture.',
  enabled: true,
  category_id: 401,
  business_id: 1,
  images: null,
  sku: 'SYN-501',
  quantity: 10,
  inventoried: false,
  in_offer: false,
  offer_price: null,
  cost_price: 6,
  featured: false,
  upselling: false,
  extras: [],
  gallery: PHOTOS,
  tags: [],
  ingredients: [{ id: 801, name: 'Tomato' }, { id: 802, name: 'Basil leaf' }],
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
  use_business_schedule: false,
  schedule: [],
  owners: [],
  categories: [CATEGORY]
}
const TAGS = [
  { id: 701, name: 'Spicy', image: null },
  { id: 702, name: 'Vegetarian', image: null },
  { id: 703, name: 'Gluten free with a long label name', image: null }
]

const envelope = result => ({
  error: false,
  result,
  pagination: { current_page: 1, page_size: 10, total_pages: 1, total: Array.isArray(result) ? result.length : 0, from: 1, to: Array.isArray(result) ? result.length : 0 }
})

// What the shell and the catalogue read; anything else answers an empty list and is logged in `unknownReads`.
const READS = new Map([
  ['/users/me', user],
  ['/validationfields', []],
  ['/languages', [language]],
  ['/translations', {}],
  ['/current', { code: 'brand-fixture', name: 'Synthetic test tenant', status: 'active' }],
  ['/current/support', {}],
  ['/google_actions/status', {}],
  ['/configs', {}],
  ['/order_options', { carts: [] }],
  ['/billing/subscriptions', []],
  ['/billing/subscriptions/upgrade-offer', null],
  ['/sites', []],
  ['/builder/apps', []],
  ['/plugins', []],
  ['/plugins/key/braintree', null],
  ['/ai/agents', []],
  ['/orders', []],
  ['/controls/orders', {}],
  [`/users/${user.id}`, user],
  ['/business', [BUSINESS]],
  ['/backoffice/businesses', [BUSINESS]],
  ['/business/synthetic-kitchen', BUSINESS],
  ['/business/1/categories', [CATEGORY]],
  ['/business/1/categories/401/products', [PRODUCT]],
  ['/business/1/categories/401/products/501', PRODUCT],
  ['/business_types', []],
  ['/countries', []],
  ['/offers', []],
  ['/paymethods', []],
  ['/config_categories', []]
])

// The answer to a write, per endpoint (only what the flows below need); every write is recorded first.
const writeResult = (method, path, body) => {
  if (method === 'POST' && path.endsWith('/gallery')) return { id: 9100, ...body }
  if (method === 'POST' && path === '/tags') return { id: 704, image: null, ...body }
  if (method === 'POST' && /^\/tags\/\d+$/.test(path)) return { id: Number(path.split('/').pop()), ...body }
  if (method === 'POST' && path.endsWith('/ingredients')) return { id: 803, ...body }
  return {}
}

async function install ({ context, page, baseURL }) {
  const origin = new URL(baseURL).origin
  const log = { writes: [], tagReads: [], unknownReads: [], unknownLocal: [], blockedExternal: [], fakedExternal: [] }
  await context.route('**/*', async route => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    const label = `${method} ${url.origin}${url.pathname}`
    if (url.origin === origin && url.pathname.startsWith(`${API}/`)) {
      const path = url.pathname.slice(API.length)
      if (method !== 'GET') {
        let body = null
        try { body = JSON.parse(request.postData() || 'null') } catch { body = request.postData() }
        log.writes.push({ method, path, body })
        return route.fulfill({ json: { error: false, result: writeResult(method, path, body) } })
      }
      if (path === '/tags') {
        const where = url.searchParams.get('where')
        log.tagReads.push(where)
        let tags = TAGS
        if (where) {
          // the controller sends one `name ilike %<text>%` condition (the query string is decoded once by searchParams)
          const text = JSON.parse(where).conditions[0].value.value.replace(/%/g, '').toLowerCase()
          tags = TAGS.filter(tag => tag.name.toLowerCase().includes(text))
        }
        return route.fulfill({ json: envelope(tags) })
      }
      if (!READS.has(path)) log.unknownReads.push(path)
      return route.fulfill({ json: envelope(READS.has(path) ? READS.get(path) : []) })
    }
    if (url.origin === origin && method === 'GET') {
      const known = /^\/(src\/|node_modules\/|i18n\/|@vite\/|@id\/|@fs\/|brand\/ordering\/|stores\/)/.test(url.pathname) ||
        ['/login', '/@react-refresh', '/config.json', '/default-favicon.png', '/default-logo.png', '/env.js', '/favicon.ico', '/favicon.png', '/manifest.json'].includes(url.pathname)
      if (known) return route.continue()
      log.unknownLocal.push(label)
    }
    // the video check of ProductVideos asks YouTube's oEmbed: answered here, not reached
    if (url.hostname.endsWith('youtube.com') && url.pathname === '/oembed') {
      log.fakedExternal.push(label)
      return route.fulfill({ json: { title: 'Synthetic video' }, headers: { 'access-control-allow-origin': '*' } })
    }
    log.blockedExternal.push(label)
    return route.abort('blockedbyclient')
  })
  await context.routeWebSocket(/.*/, socket => socket.close())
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

  // The closed boundary causes the blocked-request errors and the dev server's HMR socket; anything else is the app's.
  const problems = []
  page.on('pageerror', error => problems.push(`pageerror: ${error.message}`))
  page.on('console', message => {
    const text = message.text()
    if (message.type() !== 'error' || /ERR_BLOCKED_BY_CLIENT|\[vite\] failed to connect to websocket/.test(text)) return
    problems.push(`console.error: ${text.slice(0, 240)} (${message.location().url})`)
  })
  return { log, problems }
}

const shot = (page, testInfo, name, slug) => page.screenshot({
  path: process.env.E2E_SCREENS_DIR ? `${process.env.E2E_SCREENS_DIR}/${name}-${slug}.png` : testInfo.outputPath(`${name}-${slug}.png`),
  fullPage: true
})

// Panels slide in: measured once they rest. The document, the editor panel and any open sheet or dialog must not scroll sideways.
const expectNoSidewaysScroll = (page, what) => expect.poll(
  () => page.evaluate(() => {
    const over = el => (el ? el.scrollWidth - el.clientWidth : 0)
    return Math.max(
      over(document.scrollingElement),
      over(document.querySelector('#product_details')),
      ...[...document.querySelectorAll('.odc-sheet, .odc-dialog')].map(over)
    )
  }),
  { message: `${what}: no sideways scroll in the document, the editor or the open sheet or dialog`, timeout: 8000 }
).toBeLessThanOrEqual(0)

// The computed colour a design token paints, resolved on a probe element (so the check follows the token, not a literal)
const tokenColor = (page, property, variable) => page.evaluate(([property, variable]) => {
  const probe = document.createElement('div')
  probe.style.cssText = `position:fixed;visibility:hidden;${property}:var(${variable})`
  document.body.append(probe)
  const value = getComputedStyle(probe)[property === 'background' ? 'backgroundColor' : property]
  probe.remove()
  return value
}, [property, variable])

async function open (page, section, extra = '') {
  await page.goto(`${ROOT}?category=401&product=501&section=${section}${extra}`, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('#product_details')).toBeVisible({ timeout: 90000 })
  // the first-visit notice (an Accept dialog) can sit over the editor; closing it is not part of the flow under test
  const notice = page.getByRole('button', { name: 'Accept', exact: true })
  if (await notice.last().waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) await notice.last().click()
}

const expectProductPrimary = async (page, button, what) => {
  await page.mouse.move(0, 0) // off the button: the hover colour is another token
  await expect.soft(button, `${what}: a Product button`).toHaveClass(/odc-btn/)
  await expect.soft(button, `${what}: Product text size`).toHaveCSS('font-size', tokens.font.size.productUi)
  await expect.soft(button, `${what}: primary colour is the Product action token`).toHaveCSS('background-color', await tokenColor(page, 'background', '--od-x-tenant-action, var(--od-action)'))
}

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test.describe(`${name} ${viewport.width}px`, () => {
    test.describe.configure({ timeout: 240000 })

    test.beforeEach(async ({ page }) => { await page.setViewportSize(viewport) })

    // ---- 1. Gallery: two images, delete one through the ConfirmDialog ----
    test('gallery: two images, delete one through the ConfirmDialog', async ({ context, page, baseURL }, testInfo) => {
      const { log, problems } = await install({ context, page, baseURL })
      await open(page, 'product_images')
      const gallery = page.locator('.odc-pgal')
      await expect(gallery.getByRole('heading', { name: 'Product images' })).toBeVisible()
      await expect(gallery.locator('.odc-pgal-image img')).toHaveCount(2)
      await expectNoSidewaysScroll(page, 'gallery')
      await expect.soft(gallery.getByRole('textbox', { name: 'Title' }).first(), 'gallery: Title is a Product TextField').toHaveClass(/odc-field-input/)
      await shot(page, testInfo, name, 'gallery')

      await gallery.getByRole('button', { name: 'More actions' }).first().click()
      await page.getByRole('menuitem', { name: 'Delete' }).click()
      const confirm = page.locator('.odc-dialog', { hasText: 'delete this image' })
      await expect(confirm).toBeVisible()
      await expect.soft(confirm, 'gallery: the ConfirmDialog is the Product dialog').toHaveCSS('background-color', await tokenColor(page, 'background', '--od-x-dialog-bg'))
      const accept = confirm.getByRole('button', { name: 'Accept', exact: true })
      await expect.soft(accept, 'gallery: Accept is a Product button (danger variant)').toHaveClass(/odc-btn/)
      await expect.soft(accept, 'gallery: Accept text size').toHaveCSS('font-size', tokens.font.size.productUi)
      await expectNoSidewaysScroll(page, 'gallery confirm')
      await shot(page, testInfo, name, 'gallery-confirm')

      await confirm.getByRole('button', { name: 'Accept', exact: true }).click()
      await expect.poll(() => log.writes.length).toBe(1)
      // main sends DELETE .../products/501/gallery/<id> with no body
      expect(log.writes[0]).toEqual({ method: 'DELETE', path: `/business/1/categories/401/products/501/gallery/${PHOTOS[0].id}`, body: null })
      await expect(gallery.locator('.odc-pgal-image img')).toHaveCount(1)
      expect(problems).toEqual([])
      expect(log.unknownLocal).toEqual([])
    })

    // ---- 2. Videos: add one by URL ----
    test('videos: add a video by URL', async ({ context, page, baseURL }, testInfo) => {
      const { log, problems } = await install({ context, page, baseURL })
      await open(page, 'product_video')
      const videos = page.locator('.odc-pvid')
      await expect(videos.getByRole('heading', { name: 'Product videos' })).toBeVisible()
      const field = videos.getByRole('textbox', { name: 'Youtube Video URL' })
      await expect.soft(field, 'videos: the URL is a Product TextField').toHaveClass(/odc-field-input/)
      const add = videos.getByRole('button', { name: 'Add', exact: true })
      await expectProductPrimary(page, add, 'videos: Add')
      await expectNoSidewaysScroll(page, 'videos')
      await shot(page, testInfo, name, 'videos')

      const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
      await field.fill(url)
      await add.click()
      await expect.poll(() => log.writes.length).toBe(1)
      expect(log.writes[0]).toEqual({ method: 'POST', path: '/business/1/categories/401/products/501/gallery', body: { video: url, type: 2 } })
      expect(log.fakedExternal.length, 'the video is checked with the oEmbed first').toBe(1)
      await expect(videos.locator('.odc-pvid-url')).toHaveText(url)
      await expectNoSidewaysScroll(page, 'videos after adding')
      expect(problems).toEqual([])
      expect(log.unknownLocal).toEqual([])
    })

    // ---- 3. Labels: list with search, rename in the Sheet, Add new label ----
    test('labels: search, rename one in the Sheet, add a new label', async ({ context, page, baseURL }, testInfo) => {
      const { log, problems } = await install({ context, page, baseURL })
      await open(page, 'product_details', '&tab=labels')
      const list = page.locator('.odc-ptags')
      await expect(list.getByText('Spicy', { exact: true })).toBeVisible()
      await expect(list.locator('.odc-ptags-row')).toHaveCount(3)
      const search = list.getByRole('searchbox', { name: 'Search' })
      await expect.soft(search, 'labels: the search is the Product SearchField').toBeVisible()
      // the placeholder of a label without an image is a light gray (main's), not the near-black --od-surface-strong
      await expect.soft(list.locator('.odc-ptags-thumb').first(), 'labels: the thumbnail placeholder is not near-black').not.toHaveCSS('background-color', await tokenColor(page, 'background', '--od-surface-strong'))
      await expectNoSidewaysScroll(page, 'labels')
      await shot(page, testInfo, name, 'labels')

      await search.fill('veg')
      await expect(list.locator('.odc-ptags-row')).toHaveCount(1)
      await expect(list.getByText('Vegetarian', { exact: true })).toBeVisible()
      const searched = log.tagReads.filter(Boolean)
      expect(searched.length).toBeGreaterThan(0)
      expect(JSON.parse(searched.at(-1))).toEqual({ conditions: [{ attribute: 'name', value: { condition: 'ilike', value: '%veg%' } }], conector: 'AND' })
      await search.fill('')
      await expect(list.locator('.odc-ptags-row')).toHaveCount(3)

      await list.getByText('Spicy', { exact: true }).click()
      const sheet = page.locator('.odc-sheet')
      await expect(sheet.getByRole('heading', { name: 'Spicy' })).toBeVisible()
      await expect.soft(sheet, 'labels: the detail is the Product Sheet').toHaveCSS('background-color', await tokenColor(page, 'background', '--od-x-dialog-bg'))
      await expect(sheet.getByRole('button', { name: 'More actions' }), 'an existing label has its Delete menu').toBeVisible()
      const save = sheet.getByRole('button', { name: 'Save', exact: true })
      await expect(save).toBeDisabled()
      await expectNoSidewaysScroll(page, 'label sheet')
      await shot(page, testInfo, name, 'labels-sheet')

      await sheet.getByRole('textbox', { name: /^Name/ }).fill('Very spicy')
      await expectProductPrimary(page, save, 'labels: Save')
      await save.click()
      await expect.poll(() => log.writes.length).toBe(1)
      // main saves a label with POST /tags/<id> and only the changed keys
      expect(log.writes[0]).toEqual({ method: 'POST', path: '/tags/701', body: { name: 'Very spicy' } })
      await expect(list.getByText('Very spicy', { exact: true })).toBeVisible()

      await sheet.getByRole('button', { name: 'Close', exact: true }).first().click()
      await expect(sheet).toHaveCount(0)
      await list.getByRole('button', { name: 'Add new label' }).click()
      await expect(sheet.getByRole('heading', { name: 'Add new label' })).toBeVisible()
      await expect(sheet.getByRole('button', { name: 'More actions' }), 'a new label has no Delete menu').toHaveCount(0)
      await expectNoSidewaysScroll(page, 'new label sheet')
      await shot(page, testInfo, name, 'labels-new')
      expect(problems).toEqual([])
      expect(log.unknownLocal).toEqual([])
    })

    // ---- 4. Ingredients: add one (inline from 1000px, a Dialog below) ----
    test('ingredients: add one', async ({ context, page, baseURL }, testInfo) => {
      const { log, problems } = await install({ context, page, baseURL })
      await open(page, 'ingredients')
      const section = page.locator('.odc-ping')
      await expect(section.getByRole('heading', { name: /^Ingredients/ })).toBeVisible()
      await expect(section.locator('.odc-ping-option')).toHaveCount(2)
      await expectNoSidewaysScroll(page, 'ingredients')
      await shot(page, testInfo, name, 'ingredients')

      await section.getByRole('button', { name: 'Add ingredient' }).first().click()
      const inDialog = viewport.width < 1000
      const dialog = page.locator('.odc-dialog', { hasText: 'Add ingredient' })
      if (inDialog) {
        await expect(dialog).toBeVisible()
        await expect.soft(dialog, 'ingredients: below 1000px the details open in the Product Dialog').toHaveCSS('background-color', await tokenColor(page, 'background', '--od-x-dialog-bg'))
      } else {
        await expect(page.locator('.odc-pingd h1', { hasText: 'Add ingredient' })).toBeVisible()
        await expect(page.locator('.odc-dialog')).toHaveCount(0)
      }
      const details = page.locator('.odc-pingd')
      await expect(details).toBeVisible()
      const create = details.getByRole('button', { name: 'Add', exact: true })
      await expect(create).toBeDisabled()
      await expectNoSidewaysScroll(page, 'new ingredient')
      await shot(page, testInfo, name, 'ingredients-add')

      await details.getByRole('textbox', { name: /^Name/ }).fill('Fresh basil')
      await expectProductPrimary(page, create, 'ingredients: Add')
      await create.click()
      await expect.poll(() => log.writes.length).toBe(1)
      expect(log.writes[0]).toEqual({
        method: 'POST',
        path: '/business/1/categories/401/products/501/ingredients',
        body: { business_id: 1, category_id: 401, product_id: 501, name: 'Fresh basil' }
      })
      expect(problems).toEqual([])
      expect(log.unknownLocal).toEqual([])
    })
  })
}
