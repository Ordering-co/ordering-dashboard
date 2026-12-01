// /delivery/drivers-groups after the move to design tokens and Shared/Product, on the Delivery-2 synthetic boundary
// (delivery-2-fixtures.js: stored session, closed network). The API reads this route needs beyond the shared fixture, and the
// writes (POST/PUT /drivergroups), are answered here, per test, by page routes that sit in front of the context's fence.
// Set E2E_SCREENS_DIR to keep one screenshot per route and width outside the product tree.
import {
  driverGroup,
  expect,
  expectClosedNetworkBoundary,
  installAppNetworkBoundary,
  installSyntheticSession,
  test
} from './delivery-2-fixtures'
import { tokens } from '../../src/brand/ordering.tokens.generated'

const API = '/fixture-api/v1/en/brand-fixture'
const DRAFT_KEY = 'od:draft:brand-fixture:999999:drivers-group-add' // project and session user (999999) of the fixtures
const NO_STORES = 'There are no stores yet. A group needs at least one store: add a store first.'
const SAVE_FIRST = 'Save or discard your changes to add one from here.'

const STORES = [
  { id: 920001, name: 'Synthetic Store Alpha', slug: 'synthetic-store-alpha', enabled: true, logo: null },
  { id: 920002, name: 'Synthetic Store Beta', slug: 'synthetic-store-beta', enabled: true, logo: null }
]
// The edit panel reads the detail: the stores, drivers and managers of a saved group are objects there, not ids
const DETAIL = {
  ...driverGroup,
  business: STORES.map(({ id, name }) => ({ id, name })),
  drivers: [{ id: 960001, name: 'Ada', lastname: 'Lovelace' }, { id: 960002, name: 'Grace', lastname: 'Hopper with a long dispatch surname' }],
  administrators: [{ id: 960001, name: 'Ada' }],
  allowed_paymethods: [971001],
  // the sub-panels of Advanced logistics read these; the API always sends them
  orders_group_max_time_between: 300,
  orders_group_max_time_between_pickup: 600,
  orders_group_max_time_between_delivery: 600,
  orders_group_max_distance_between_pickup: 200,
  orders_group_max_distance_between_delivery: 200,
  autoassign_autoreject_time: 30
}

const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } }

const page2 = result => ({
  error: false,
  result,
  pagination: { current_page: 1, page_size: 10, total_pages: 1, total: Array.isArray(result) ? result.length : 0, from: 1, to: Array.isArray(result) ? result.length : 0 }
})

/**
 * Page-level routes (they run before the context's closed-network fence; `fallback` hands everything else to it).
 * `stores` is what /backoffice/businesses answers when it is not searched; a search (`where=`) finds nothing.
 */
async function installRoutes (page, { stores = STORES } = {}) {
  const writes = []
  const created = {}
  await page.route(url => url.pathname.startsWith(API), async route => {
    const request = route.request()
    const method = request.method()
    const path = new URL(request.url()).pathname.slice(API.length)
    const body = () => JSON.parse(request.postData() || '{}')
    if (method === 'GET') {
      // reads the shell makes since main's last fixture (billing upgrade offer, support, Google actions)
      if (path === '/billing/subscriptions/upgrade-offer') return route.fulfill({ json: page2(null) })
      if (path === '/current/support') return route.fulfill({ json: page2({}) })
      if (path === '/google_actions/status') return route.fulfill({ json: page2({}) })
      if (path === `/drivergroups/${driverGroup.id}/deliveryzones`) return route.fulfill({ json: page2([]) })
      if (path === `/drivergroups/${driverGroup.id}/logs`) return route.fulfill({ json: page2([]) })
      if (path === `/drivergroups/${driverGroup.id}`) return route.fulfill({ json: page2({ ...DETAIL, ...created[driverGroup.id] }) })
      if (path === '/drivergroups/975003' && created[975003]) return route.fulfill({ json: page2(created[975003]) })
      if (path === '/backoffice/businesses') {
        const searched = new URL(request.url()).searchParams.has('where')
        return route.fulfill({ json: page2(searched ? [] : stores) })
      }
    }
    if (method === 'POST' && path === '/drivergroups') {
      writes.push({ method, path, body: body() })
      created[975003] = { ...DETAIL, id: 975003, name: body().name }
      return route.fulfill({ json: page2(created[975003]) })
    }
    if (method === 'PUT' && path === `/drivergroups/${driverGroup.id}`) {
      writes.push({ method, path, body: body() })
      created[driverGroup.id] = { ...created[driverGroup.id], ...body() }
      return route.fulfill({ json: page2({ ...DETAIL, ...created[driverGroup.id] }) })
    }
    return route.fallback()
  })
  return writes
}

