// (group p5): four minor pages on tokens.
//   1. /stores/add, the delivery zone: the colors of the shapes on the map come from --od-action, --od-blue-800 and --od-green-700.
//   2. /driver-store-status: the filter row keeps its least width (--od-x-filter-field-min) and does not overflow at 390px.
//   3. /connect/order-with-google: the store picker is paginated; reaching the end of the list asks for the next page, with the
//      lookahead of --od-x-scroll-lookahead as the observer's rootMargin.
//   4. /builder/:productId, the theme editor: a changed color saves in the same text as before (#RRGGBB, rgba(r,g,b,a) with no spaces).
// Synthetic session and closed network, like product-options.spec.js: the origin is the one the test is served from
// (baseURL), so it runs against any port. Reads are answered here; writes (POST/PUT/DELETE) are answered and recorded.
// Set E2E_SCREENS_DIR to keep one screenshot per case and width outside the product tree.
import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { installFakeGoogleMaps } from './e9-fake-google-maps'

const API = '/fixture-api/v1/en/brand-fixture'
const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } }

const user = { id: 999999, name: 'Synthetic', lastname: 'Operator', email: 'operator@example.invalid', level: 0, enabled: true }
const language = { id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }
const envelope = (result, pagination) => ({
  error: false,
  result,
  pagination: pagination ?? { current_page: 1, page_size: 10, total_pages: 1, total: Array.isArray(result) ? result.length : 0, from: 1, to: Array.isArray(result) ? result.length : 0 }
})
const config = (key, value) => [key, { key, value }]
const CONFIGS = Object.fromEntries([
  config('google_maps_api_key', 'e2e-fake-key'),
  config('order_types_allowed', '1|2|3'),
  config('distance_unit', 'km')
])

// A console error is the app's, unless the closed boundary caused it: a blocked external request or the dev server's blocked HMR socket.
const harnessNoise = text => /ERR_BLOCKED_BY_CLIENT|\[vite\] failed to connect to websocket/.test(text)

// `answer(method, url, body)` returns the JSON of a page's own reads and writes, or undefined for the common boot reads below.
async function setUp ({ context, page }, viewport, origin, answer, { fakeMaps = false } = {}) {
  const log = { writes: [], reads: [], blockedExternal: [], localAssets: 0 }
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
    // what the app hands to IntersectionObserver, to read the lookahead it asks for
    const Native = window.IntersectionObserver
    window.__observerMargins = []
    window.IntersectionObserver = class extends Native {
      constructor (callback, options) {
        super(callback, options)
        window.__observerMargins.push(this.rootMargin)
      }
    }
  }, { language, user, origin })
  if (fakeMaps) await installFakeGoogleMaps(context)
  await context.route('**/*', async route => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    if (url.origin === origin && url.pathname.startsWith('/fixture-api/')) {
      const body = method === 'GET' ? undefined : JSON.parse(request.postData() || '{}')
      const rel = url.pathname.slice(API.length)
      if (method === 'GET') log.reads.push(`${rel}${url.search}`)
      else log.writes.push({ method, path: rel, body })
      const own = answer(method, url, body, rel)
      if (own !== undefined) return route.fulfill({ json: own })
      if (method !== 'GET') return route.fulfill({ json: envelope('ok') })
      if (/\/users\/me$/.test(url.pathname)) return route.fulfill({ json: envelope(user) })
      if (/\/configs$/.test(url.pathname)) return route.fulfill({ json: envelope(CONFIGS) })
      if (/\/languages$/.test(url.pathname)) return route.fulfill({ json: envelope([language]) })
      if (/\/current$/.test(url.pathname)) return route.fulfill({ json: envelope({ code: 'brand-fixture', name: 'Synthetic test tenant', status: 'active' }) })
      return route.fulfill({ json: envelope([]) })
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
    const overlays = [...document.querySelectorAll('[role="dialog"]')]
    return Math.max(root.scrollWidth - root.clientWidth, ...overlays.map(el => el.scrollWidth - el.clientWidth))
  }),
  { message: `${what}: no sideways scroll in the document or the dialog`, timeout: 6000 }
).toBeLessThanOrEqual(0)

const rootToken = (page, token) => page.evaluate(name => getComputedStyle(document.documentElement).getPropertyValue(name).trim(), token)
const lastWrite = (log, method, pattern) => log.writes.filter(write => write.method === method && pattern.test(write.path)).at(-1)

