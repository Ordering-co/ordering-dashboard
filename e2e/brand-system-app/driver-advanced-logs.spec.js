// the advanced logs tab of the driver panel (Delivery/DriversAdvancedLogs) on /delivery/drivers-list and /delivery/drivers-managers,
// on a synthetic session and a closed network. The shared delivery-2 fixture pins its own origin (port 3042) and only lists the drivers-groups
// document, so this spec carries a small boundary of its own: same rules (stored session, GET-only API answered from here, no external origin,
// websockets closed) on whatever origin `baseURL` points at. Set E2E_SCREENS_DIR to keep one screenshot per route and width outside the product tree.
import { expect, test } from './delivery-2-fixtures'
import { tokens } from '../../src/brand/ordering.tokens.generated'

const API = '/fixture-api/v1/en/brand-fixture'
const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } }

const user = { id: 999999, name: 'Synthetic', lastname: 'Operator', email: 'operator@example.invalid', level: 0, enabled: true }
const language = { id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }
const person = (id, name, lastname, level) => ({
  id,
  name,
  lastname,
  level,
  email: `${name.toLowerCase()}@example.invalid`,
  enabled: true,
  available: true,
  busy: false,
  photo: null,
  phone_verified: true,
  email_verified: true,
  drivergroups: [],
  created_at: '2030-01-02 10:00:00'
})
const DRIVER = person(960001, 'Ada', 'Lovelace', 4)
const MANAGER = person(960005, 'Grace', 'Hopper', 5)
const GROUP = { id: 975001, name: 'Downtown couriers', enabled: true, type: 0, drivers: [], administrators: [{ id: MANAGER.id }], business: [] }

// 12 logs = 2 pages of 10; the events have no catalog entry, so they read through humanizeEvent
const EVENTS = ['driver_group_updated', 'dashboard_turn_off_gps', 'order_assigned', 'driver_logged_in']
const LOGS = Array.from({ length: 12 }, (_, index) => ({
  id: 8000 + index,
  event: index === 11 ? 'driver_logged_out' : EVENTS[index % EVENTS.length],
  data: JSON.stringify(['available', 'busy', 'enabled']),
  created_at: `2030-05-${String(20 - index).padStart(2, '0')} 10:15:00`
}))

const envelope = (result, extra = {}) => ({
  error: false,
  result,
  pagination: { current_page: 1, page_size: 10, total_pages: 1, total: Array.isArray(result) ? result.length : 0, from: 1, to: Array.isArray(result) ? result.length : 0, ...extra }
})

// the shell sends a project with no store to the store onboarding: it has two, as the shared fixture
const STORES = [
  { id: 920001, name: 'Synthetic Store Alpha', slug: 'synthetic-store-alpha', enabled: true, logo: null },
  { id: 920002, name: 'Synthetic Store Beta', slug: 'synthetic-store-beta', enabled: true, logo: null }
]

const BASE = {
  '/users/me': user,
  '/validationfields': [],
  '/languages': [language],
  '/translations': {},
  '/current': { code: 'brand-fixture', name: 'Synthetic test tenant', status: 'active' },
  '/configs': {},
  '/order_options': { carts: [] },
  '/billing/subscriptions': [],
  '/billing/subscriptions/upgrade-offer': null,
  '/current/support': {},
  '/google_actions/status': {},
  '/sites': [],
  '/builder/apps': [],
  '/plugins': [],
  '/plugins/key/braintree': null,
  '/orders': [],
  '/controls/orders': {},
  [`/users/${user.id}`]: user,
  '/business': STORES,
  '/backoffice/businesses': STORES,
  '/business_types': [],
  '/countries': [],
  '/offers': [],
  '/paymethods': [],
  '/config_categories': [],
  '/ai/agents': [],
  '/driver_companies': [],
  '/drivergroups': [GROUP],
  [`/drivergroups/${GROUP.id}`]: GROUP
}

// what a failed test prints: the reads the boundary refused and the console problems so far
let lastRun = null
test.afterEach(({}, testInfo) => { // eslint-disable-line no-empty-pattern
  if (testInfo.status !== testInfo.expectedStatus && lastRun) console.log(`[${testInfo.title}] unknown reads: ${JSON.stringify(lastRun.log.unknownReads)}; blocked: ${JSON.stringify([...lastRun.log.blockedExternal, ...lastRun.log.blockedWrites])}; console: ${JSON.stringify(lastRun.problems)}`)
})