// A console error is the app's, unless the closed boundary caused it: a blocked external request or the dev server's blocked HMR socket.
const harnessNoise = text => /ERR_BLOCKED_BY_CLIENT|\[vite\] failed to connect to websocket/.test(text)

// Base UI warns when a Product TextField's `defaultValue` changes after it mounted, which the Name fields do on the first keystroke.
// It has its own test below (one per form); the flows that type a name do not repeat it.
const TYPING_WARNING = /changing the default value state of an uncontrolled FieldControl/

async function setUp ({ context, page }, viewport, options) {
  const network = await installAppNetworkBoundary(context)
  await installSyntheticSession(context, { authenticated: true })
  const writes = await installRoutes(page, options)
  const problems = []
  page.on('pageerror', error => problems.push(`pageerror: ${error.message}`))
  page.on('console', message => {
    if (message.type() !== 'error' || harnessNoise(message.text())) return
    if (!options?.reportTypingWarning && TYPING_WARNING.test(message.text())) return
    problems.push(`console.error: ${message.text().slice(0, 240)} (${message.location().url})`)
  })
  await page.setViewportSize(viewport)
  return { network, writes, problems }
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

// Buttons of the panel and the rows list are Product (`odc-btn`, `odc-…` pieces), not a styled-components leftover
const expectOnlyProductButtons = async (page, what) => {
  const legacy = await page.evaluate(() => [...document.querySelectorAll('.odc-record button, main button')]
    // `dgl-entry` (Advanced logistics entries) and `AutoassignItem` (the autoassign type tiles) are local, tokenised controls, not Product buttons
    .filter(button => !/(^|\s)odc-|(^|\s)od-|(^|\s)dgl-entry(\s|$)|AutoassignItem/.test(button.className))
    .map(button => `${button.getAttribute('aria-label') || button.textContent.trim().slice(0, 40)} [${button.className.slice(0, 60)}]`))
  expect.soft(legacy, `${what}: every button is a Product piece (odc-/od- class)`).toEqual([])
}

const expectProductNameField = async (page, what) => {
  const field = page.getByRole('textbox', { name: /^Name/ }).first()
  await expect.soft(field, `${what}: Name is a Product TextField`).toHaveClass(/odc-field-input/)
  // field.css: 13px text, 16px under 768px so iOS does not zoom
  const size = (page.viewportSize()?.width ?? 1440) < 768 ? '16px' : tokens.font.size.productUi
  await expect.soft(field, `${what}: Name text at the Product size`).toHaveCSS('font-size', size)
  await expect.soft(page.locator(`label[for="${await field.getAttribute('id')}"]`), `${what}: Name label linked`).toBeVisible()
}

const expectSave = async (button, what) => {
  await expect.soft(button, `${what}: Save is a Product button`).toHaveClass(/odc-btn/)
  await expect.soft(button, `${what}: Save text at the Product size`).toHaveCSS('font-size', tokens.font.size.productUi)
}

async function openGroup (page, search) {
  await page.goto(`/delivery/drivers-groups?${search}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: /^Downtown couriers/ })).toBeVisible({ timeout: 90000 })
}

async function dismissNotice (page) {
  const accept = page.getByRole('button', { name: 'Accept', exact: true })
  const visible = await accept.last().waitFor({ state: 'visible', timeout: 4000 }).then(() => true).catch(() => false)
  if (visible) await accept.last().click()
}

async function openAdd (page, search = 'add=1') {
  await page.goto(`/delivery/drivers-groups?${search}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Add new driver group', exact: true })).toBeVisible({ timeout: 90000 })
  await expect(page.getByRole('textbox', { name: /^Name/ })).toBeVisible()
}

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test.describe(`${name} ${viewport.width}px`, () => {
    test.describe.configure({ timeout: 240000 })

    // ---- 1. layout, console and Product pieces ----
    test('list and add panel: no sideways scroll, clean console, Product pieces', async ({ context, page }, testInfo) => {
      const { network, problems } = await setUp({ context, page }, viewport)
      await page.goto('/delivery/drivers-groups', { waitUntil: 'domcontentloaded' })
      await expect(page.getByText('Downtown couriers', { exact: true }).first()).toBeVisible({ timeout: 90000 })
      await dismissNotice(page)
      await expect(page.getByText('Weekend delivery group', { exact: true }).first()).toBeVisible()
      await expectNoSidewaysScroll(page, 'list')
      await expectOnlyProductButtons(page, 'list')
      await expect.soft(page.getByRole('button', { name: 'Add driver group', exact: true }), 'list: Add is a Product button').toHaveClass(/odc-btn/)
      await shot(page, testInfo, name, 'list')

      await openAdd(page)
      await expectNoSidewaysScroll(page, 'add panel')
      await expectProductNameField(page, 'add panel')
      await expectSave(page.getByRole('button', { name: 'Save', exact: true }), 'add panel')
      await expect.soft(page.getByRole('button', { name: 'Cancel', exact: true }), 'add panel: Cancel is a Product button').toHaveClass(/odc-btn/)
      await expectOnlyProductButtons(page, 'add panel')
      await shot(page, testInfo, name, 'add')

      expect(problems).toEqual([])
      expectClosedNetworkBoundary(network)
    })

    test('group panel: every section keeps the layout, the console and the Product pieces', async ({ context, page }, testInfo) => {
      const { network, problems } = await setUp({ context, page }, viewport)
      await openGroup(page, 'id=975001')
      await dismissNotice(page)
      await expect(page.getByRole('textbox', { name: 'Name Required', exact: true })).toHaveValue('Downtown couriers')
      await expectNoSidewaysScroll(page, 'General')
      await expectProductNameField(page, 'General')
      await expectSave(page.getByRole('button', { name: 'Save', exact: true }), 'General')
      await expect.soft(page.getByRole('combobox', { name: /^Type/ }), 'General: Type is a Product select').toHaveClass(/odc-/)
      await expectOnlyProductButtons(page, 'General')
      await shot(page, testInfo, name, 'edit-general')

      const sections = [
        ['businesses', 'Businesses'],
        ['paymethods', 'Payment methods'],
        ['delivery_zones', 'Delivery zones'],
        ['schedule', 'Schedule'],
        ['advanced_logistics', 'Advanced logistics'],
        ['logs', 'Logs']
      ]
      for (const [tab, label] of sections) {
        await openGroup(page, `id=975001&tab=${tab}`)
        await expect(page.getByRole('button', { name: `Section ${label}`, exact: true })).toBeVisible()
        await expectNoSidewaysScroll(page, label)
        await expectOnlyProductButtons(page, label)
        if (tab === 'businesses') {
          const alpha = page.getByRole('checkbox', { name: 'Synthetic Store Alpha', exact: true })
          await expect(alpha).toBeVisible()
          await expect.soft(page.getByRole('button', { name: 'Select all', exact: true }).first(), 'Businesses: Select all is a Product button').toHaveClass(/odc-btn/)
          await expectSave(page.getByRole('button', { name: 'Save', exact: true }), 'Businesses')
        }
        await shot(page, testInfo, name, `edit-${tab}`)
      }

      expect(problems).toEqual([])
      expectClosedNetworkBoundary(network)
    })

    test('advanced logistics: Group Orders, Autoassign settings and Mark drivers as busy open inline, never as a dialog', async ({ context, page }, testInfo) => {
      const { network, problems } = await setUp({ context, page }, viewport)
      await openGroup(page, 'id=975001&tab=advanced_logistics')
      await dismissNotice(page)
      for (const entry of ['Group Orders', 'Autoassign settings', 'Mark drivers as busy']) {
        const open = page.getByRole('button', { name: entry, exact: true })
        await expect(open).toBeVisible()
        await open.click()
        const back = page.getByRole('button', { name: 'Advanced logistics', exact: true })
        await expect(back, `${entry}: opens in place, with a way back`).toBeVisible()
        await expect.soft(back, `${entry}: back is a Product button`).toHaveClass(/odc-btn/)
        await expect(page.getByRole('dialog'), `${entry}: not a dialog`).toHaveCount(0)
        await expectNoSidewaysScroll(page, entry)
        await expectOnlyProductButtons(page, entry)
        await shot(page, testInfo, name, `edit-logistics-${entry.toLowerCase().replace(/\W+/g, '-')}`)
        await back.click()
        await expect(open).toBeVisible()
      }
      expect(problems).toEqual([])
      expectClosedNetworkBoundary(network)
    })

    // Known and not from GeneralForm/index.js (unchanged since ) feeds `defaultValue` from changesState, so
    // Base UI warns on the first keystroke. test.fail keeps it visible; flip it to test() once the field reads its value once.
    test.fail('typing a name in the add form raises no console error', async ({ context, page }) => {
      const { problems } = await setUp({ context, page }, viewport, { reportTypingWarning: true })
      await openAdd(page)
      await page.getByRole('textbox', { name: /^Name/ }).fill('Night shift couriers')
      await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeEnabled()
      expect(problems).toEqual([])
    })

    test('typing a name in the group editor raises no console error', async ({ context, page }) => {
      const { problems } = await setUp({ context, page }, viewport, { reportTypingWarning: true })
      await openGroup(page, 'id=975001')
      await dismissNotice(page)
      await page.getByRole('textbox', { name: 'Name Required', exact: true }).fill('Downtown couriers edited')
      await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeEnabled()
      expect(problems).toEqual([])
    })

    // ---- 2. a flow with a way out: no stores yet ----
    test('no stores: the Businesses section says so and links to the store add; a search with no match does not', async ({ context, page }, testInfo) => {
      const { network, problems } = await setUp({ context, page }, viewport, { stores: [] })
      await openAdd(page)
      const businesses = page.getByRole('group', { name: 'Businesses', exact: true })
      await expect(businesses).toContainText(NO_STORES)
      const link = businesses.getByRole('link', { name: 'Add new store', exact: true })
      await expect(link).toHaveAttribute('href', `/stores/add?${new URLSearchParams({ return: '/delivery/drivers-groups?add=1' })}`)
      await expectNoSidewaysScroll(page, 'add panel with no stores')
      await shot(page, testInfo, name, 'add-no-stores')

      await openGroup(page, 'id=975001&tab=businesses')
      const editBusinesses = page.getByRole('group', { name: 'Businesses', exact: true })
      await expect(editBusinesses).toContainText(NO_STORES)
      await expect(editBusinesses).not.toContainText(SAVE_FIRST)
      const editReturn = new URLSearchParams({ return: '/delivery/drivers-groups?id=975001&tab=businesses' })
      await expect(editBusinesses.getByRole('link', { name: 'Add new store', exact: true })).toHaveAttribute('href', `/stores/add?${editReturn}`)
      await shot(page, testInfo, name, 'edit-businesses-no-stores')
      expect(problems).toEqual([])
      expectClosedNetworkBoundary(network)
    })

    test('edit Businesses with no stores and unsaved changes: the notice asks to save first and hides the link', async ({ context, page }) => {
      const { network, problems } = await setUp({ context, page }, viewport, { stores: [] })
      await openGroup(page, 'id=975001')
      await dismissNotice(page)
      await page.getByRole('textbox', { name: 'Name Required', exact: true }).fill('Downtown couriers edited')
      await page.getByRole('button', { name: 'Section General', exact: true }).click()
      await page.getByRole('menuitemradio', { name: 'Businesses', exact: true }).click()
      const businesses = page.getByRole('group', { name: 'Businesses', exact: true })
      await expect(businesses).toContainText(NO_STORES)
      await expect(businesses).toContainText(SAVE_FIRST)
      await expect(businesses.getByRole('link', { name: 'Add new store' })).toHaveCount(0)
      expect(problems).toEqual([])
      expectClosedNetworkBoundary(network)
    })

    test('with stores, a search that finds nothing only says nothing matches, with no link', async ({ context, page }) => {
      const { network, problems } = await setUp({ context, page }, viewport)
      await openAdd(page)
      const businesses = page.getByRole('group', { name: 'Businesses', exact: true })
      await expect(businesses.getByRole('checkbox', { name: 'Synthetic Store Alpha', exact: true })).toBeVisible()
      await businesses.getByRole('searchbox', { name: 'Search stores' }).fill('no such store')
      await expect(businesses.getByText('Nothing matches your search')).toBeVisible()
      await expect(businesses).not.toContainText(NO_STORES)
      await expect(businesses.getByRole('link', { name: 'Add new store' })).toHaveCount(0)
      expect(problems).toEqual([])
      expectClosedNetworkBoundary(network)
    })

    // ---- 3. the draft of the add form survives the detour to create a store ----
    test('add form: the name survives the link to the store add, and Cancel discards the draft', async ({ context, page }, testInfo) => {
      const { network, problems } = await setUp({ context, page }, viewport, { stores: [] })
      const stored = () => page.evaluate(key => window.sessionStorage.getItem(key), DRAFT_KEY)
      // the way a person gets there: the list, then the Add button (no ?add=1 in the address)
      await page.goto('/delivery/drivers-groups', { waitUntil: 'domcontentloaded' })
      await expect(page.getByText('Downtown couriers', { exact: true }).first()).toBeVisible({ timeout: 90000 })
      await dismissNotice(page)
      await page.getByRole('button', { name: 'Add driver group', exact: true }).click()
      await expect(page.getByRole('textbox', { name: /^Name/ })).toBeVisible()
      await page.getByRole('textbox', { name: /^Name/ }).fill('Night shift couriers')
      await expect.poll(async () => JSON.parse((await stored()) ?? '{}').name, { message: 'the typed name is kept in sessionStorage' }).toBe('Night shift couriers')

      await page.getByRole('group', { name: 'Businesses', exact: true }).getByRole('link', { name: 'Add new store', exact: true }).click()
      await expect(page).toHaveURL(/\/stores\/add\?return=/)
      expect(await stored(), 'the draft is still there on the store add page').not.toBeNull()

      // back to the groups page by its own link, then Add driver group again
      await page.evaluate(() => document.querySelector('a[href="/delivery/drivers-groups"]')?.click())
      await expect(page).toHaveURL(/\/delivery\/drivers-groups$/)
      await dismissNotice(page)
      // the panel may already be open on arrival (a draft is waiting); otherwise Add driver group opens it. Either way the draft is in it.
      const addHeading = page.getByRole('heading', { name: 'Add new driver group' })
      const autoOpened = await addHeading.waitFor({ state: 'visible', timeout: 3000 }).then(() => true).catch(() => false)
      testInfo.annotations.push({ type: 'add panel open on return', description: `${autoOpened} (${new URL(page.url()).pathname + new URL(page.url()).search})` })
      if (!autoOpened) await page.getByRole('button', { name: 'Add driver group', exact: true }).click()
      await expect(page.getByRole('textbox', { name: /^Name/ })).toHaveValue('Night shift couriers')

      // a restored draft is a change not saved yet: Cancel asks, Keep editing leaves the draft, Discard removes it
      await page.getByRole('button', { name: 'Cancel', exact: true }).click()
      await expect(page.getByText('Discard your changes?', { exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Keep editing', exact: true }).click()
      await expect(page.getByRole('textbox', { name: /^Name/ })).toHaveValue('Night shift couriers')
      expect(await stored(), 'Keep editing leaves the draft').not.toBeNull()
      await page.getByRole('button', { name: 'Cancel', exact: true }).click()
      await page.getByRole('button', { name: 'Discard', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Add new driver group' })).toHaveCount(0)
      expect(await stored(), 'Discard removes the draft').toBeNull()

      await page.getByRole('button', { name: 'Add driver group', exact: true }).click()
      await expect(page.getByRole('textbox', { name: /^Name/ })).toHaveValue('')
      expect(problems).toEqual([])
      // the store add page is outside this fixture: its own reads are not part of this boundary check
      expect(network.blockedWrites).toEqual([])
    })

    // ---- 4. writes ----
    test('saving a new group sends the add payload; saving an existing one sends only what changed', async ({ context, page }) => {
      const { network, writes, problems } = await setUp({ context, page }, viewport)
      await openAdd(page)
      await page.getByRole('textbox', { name: /^Name/ }).fill('Night shift couriers')
      await page.getByRole('button', { name: 'Select driver manager' }).click()
      await page.getByRole('option', { name: 'Ada Lovelace', exact: true }).click()
      await page.getByRole('group', { name: 'Drivers', exact: true }).getByRole('checkbox', { name: 'Ada Lovelace', exact: true }).click()
      await page.getByRole('group', { name: 'Businesses', exact: true }).getByRole('checkbox', { name: 'Synthetic Store Alpha', exact: true }).click()
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await expect.poll(() => writes.length, { message: 'POST /drivergroups was sent' }).toBe(1)
      expect(writes[0]).toMatchObject({ method: 'POST', path: '/drivergroups' })
      // defaults of the controller (K/DriversGroupDetails) plus what was chosen; ids go as JSON strings, the distance as null
      expect(writes[0].body).toMatchObject({
        name: 'Night shift couriers',
        type: 0,
        enabled: true,
        administrator_id: 960001,
        drivers: '[960001]',
        business: '[920001]',
        driver_available_max_distance: null,
        autoassign_amount_drivers: 0,
        autoassign_initial_radius: 500,
        autoassign_increment_radius: 100,
        autoassign_max_radius: 1000,
        orders_group_max_orders: 0,
        orders_group_start_in_status: 7,
        orders_group_use_maps_api: false
      })
      await expect.poll(() => page.evaluate(key => window.sessionStorage.getItem(key), DRAFT_KEY), { message: 'a saved group leaves no draft' }).toBeNull()

      await openGroup(page, 'id=975001')
      await dismissNotice(page)
      await page.getByRole('textbox', { name: 'Name Required', exact: true }).fill('Downtown couriers renamed')
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await expect.poll(() => writes.length, { message: 'PUT /drivergroups/975001 was sent' }).toBe(2)
      expect(writes[1]).toEqual({ method: 'PUT', path: '/drivergroups/975001', body: { name: 'Downtown couriers renamed' } })

      await openGroup(page, 'id=975001&tab=businesses')
      await page.getByRole('checkbox', { name: 'Synthetic Store Beta', exact: true }).click()
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await expect.poll(() => writes.length).toBe(3)
      expect(writes[2]).toEqual({ method: 'PUT', path: '/drivergroups/975001', body: { business: '[920001]' } })

      expect(problems).toEqual([])
      expect(network.blockedWrites, 'every write went through the test routes, none reached the fence').toEqual([])
    })
  })
}