// ---- 1. /stores/add ----
const answerStoreAdd = (method, url) => {
  // the onboarding gate asks whether the project has any store: one id, so the add page itself opens
  if (method === 'GET' && /\/business$/.test(url.pathname) && url.searchParams.get('params') === 'id' && url.searchParams.get('page_size') === '1') return envelope([{ id: 1 }])
}

// ---- 2. /driver-store-status ----
const STORES = [
  { id: 920001, name: 'Synthetic Store Alpha', slug: 'synthetic-store-alpha', enabled: true, logo: null },
  { id: 920002, name: 'Synthetic Store Beta', slug: 'synthetic-store-beta', enabled: true, logo: null }
]
const DRIVER = { id: 960001, name: 'Ada', lastname: 'Lovelace', enabled: true, available: true, level: 4, photo: null, drivergroups: [] }
const GROUP = { id: 975001, name: 'Downtown couriers', enabled: true, type: 0, drivers: [DRIVER.id], business: STORES.map(store => store.id) }
const answerDriverStoreStatus = (method, url) => {
  if (method !== 'GET') return undefined
  if (/\/drivergroups$/.test(url.pathname)) return envelope([GROUP])
  if (/\/users$/.test(url.pathname)) return envelope([DRIVER])
  if (/\/business$/.test(url.pathname)) return envelope(STORES)
}

// ---- 3. /connect/order-with-google ----
const gstore = id => ({ id, name: `Synthetic Store ${id}`, slug: `store-${id}`, enabled: true, logo: null, city: { id: 1, name: 'Example City' }, google_actions: null })
const PICKER_PAGES = {
  1: Array.from({ length: 20 }, (_, i) => gstore(930001 + i)),
  2: Array.from({ length: 5 }, (_, i) => gstore(930021 + i))
}
const pickerPage = (page) => envelope(PICKER_PAGES[page], { current_page: page, page_size: 20, total_pages: 2, total: 25, from: page === 1 ? 1 : 21, to: page === 1 ? 20 : 25 })
const answerOrderWithGoogle = (method, url) => {
  if (method !== 'GET') return undefined
  if (/\/google_actions\/status$/.test(url.pathname)) return envelope({ can_activate: true, counts: {} })
  if (/\/backoffice\/businesses$/.test(url.pathname) && url.searchParams.get('google_actions_status') === 'not_activated') {
    return pickerPage(Number(url.searchParams.get('page') || 1))
  }
}