/** Closed boundary on the origin of `baseURL`: `state` is read on every request, so a test changes what the API answers. */
async function installBoundary (context, origin, state) {
  const log = { tracking: [], localAssets: 0, apiReads: 0, unknownReads: [], blockedWrites: [], blockedExternal: [], blockedSockets: [] }
  await context.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin === origin && url.pathname.startsWith('/fixture-api/')) {
      if (request.method() !== 'GET') { log.blockedWrites.push(`${request.method()} ${url.pathname}`); return route.abort('blockedbyclient') }
      const path = url.pathname.slice(API.length)
      const answer = state.answer(path, url.searchParams)
      if (answer === undefined) {
        log.unknownReads.push(`GET ${path}`)
        return route.fulfill({ status: 404, json: { error: true, result: ['unknown synthetic fixture endpoint'] } })
      }
      log.apiReads += 1
      return route.fulfill({ json: answer })
    }
    if (url.origin === origin && request.method() === 'GET') { log.localAssets += 1; return route.continue() }
    log[request.method() === 'GET' ? 'blockedExternal' : 'blockedWrites'].push(`${request.method()} ${url.origin}${url.pathname}`)
    return route.abort('blockedbyclient')
  })
  await context.routeWebSocket(/.*/, socket => { log.blockedSockets.push(socket.url()); socket.close() })
  return log
}

// What the API answers: the boot reads, the users list of the page, a user's detail, the tracking events (paged) and a manager's groups
function makeAnswer ({ people, logs, log }) {
  return (path, params) => {
    if (path === '/tracking_events') {
      const page = Number(params.get('page')) || 1
      const pageSize = Number(params.get('page_size')) || 10 // the controller's first read sends page_size=null
      log.tracking.push({ page: params.get('page'), page_size: params.get('page_size'), where: params.get('where') })
      const pages = Math.max(1, Math.ceil(logs.length / pageSize))
      const from = logs.length ? (page - 1) * pageSize + 1 : 0
      const to = Math.min(page * pageSize, logs.length)
      return envelope(logs.slice(from ? from - 1 : 0, to), { current_page: page, page_size: pageSize, total_pages: pages, total: logs.length, from, to })
    }
    if (path === '/users') return envelope(people)
    const detail = path.match(/^\/users\/(\d+)$/)
    if (detail && people.some(p => p.id === Number(detail[1]))) return envelope(people.find(p => p.id === Number(detail[1])))
    if (/^\/users\/\d+\/drivergroups$/.test(path)) return envelope([GROUP.id])
    return path in BASE ? envelope(BASE[path]) : undefined
  }
}

// Not from the manager's Profile form (UserFormDetails) mounts a component without `accessToken` (PropTypes warning)
const KNOWN_PROFILE_WARNING = /Invalid prop `accessToken` is required when `useDefualtSessionManager` is false/
const harnessNoise = text => /ERR_BLOCKED_BY_CLIENT|\[vite\] failed to connect to websocket/.test(text)

async function setUp ({ context, page, baseURL }, viewport, { people = [DRIVER], logs = LOGS } = {}) {
  const origin = new URL(baseURL).origin
  const state = {}
  const log = await installBoundary(context, origin, state)
  state.answer = makeAnswer({ people, logs, log })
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
  lastRun = { log, problems: [] }
  const problems = lastRun.problems
  page.on('pageerror', error => problems.push(`pageerror: ${error.message}`))
  page.on('console', message => {
    if (message.type() !== 'error' || harnessNoise(message.text())) return
    if (KNOWN_PROFILE_WARNING.test(message.text())) return
    problems.push(`console.error: ${message.text().slice(0, 240)} (${message.location().url})`)
  })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.setViewportSize(viewport)
  return { log, problems }
}

// The boundary held: nothing unknown, no write, no external origin, the app really ran on the synthetic API
const expectClosed = log => {
  expect(log.unknownReads, 'every API read has a synthetic answer').toEqual([])
  expect(log.blockedWrites, 'no write left the page').toEqual([])
  // the shell's third-party scripts (OneSignal, GTM, Canny, ipapi, AI status) are refused by the fence, as in the shared fixture: none is the app's origin
  expect(log.blockedExternal.filter(label => label.includes('127.0.0.1')), 'no read of the app origin left the fence').toEqual([])
  expect(log.localAssets).toBeGreaterThan(0)
  expect(log.apiReads).toBeGreaterThan(0)
}

const SCREENS = process.env.E2E_SCREENS_DIR
const shot = (page, testInfo, name, slug) => page.screenshot({ path: SCREENS ? `${SCREENS}/${name}-${slug}.png` : testInfo.outputPath(`${name}-${slug}.png`), fullPage: true })

// The panel slides in (about a second): measured once it rests. The page must not scroll sideways; the table may, inside its own region.
const metrics = page => page.evaluate(() => {
  const root = document.scrollingElement
  const record = document.querySelector('.odc-record')
  const region = document.querySelector('.odc-dal-scroll')
  const box = region?.getBoundingClientRect()
  return {
    page: root.scrollWidth - root.clientWidth,
    panel: record ? record.scrollWidth - record.clientWidth : 0,
    region: region ? { scrollWidth: region.scrollWidth, clientWidth: region.clientWidth, overflowX: getComputedStyle(region).overflowX, right: Math.round(box.right), left: Math.round(box.left) } : null,
    viewport: window.innerWidth
  }
})
const expectNoSidewaysScroll = (page, what) => expect.poll(
  async () => { const m = await metrics(page); return Math.max(m.page, m.panel) },
  { message: `${what}: no sideways scroll in the page or the panel`, timeout: 6000 }
).toBeLessThanOrEqual(0)

