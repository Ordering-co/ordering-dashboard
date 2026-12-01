// the Driver group section of the driver panel (/delivery/drivers-list?id=<driver>&tab=driver_group) on the synthetic boundary.
// delivery-2-fixtures.js pins the app to port 3042 and lists no /delivery/drivers-list document, so this spec carries its own closed
// boundary (same rules: stored session, GET-only fixture reads, no external origin) on the origin the config serves, and answers the
// driver-group reads and writes itself. Set E2E_SCREENS_DIR to keep one screenshot per route and width outside the product tree.
import { expect, test } from '@playwright/test'
import { tokens } from '../../src/brand/ordering.tokens.generated'

const API = '/fixture-api/v1/en/brand-fixture'
const USER = { id: 999999, name: 'Synthetic', lastname: 'Operator', email: 'operator@example.invalid', level: 0, enabled: true }
const LANGUAGE = { id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }
const DRIVER = { id: 960001, name: 'Ada', lastname: 'Lovelace', email: 'ada@example.invalid', enabled: true, available: true, busy: false, level: 4, photo: null, drivergroups: [] }
const STORES = [
  { id: 920001, name: 'Synthetic Store Alpha', slug: 'synthetic-store-alpha', enabled: true, logo: null },
  { id: 920002, name: 'Synthetic Store Beta', slug: 'synthetic-store-beta', enabled: true, logo: null }
]
const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } }
const DRIVER_URL = `/delivery/drivers-list?id=${DRIVER.id}&tab=driver_group`
const EMPTY_TEXT = 'This project has no driver groups yet. Create one, then assign this driver to it.'

const page2 = result => ({
  error: false,
  result,
  pagination: { current_page: 1, page_size: 10, total_pages: 1, total: Array.isArray(result) ? result.length : 0, from: 1, to: Array.isArray(result) ? result.length : 0 }
})
const group = (id, name, memberIds) => ({ id, name, enabled: true, type: 0, drivers: memberIds.map(member => ({ id: member })), administrators: [] })

// Reads the shell and the two pages make; anything else is an unknown read and fails the test
const STATIC_READS = new Map([
  ['/users/me', USER], ['/users/' + USER.id, USER], ['/validationfields', []], ['/languages', [LANGUAGE]], ['/translations', {}],
  ['/current', { code: 'brand-fixture', name: 'Synthetic test tenant', status: 'active' }], ['/configs', {}], ['/order_options', { carts: [] }],
  ['/billing/subscriptions', []], ['/billing/subscriptions/upgrade-offer', null], ['/current/support', {}], ['/google_actions/status', {}],
  ['/sites', []], ['/builder/apps', []], ['/plugins', []], ['/plugins/key/braintree', null], ['/orders', []], ['/controls/orders', {}],
  ['/users', [DRIVER]], ['/users/' + DRIVER.id, DRIVER], ['/business', STORES], ['/business_types', []], ['/countries', []], ['/offers', []],
  ['/paymethods', []], ['/config_categories', []], ['/ai/agents', []], ['/driver_companies', []]
])

/**
 * The closed boundary plus a small driver-group API. `groups` is what GET /drivergroups answers (the driver is in a group when
 * its `drivers` hold his id). Writes are recorded in `writes` ({ method, path, body }) and applied to `groups`.
 */