// ---- 4. /builder/:productId, the theme editor ----
const SCHEMA = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'src/@/components-dashboard/src/ui/src/components/Builder/__tests__/themeNodesFixture.json'), 'utf8'))
// «Primary» may be translucent (the schema's `alpha`), so its value is saved as rgba(); «Secondary» is a plain hex
SCHEMA.tokens.color.primary.$extensions['co.ordering.editor'].alpha = true
const PRODUCT = { id: 45, name: 'Burger Town website', product_type: 'marketplace_website', kind: 'web', product_status: 'active', has_themes: true, created_at: '2026-09-12 10:00:00' }
const THEME = {
  id: 10,
  name: 'Summer 2026',
  active: false,
  version: 2,
  schema_version: '26.0',
  preset: { id: 1, name: 'Classic', version: 3 },
  has_draft: false,
  updated_at: '2026-10-09 10:42:00',
  values: { tokens: { color: { primary: 'rgba(44,123,229,0.5)', secondary: '#336699' } } },
  draft_values: null,
  resolved: {},
  sources: {},
  aliases: {}
}
const answerThemeEditor = (method, url, body) => {
  const p = url.pathname
  if (method === 'GET' && /\/builder\/products\/45$/.test(p)) return envelope(PRODUCT)
  if (method === 'GET' && /\/builder\/products\/45\/theme\/schema$/.test(p)) return envelope({ schema: SCHEMA, format: 2 })
  if (method === 'GET' && /\/builder\/products\/45\/themes\/10$/.test(p)) return envelope(THEME)
  if (method === 'POST' && /\/themes\/10\/resolve$/.test(p)) return envelope({ resolved: {}, sources: {}, aliases: {} })
  if (method === 'PUT' && /\/themes\/10\/draft$/.test(p)) return envelope({ ...THEME, has_draft: true, draft_values: { tokens: { color: { ...THEME.values.tokens.color, ...body.values.tokens?.color } } } })
}

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test.describe(`${name} ${viewport.width}px`, () => {
    test.describe.configure({ timeout: 120000 })

    test('/stores/add: the delivery zone map takes its shape colors from the tokens', async ({ context, page, baseURL }) => {
      const { log, problems } = await setUp({ context, page }, viewport, new URL(baseURL).origin, answerStoreAdd, { fakeMaps: true })
      await page.goto('/stores/add', { waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('heading', { level: 1, name: 'Add new store' })).toBeVisible({ timeout: 90000 })
      const add = page.getByRole('button', { name: 'Add a delivery zone', exact: true })
      await add.scrollIntoViewIfNeeded()
      await add.click()
      const map = page.getByTestId('fake-google-map')
      await expect(map).toBeVisible({ timeout: 30000 })
      await map.scrollIntoViewIfNeeded()
      await expect.poll(() => page.evaluate(() => document.querySelectorAll('#map').length), { message: 'the zone map is drawn' }).toBe(1)

      // what StoreAddZone hands the map (read from the map's props: its shapes paint on a canvas, not in the DOM)
      const props = await page.evaluate(() => {
        const element = document.querySelector('#map')
        const key = Object.keys(element).find(k => k.startsWith('__reactFiber$'))
        for (let fiber = element[key]; fiber; fiber = fiber.return) {
          const { fillStyle, greenFillStyle } = fiber.memoizedProps || {}
          if (fillStyle) return { fillStyle, greenFillStyle }
        }
        return null
      })
      expect(props, 'the map received a fillStyle').not.toBeNull()
      const [action, blue, green] = await Promise.all(['--od-action', '--od-blue-800', '--od-green-700'].map(token => rootToken(page, token)))
      for (const [token, value] of [['--od-action', action], ['--od-blue-800', blue], ['--od-green-700', green]]) expect(value, `${token} is defined on :root`).not.toBe('')
      expect(props.fillStyle.fillColor, 'fill is --od-action').toBe(action)
      expect(props.fillStyle.strokeColor, 'stroke is --od-blue-800').toBe(blue)
      expect(props.greenFillStyle.fillColor, 'existing zones fill is --od-green-700').toBe(green)
      expect(props.greenFillStyle.strokeColor, 'existing zones stroke is --od-green-700').toBe(green)
      expect(props.fillStyle).toMatchObject({ fillOpacity: 0.2, strokeWeight: 2, editable: true })

      // the type control is a row of buttons on a wide screen and a select on a phone
      if (viewport.width >= 768) await expect(page.getByRole('button', { name: 'Polygon', exact: true })).toHaveAttribute('aria-pressed', 'true')
      else await expect(page.getByRole('option', { name: 'Polygon', exact: true })).toBeAttached()
      await expect.soft(page.getByRole('button', { name: 'Remove zone', exact: true }), 'the zone buttons are Product buttons').toHaveClass(/odc-btn/)
      await expectNoSidewaysScroll(page, 'stores add')
      const box = await page.locator('.odc-sadd-zone-map').boundingBox()
      expect(box.x + box.width, 'the map box stays inside the viewport').toBeLessThanOrEqual(viewport.width + 1)
      await shot(page, name, 'stores-add-zone')

      expect(log.writes, 'reading the add page writes nothing').toEqual([])
      expect(problems).toEqual([])
      expect(log.localAssets, 'the application loaded its local assets').toBeGreaterThan(0)
    })

    test('/driver-store-status: the filter row keeps its least width and does not overflow', async ({ context, page, baseURL }) => {
      const { log, problems } = await setUp({ context, page }, viewport, new URL(baseURL).origin, answerDriverStoreStatus)
      await page.goto('/driver-store-status', { waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('heading', { level: 1, name: 'Driver store status' })).toBeVisible({ timeout: 90000 })
      const search = page.getByRole('searchbox', { name: 'Search store' }).or(page.getByRole('textbox', { name: 'Search store' })).first()
      await expect(search).toBeVisible()
      await expect(page.getByText('Synthetic Store Alpha').first()).toBeVisible({ timeout: 30000 })

      expect(await rootToken(page, '--od-x-filter-field-min')).toBe('220px')
      const filters = await page.evaluate(() => {
        const input = document.querySelector('input[placeholder="Search store"]')
        // the filter item is the child of the filter row (display flex + wrap) that holds the search field
        let node = input
        while (node && !(node.parentElement && getComputedStyle(node.parentElement).flexWrap === 'wrap' && getComputedStyle(node.parentElement).display === 'flex')) node = node.parentElement
        const row = node?.parentElement
        return node && { itemWidth: node.getBoundingClientRect().width, itemMin: getComputedStyle(node).minInlineSize, rowWidth: row.getBoundingClientRect().width, rowRight: row.getBoundingClientRect().right }
      })
      expect(filters, 'the filter row is found').toBeTruthy()
      expect(filters.itemMin, 'min-inline-size follows the token').toMatch(/220px|%/)
      if (viewport.width >= 768) expect(filters.itemWidth, 'the field keeps its least width').toBeGreaterThanOrEqual(220)
      expect(filters.itemWidth, 'the field fits in its row').toBeLessThanOrEqual(filters.rowWidth + 1)
      expect(filters.rowRight, 'the row stays in the viewport').toBeLessThanOrEqual(viewport.width + 1)
      await expectNoSidewaysScroll(page, 'driver store status')
      await shot(page, name, 'driver-store-status')

      expect(log.writes).toEqual([])
      expect(problems).toEqual([])
    })

    test('/connect/order-with-google: the store picker asks for page 2 when it reaches the end', async ({ context, page, baseURL }) => {
      const { log, problems } = await setUp({ context, page }, viewport, new URL(baseURL).origin, answerOrderWithGoogle)
      await page.goto('/connect/order-with-google', { waitUntil: 'domcontentloaded' })
      const activate = page.getByRole('button', { name: 'Activate a store', exact: true })
      await expect(activate).toBeVisible({ timeout: 90000 })
      await activate.click()
      const dialog = page.getByRole('dialog', { name: 'Activate a store on Google' })
      await expect(dialog).toBeVisible()
      await expect(dialog.locator('.odc-gap-picker-row')).toHaveCount(20, { timeout: 30000 })
      expect(log.reads.some(read => /not_activated/.test(read) && /page=1\b/.test(read)), 'page 1 was asked for').toBe(true)
      expect(log.reads.some(read => /page=2\b/.test(read)), 'page 2 is not asked for before the end').toBe(false)
      await expectNoSidewaysScroll(page, 'picker')
      await shot(page, name, 'order-with-google-picker')

      // the lookahead the observer was given is the token's value
      const lookahead = await rootToken(page, '--od-x-scroll-lookahead')
      expect(lookahead).toBe('120px')
      expect(await page.evaluate(() => window.__observerMargins), 'an observer was created with the token lookahead').toContain('0% 0% 120px 0%')

      await dialog.locator('.odc-gap-picker-list').evaluate(list => { list.scrollTop = list.scrollHeight })
      await expect.poll(() => log.reads.some(read => /not_activated/.test(read) && /page=2\b/.test(read)), { message: 'page 2 was asked for', timeout: 15000 }).toBe(true)
      await expect(dialog.locator('.odc-gap-picker-row')).toHaveCount(25, { timeout: 15000 })
      await expectNoSidewaysScroll(page, 'picker with page 2')

      expect(log.writes, 'paging the picker writes nothing').toEqual([])
      expect(problems).toEqual([])
    })

    test('/builder/:productId theme editor: a changed color saves in the same text as before (PUT draft)', async ({ context, page, baseURL }) => {
      const { log, problems } = await setUp({ context, page }, viewport, new URL(baseURL).origin, answerThemeEditor)
      await page.goto('/builder/45?tab=theme&theme=10&section=colors', { waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('heading', { level: 2, name: 'Colors' })).toBeVisible({ timeout: 90000 })
      const row = id => page.locator(`[data-path="tokens.color.${id}"]`)
      await expect(row('primary')).toBeVisible()
      await expectNoSidewaysScroll(page, 'theme editor')
      await shot(page, name, 'theme-editor')

      // a picked color: «Primary» keeps its opacity (rgba, no spaces), «Secondary» is #RRGGBB
      await row('primary').getByLabel('Primary', { exact: true }).fill('#ff0000')
      await row('secondary').getByLabel('Secondary', { exact: true }).fill('#00ff00')
      const save = page.getByRole('button', { name: 'Save draft', exact: true })
      await expect(save).toBeEnabled()
      await expect.soft(save, 'Save draft is a Product button').toHaveClass(/odc-btn/)
      await save.click()
      await expect.poll(() => lastWrite(log, 'PUT', /\/themes\/10\/draft$/)?.body, { timeout: 8000 }).toEqual({
        values: { tokens: { color: { primary: 'rgba(255,0,0,0.5)', secondary: '#00FF00' } } }
      })
      const sent = lastWrite(log, 'PUT', /\/themes\/10\/draft$/).body.values.tokens.color
      expect(sent.primary).toMatch(/^rgba\(\d+,\d+,\d+,[\d.]+\)$/)
      expect(sent.secondary).toMatch(/^#[0-9A-F]{6}$/)

      expect(problems).toEqual([])
    })
  })
}