const hex = value => { const n = parseInt(value.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})` }
const ink = tokens.primitive.color.ink
const remToPx = rem => `${parseFloat(rem) * 16}px`

async function dismissNotice (page) {
  const accept = page.getByRole('button', { name: 'Accept', exact: true })
  if (await accept.last().waitFor({ state: 'visible', timeout: 3000 }).then(() => true).catch(() => false)) await accept.last().click()
}

const open = async (page, path) => {
  await page.goto(path, { waitUntil: 'domcontentloaded' })
}

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test.describe(`${name} ${viewport.width}px`, () => {
    test.describe.configure({ timeout: 150000 })

    test('drivers-list › driver › advanced logs: 12 logs on 2 pages, tokens, no sideways scroll, clean console, page 2 read', async ({ context, page, baseURL }, testInfo) => {
      const { log, problems } = await setUp({ context, page, baseURL }, viewport)
      await open(page, `/delivery/drivers-list?id=${DRIVER.id}&tab=advanced_logs`)
      const table = page.getByRole('table', { name: 'Advanced logs' })
      await expect(table).toBeVisible({ timeout: 60000 })
      await dismissNotice(page)

      // semantics and content
      for (const header of ['Events type', 'Details', 'Date']) await expect(table.getByRole('columnheader', { name: header, exact: true })).toBeVisible()
      await expect(table.locator('tbody tr')).toHaveCount(10)
      const first = table.locator('tbody tr').first()
      await expect(first.getByRole('rowheader')).toHaveText('Driver group updated')
      await expect(first.getByRole('list').getByRole('listitem')).toHaveText(['Available', 'Busy', 'Enabled'])
      await expect(first.locator('.odc-dal-date')).not.toBeEmpty()
      const region = page.getByRole('region', { name: 'Logs table, scrolls sideways' })
      await expect(region).toHaveAttribute('tabindex', '0')
      // the list behind the panel has a Pagination of its own: this one is the foot of the logs
      const pagination = page.locator('.odc-dal').getByRole('navigation', { name: 'Pagination' })
      await expect(pagination).toBeVisible()
      await expect(pagination).toContainText('Showing 1–10 of 12')

      // layout: the page and panel do not scroll sideways; the table scrolls in its region and stays inside the viewport
      await expectNoSidewaysScroll(page, 'page 1')
      const m = await metrics(page)
      testInfo.annotations.push({ type: 'region', description: JSON.stringify(m) })
      expect(m.region.overflowX, 'the region scrolls the table, not the page').toBe('auto')
      expect(m.region.right, 'the region stays inside the viewport').toBeLessThanOrEqual(m.viewport)
      expect(m.region.left).toBeGreaterThanOrEqual(0)

      // computed styles are the tokens (drivers-advanced-logs.css)
      await expect.soft(table, 'table text: Product content size').toHaveCSS('font-size', tokens.font.size.productContent)
      await expect.soft(table, 'table width fills the region').toHaveCSS('border-collapse', 'collapse')
      const header = table.getByRole('columnheader', { name: 'Events type', exact: true })
      await expect.soft(header, 'header: Product UI size').toHaveCSS('font-size', tokens.font.size.productUi)
      await expect.soft(header, 'header: medium weight').toHaveCSS('font-weight', String(tokens.font.weight.medium))
      await expect.soft(header, 'header: muted text').toHaveCSS('color', hex(ink['600']))
      await expect.soft(header, 'header: space-3 padding').toHaveCSS('padding-top', remToPx(tokens.space['3']))
      await expect.soft(header, 'header: space-3 padding').toHaveCSS('padding-left', remToPx(tokens.space['3']))
      await expect.soft(header, 'header: no wrapping').toHaveCSS('white-space', 'nowrap')
      await expect.soft(table.locator('thead tr'), 'header rule: hairline in border-strong').toHaveCSS('border-bottom-color', hex(ink['400']))
      await expect.soft(table.locator('thead tr'), 'header rule: 1px').toHaveCSS('border-bottom-width', tokens.stroke.default)
      await expect.soft(first, 'row rule: border token').toHaveCSS('border-bottom-color', hex(ink['200']))
      await expect.soft(first.getByRole('rowheader'), 'row header: medium weight').toHaveCSS('font-weight', String(tokens.font.weight.medium))
      await expect.soft(first.locator('td').first(), 'cell: space-3 padding').toHaveCSS('padding-top', remToPx(tokens.space['3']))
      await expect.soft(first.locator('.odc-dal-date'), 'date: Product UI size').toHaveCSS('font-size', tokens.font.size.productUi)
      await expect.soft(first.locator('.odc-dal-date'), 'date: mono family').toHaveCSS('font-family', /JetBrains Mono/)
      await expect.soft(table, 'text: sans family').toHaveCSS('font-family', /Ordering Inter Local/)
      await shot(page, testInfo, name, 'drivers-list-advanced-logs')

      // Next page: GET of page 2, page_size 10
      const next = page.waitForRequest(request => request.url().includes('/tracking_events') && new URL(request.url()).searchParams.get('page') === '2')
      await pagination.getByRole('button', { name: 'Next page', exact: true }).click()
      const request = await next
      const query = new URL(request.url()).searchParams
      expect(request.method()).toBe('GET')
      expect(query.get('page')).toBe('2')
      expect(query.get('page_size')).toBe('10')
      expect(query.get('orderBy')).toBe('-created_at')
      expect(JSON.parse(query.get('where'))).toEqual([{ attribute: 'author_id', value: DRIVER.id }])
      await expect(table.locator('tbody tr')).toHaveCount(2)
      await expect(table.locator('tbody tr').last().getByRole('rowheader')).toHaveText('Driver logged out')
      await expect(pagination.getByRole('button', { name: 'Next page', exact: true })).toBeDisabled()
      await expect(pagination.getByRole('button', { name: 'Previous page', exact: true })).toBeEnabled()
      await expectNoSidewaysScroll(page, 'page 2')
      testInfo.annotations.push({ type: 'tracking_events reads', description: JSON.stringify(log.tracking) })

      expect(problems).toEqual([])
      expectClosed(log)
    })

    test('drivers-list › driver › no logs: «No data» and no pagination', async ({ context, page, baseURL }, testInfo) => {
      const { log, problems } = await setUp({ context, page, baseURL }, viewport, { logs: [] })
      await open(page, `/delivery/drivers-list?id=${DRIVER.id}&tab=advanced_logs`)
      await expect(page.getByText('No data', { exact: true })).toBeVisible({ timeout: 60000 })
      await dismissNotice(page)
      await expect(page.getByRole('table', { name: 'Advanced logs' })).toHaveCount(0)
      await expect(page.locator('.odc-dal')).toBeVisible()
      await expect(page.locator('.odc-dal').getByRole('navigation', { name: 'Pagination' })).toHaveCount(0)
      await expect(page.locator('.odc-dal').getByRole('button', { name: 'Next page', exact: true })).toHaveCount(0)
      expect(log.tracking.length, 'it asked for the logs once').toBe(1)
      await expectNoSidewaysScroll(page, 'no logs')
      await shot(page, testInfo, name, 'drivers-list-advanced-logs-empty')
      expect(problems).toEqual([])
      expectClosed(log)
    })

    test('drivers-managers › open a manager: Driver group tab and advanced logs load without console errors or sideways scroll', async ({ context, page, baseURL }, testInfo) => {
      const { log, problems } = await setUp({ context, page, baseURL }, viewport, { people: [MANAGER] })
      await open(page, '/delivery/drivers-managers')
      const row = page.getByText('Grace Hopper', { exact: true }).first()
      await expect(row).toBeVisible({ timeout: 60000 })
      await dismissNotice(page)
      await expectNoSidewaysScroll(page, 'managers list')
      await shot(page, testInfo, name, 'drivers-managers-list')

      await row.click()
      await expect(page).toHaveURL(new RegExp(`id=${MANAGER.id}`))
      await expect(page.getByRole('button', { name: 'Section Profile', exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Section Profile', exact: true }).click()
      await page.getByRole('menuitemradio', { name: 'Managed groups', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Assigned' })).toBeVisible()
      await expect(page.getByText('Downtown couriers', { exact: true }).first()).toBeVisible()
      await expectNoSidewaysScroll(page, 'managers group tab')
      await shot(page, testInfo, name, 'drivers-managers-groups')

      // advanced logs are URL-only for a manager (main's `?tab=`): the same table, read for the manager
      await open(page, `/delivery/drivers-managers?id=${MANAGER.id}&tab=advanced_logs`)
      const table = page.getByRole('table', { name: 'Advanced logs' })
      await expect(table).toBeVisible({ timeout: 60000 })
      await expect(table.locator('tbody tr')).toHaveCount(10)
      await expectNoSidewaysScroll(page, 'managers advanced logs')
      expect(log.tracking.at(-1).where).toContain(String(MANAGER.id))
      await shot(page, testInfo, name, 'drivers-managers-advanced-logs')

      expect(problems).toEqual([])
      expectClosed(log)
    })
  })
}