async function install ({ context, page }, origin, groups) {
  const log = { reads: 0, assets: 0, unknownReads: [], unknownLocal: [], external: [], writes: [], stray: [] }
  const state = { groups: groups.map(item => ({ ...item })) }
  const apiPath = url => url.pathname.slice(API.length)
  const assetPath = pathname => /^\/(src\/|node_modules\/|i18n\/|@vite\/|@id\/|@fs\/|brand\/ordering\/)/.test(pathname) || pathname === '/@react-refresh' ||
    ['/config.json', '/default-favicon.png', '/default-logo.png', '/env.js', '/favicon.ico', '/favicon.png', '/manifest.json'].includes(pathname)

  await context.route('**/*', async route => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    const label = `${method} ${url.origin}${url.pathname}`
    if (url.origin === origin && url.pathname.startsWith('/fixture-api/')) {
      const path = apiPath(url)
      const body = () => JSON.parse(request.postData() || '{}')
      if (method === 'GET') {
        log.reads++
        if (path === '/drivergroups') return route.fulfill({ json: page2(state.groups) })
        if (path === '/backoffice/businesses') return route.fulfill({ json: page2(url.searchParams.has('where') ? [] : STORES) })
        if (STATIC_READS.has(path)) return route.fulfill({ json: page2(STATIC_READS.get(path)) })
        log.unknownReads.push(label)
        return route.fulfill({ status: 404, json: { error: true, result: ['unknown synthetic fixture endpoint'] } })
      }
      const member = path.match(/^\/drivergroups\/(\d+)\/drivers\/(\d+)$/)
      if (member && (method === 'POST' || method === 'DELETE')) {
        log.writes.push({ method, path, body: request.postData() })
        const target = state.groups.find(item => item.id === Number(member[1]))
        target.drivers = method === 'POST' ? [...target.drivers, { id: Number(member[2]) }] : target.drivers.filter(item => item.id !== Number(member[2]))
        return route.fulfill({ json: page2({ id: target.id, drivers: target.drivers }) })
      }
      if (method === 'POST' && path === `/users/${DRIVER.id}/drivergroups`) {
        const payload = body()
        log.writes.push({ method, path, body: payload })
        state.groups.forEach(item => { item.drivers = payload.driver_group_ids.includes(item.id) ? [{ id: DRIVER.id }] : [] })
        return route.fulfill({ json: page2({}) })
      }
      if (method === 'POST' && path === '/drivergroups') {
        const payload = body()
        log.writes.push({ method, path, body: payload })
        state.groups.push(group(975003, payload.name, []))
        return route.fulfill({ json: page2({ id: 975003, name: payload.name }) })
      }
      log.stray.push(label)
      return route.abort('blockedbyclient')
    }
    if (url.origin === origin && method === 'GET' && (assetPath(url.pathname) || /^\/(login|delivery\/)/.test(url.pathname))) {
      log.assets++
      return route.continue()
    }
    if (url.origin === origin && method === 'GET') log.unknownLocal.push(label)
    else if (method !== 'GET') log.stray.push(label)
    else log.external.push(label)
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
  }, { language: LANGUAGE, user: USER, origin })

  const problems = []
  const harnessNoise = text => /ERR_BLOCKED_BY_CLIENT|\[vite\] failed to connect to websocket/.test(text)
  page.on('pageerror', error => problems.push(`pageerror: ${error.message}`))
  page.on('console', message => {
    if (message.type() !== 'error' || harnessNoise(message.text())) return
    problems.push(`console.error: ${message.text().slice(0, 240)} (${message.location().url})`)
  })
  return { log, problems, state }
}

const expectBoundary = log => {
  expect(log.unknownReads, 'every API read has a synthetic answer').toEqual([])
  expect(log.unknownLocal, 'only app documents and local assets reach Vite').toEqual([])
  // third-party scripts the shell asks for (analytics, SDKs) are aborted by the route above: they never leave the machine
  expect(log.stray, 'every write went through the test routes').toEqual([])
  expect(log.assets, 'the application loaded local assets').toBeGreaterThan(0)
  expect(log.reads, 'the application used synthetic API responses').toBeGreaterThan(0)
}

const shot = (page, testInfo, name, slug) => page.screenshot({
  path: process.env.E2E_SCREENS_DIR ? `${process.env.E2E_SCREENS_DIR}/${name}-${slug}.png` : testInfo.outputPath(`${name}-${slug}.png`),
  fullPage: true
})

// The panel slides in (about a second): measured once it rests. The document and the panel must not scroll sideways.
const expectNoSidewaysScroll = (page, what) => expect.poll(
  () => page.evaluate(() => {
    const root = document.scrollingElement
    const panel = document.querySelector('.odc-record')
    return Math.max(root.scrollWidth - root.clientWidth, panel ? panel.scrollWidth - panel.clientWidth : 0)
  }),
  { message: `${what}: no sideways scroll in the document or the panel`, timeout: 6000 }
).toBeLessThanOrEqual(0)

async function dismissNotice (page) {
  const accept = page.getByRole('button', { name: 'Accept', exact: true })
  const visible = await accept.last().waitFor({ state: 'visible', timeout: 4000 }).then(() => true).catch(() => false)
  if (visible) await accept.last().click()
}

const sectionButton = page => page.getByRole('button', { name: 'Section Driver group', exact: true })

async function openDriverGroup (page) {
  await page.goto(DRIVER_URL, { waitUntil: 'domcontentloaded' })
  await expect(sectionButton(page)).toBeVisible({ timeout: 90000 })
}

const groupsList = page => page.getByRole('list', { name: 'Driver group', exact: true })
const originOf = testInfo => new URL(testInfo.project.use.baseURL).origin

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test.describe(`${name} ${viewport.width}px`, () => {
    test.describe.configure({ timeout: 240000 })

    test('with groups: Product list, no sideways scroll, clean console, each click saves, Select all asks first', async ({ context, page }, testInfo) => {
      const { log, problems, state } = await install({ context, page }, originOf(testInfo), [group(975001, 'Downtown couriers', [DRIVER.id]), group(975002, 'Weekend delivery group', [])])
      await page.setViewportSize(viewport)
      await openDriverGroup(page)
      await dismissNotice(page)
      const list = groupsList(page)
      await expect(list).toBeVisible()
      await expect(list).toHaveClass(/odc-selectable-list/)
      const downtown = list.getByRole('checkbox', { name: 'Downtown couriers', exact: true })
      const weekend = list.getByRole('checkbox', { name: 'Weekend delivery group', exact: true })
      await expect(downtown).toBeChecked()
      await expect(weekend).not.toBeChecked()
      await expectNoSidewaysScroll(page, 'Driver group')

      // Product tokens: the row text is the Product UI size and --od-text; «Select all» is a Product button
      const nameText = list.locator('.odc-selectable-name').first()
      await expect.soft(nameText, 'row name at the Product UI size').toHaveCSS('font-size', tokens.font.size.productUi)
      const textColor = await page.evaluate(() => {
        const probe = document.createElement('span')
        probe.style.color = 'var(--od-text)'
        document.body.append(probe)
        const resolved = getComputedStyle(probe).color
        probe.remove()
        return resolved
      })
      await expect.soft(nameText, 'row name uses --od-text').toHaveCSS('color', textColor)
      await expect.soft(page.getByRole('button', { name: 'Select all', exact: true }), 'Select all is a Product button').toHaveClass(/odc-btn/)
      await expect.soft(page.getByRole('button', { name: 'Select all', exact: true })).toHaveCSS('font-size', tokens.font.size.productUi)
      await shot(page, testInfo, name, 'driver-group-with-groups')

      // a click on an unticked group adds only this driver; on a ticked one removes only this driver
      await weekend.click()
      await expect.poll(() => log.writes.length, { message: 'adding wrote once' }).toBe(1)
      expect(log.writes[0]).toEqual({ method: 'POST', path: `/drivergroups/975002/drivers/${DRIVER.id}`, body: null })
      await expect(weekend).toBeChecked()
      await downtown.click()
      await expect.poll(() => log.writes.length, { message: 'removing wrote once' }).toBe(2)
      expect(log.writes[1]).toEqual({ method: 'DELETE', path: `/drivergroups/975001/drivers/${DRIVER.id}`, body: null })
      await expect(downtown).not.toBeChecked()

      // Select all asks first: Cancel writes nothing, Accept writes the ids of every listed group
      await page.getByRole('button', { name: 'Select all', exact: true }).click()
      const dialog = page.getByRole('alertdialog').or(page.getByRole('dialog'))
      await expect(dialog.getByText('Are you sure that you want to select all?')).toBeVisible()
      await shot(page, testInfo, name, 'driver-group-confirm')
      expect(log.writes.length, 'the confirmation has not written yet').toBe(2)
      await dialog.getByRole('button', { name: 'Accept', exact: true }).click()
      await expect.poll(() => log.writes.length, { message: 'Select all wrote once accepted' }).toBe(3)
      expect(log.writes[2]).toEqual({ method: 'POST', path: `/users/${DRIVER.id}/drivergroups`, body: { driver_group_ids: [975001, 975002] } })
      await expect(downtown).toBeChecked()
      await expect(weekend).toBeChecked()
      expect(state.groups.every(item => item.drivers.length === 1)).toBe(true)
      await expectNoSidewaysScroll(page, 'Driver group after saving')

      expect(problems).toEqual([])
      expectBoundary(log)
    })

    test('without groups: the empty state is visible and links to the group create form with the return', async ({ context, page }, testInfo) => {
      const { log, problems } = await install({ context, page }, originOf(testInfo), [])
      await page.setViewportSize(viewport)
      await openDriverGroup(page)
      await dismissNotice(page)
      const notice = page.getByText(EMPTY_TEXT, { exact: true })
      await expect(notice).toBeVisible()
      const link = page.getByRole('link', { name: 'Create driver group', exact: true })
      await expect(link).toBeVisible()
      await expect(link).toHaveAttribute('href', `/delivery/drivers-groups?add=1&return=${encodeURIComponent(DRIVER_URL)}`)
      await expectNoSidewaysScroll(page, 'empty Driver group')
      await shot(page, testInfo, name, 'driver-group-empty')
      expect(problems).toEqual([])
      expectBoundary(log)
    })

    test('round trip: the link opens the add form, saving a group returns to the driver section', async ({ context, page }, testInfo) => {
      const { log, problems } = await install({ context, page }, originOf(testInfo), [])
      await page.setViewportSize(viewport)
      await openDriverGroup(page)
      await dismissNotice(page)
      await page.getByRole('link', { name: 'Create driver group', exact: true }).click()
      await expect(page).toHaveURL(/\/delivery\/drivers-groups/)
      await expect(page.getByRole('heading', { name: 'Add new driver group', exact: true })).toBeVisible({ timeout: 90000 })
      await dismissNotice(page)
      await shot(page, testInfo, name, 'drivers-groups-add-from-driver')
      // the minimum the form asks for (as ): a name, a driver manager, a driver and a store
      await page.getByRole('textbox', { name: /^Name/ }).fill('Night shift couriers')
      await page.getByRole('button', { name: 'Select driver manager' }).click()
      await page.getByRole('option', { name: 'Ada Lovelace', exact: true }).click()
      await page.getByRole('group', { name: 'Drivers', exact: true }).getByRole('checkbox', { name: 'Ada Lovelace', exact: true }).click()
      await page.getByRole('group', { name: 'Businesses', exact: true }).getByRole('checkbox', { name: 'Synthetic Store Alpha', exact: true }).click()
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await expect.poll(() => log.writes.length, { message: 'POST /drivergroups was sent' }).toBe(1)
      expect(log.writes[0]).toMatchObject({ method: 'POST', path: '/drivergroups', body: { name: 'Night shift couriers', administrator_id: 960001, drivers: '[960001]', business: '[920001]' } })
      // the list adds its own &page=1&pageSize=10 after loading: id and tab are what must come back
      await expect(page).toHaveURL(/\/delivery\/drivers-list\?id=960001&tab=driver_group(&|$)/)
      await expect(sectionButton(page)).toBeVisible({ timeout: 60000 })
      await expect(groupsList(page).getByRole('checkbox', { name: 'Night shift couriers', exact: true })).toBeVisible()
      await expect(page.getByText(EMPTY_TEXT, { exact: true })).toHaveCount(0)
      await expectNoSidewaysScroll(page, 'back on Driver group')
      await shot(page, testInfo, name, 'driver-group-after-create')

      expect(problems.filter(problem => !/changing the default value state of an uncontrolled FieldControl/.test(problem))).toEqual([])
      expectBoundary(log)
    })
  })
}
