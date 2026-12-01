import { APP_ORIGIN, expect, expectClosedNetworkBoundary, installAppNetworkBoundary, installSyntheticSession, test } from './fixtures'

const API = '/fixture-api/v1/en/brand-fixture'
const DRIVERS = '/delivery/drivers-list'
const GROUPS = '/delivery/drivers-groups'
const DRIVER = { id: 960001, name: 'Ada', lastname: 'Lovelace', email: 'ada@example.invalid', level: 4, enabled: true, available: true, busy: false, external_id: 'driver-ada', drivergroups: [] }
const OTHER_DRIVER = { ...DRIVER, id: 960002, name: 'Katherine', lastname: 'Johnson', email: 'katherine@example.invalid' }
const MANAGER = { id: 960005, name: 'Grace', lastname: 'Hopper', email: 'grace@example.invalid', level: 5, enabled: true }
const STORE = { id: 920001, name: 'Synthetic Store Alpha', slug: 'synthetic-store-alpha', enabled: true }
const COMPANY = { id: 970001, name: 'Courier company' }
const CREATED_ID = 975003
const DRIVER_GROUP = `${DRIVERS}?id=${DRIVER.id}&tab=driver_group`
const DRAFT_KEY = 'od:draft:brand-fixture:999999:drivers-group-add'
const driverReturn = id => `${DRIVERS}?id=${id}&tab=driver_group`
const draftFor = id => `${DRAFT_KEY}:${encodeURIComponent(driverReturn(id))}`
const LOGS = Array.from({ length: 8 }, (_, index) => ({
  id: index + 1,
  event: index >= 5 ? 'driver_logged_out' : 'driver_logged_in',
  data: '["available"]',
  created_at: '2030-05-20 10:15:00'
}))

const envelope = (result, pagination = {}) => {
  const total = Array.isArray(result) ? result.length : 0
  return { error: false, result, pagination: { current_page: 1, page_size: 10, total_pages: 1, total, from: total ? 1 : 0, to: total, ...pagination } }
}

async function setUp (context, { storeMissing = false, companyGroup = false } = {}) {
  const network = await installAppNetworkBoundary(context, { scenario: 'populated', paths: ['/stores/add'] })
  await installSyntheticSession(context, { authenticated: true })
  const groups = companyGroup ? [{ id: 975004, name: COMPANY.name, enabled: true, type: 1, drivers: [], administrators: [] }] : []
  const state = { storeMissing, writes: [], tracking: [], network }
  const reads = new Map([
    [`/users/${DRIVER.id}`, DRIVER], [`/users/${OTHER_DRIVER.id}`, OTHER_DRIVER], [`/users/${MANAGER.id}`, MANAGER], ['/driver_companies', [COMPANY]],
    ['/business', [STORE]], ['/billing/subscriptions/upgrade-offer', null], ['/current/support', {}],
    ['/google_actions/status', {}], ['/ai/agents', []]
  ])

  await context.route(`${APP_ORIGIN}${API}/**`, async route => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.slice(API.length)
    const method = request.method()

    if (method === 'POST' && path === '/drivergroups') {
      const body = request.postDataJSON()
      state.writes.push(body)
      const created = {
        id: CREATED_ID,
        name: body.name,
        enabled: true,
        type: body.type,
        drivers: JSON.parse(body.drivers || '[]').map(id => ({ id })),
        administrators: [{ id: body.administrator_id }]
      }
      groups.push(created)
      return route.fulfill({ json: envelope(created) })
    }

    if (method !== 'GET') return route.fallback()
    const params = url.searchParams
    if (path === '/users') return route.fulfill({ json: envelope(params.get('where')?.includes('"value":5') ? [MANAGER] : [DRIVER, OTHER_DRIVER]) })
    if (path === '/drivergroups') {
      const assignable = params.get('params') === 'name,drivers,administrators,type'
      return route.fulfill({ json: envelope(assignable ? groups.filter(group => group.type !== 1) : groups) })
    }
    if (path === `/drivergroups/${CREATED_ID}`) return route.fulfill({ json: envelope(groups.find(group => group.id === CREATED_ID)) })
    if (path === '/backoffice/businesses') {
      const groupPicker = params.get('params') === 'id,name,logo'
      return route.fulfill({ json: envelope(groupPicker && state.storeMissing ? [] : [STORE]) })
    }
    if (path === '/tracking_events') {
      const page = Number(params.get('page'))
      state.tracking.push({ page, size: params.get('page_size'), where: JSON.parse(params.get('where')) })
      // This API caps the requested size at five and reports the effective size and range.
      const from = (page - 1) * 5 + 1
      const to = Math.min(page * 5, LOGS.length)
      return route.fulfill({ json: envelope(LOGS.slice(from - 1, to), { current_page: page, page_size: 5, total_pages: 2, total: LOGS.length, from, to }) })
    }
    if (reads.has(path)) return route.fulfill({ json: envelope(reads.get(path)) })
    return route.fallback()
  })
  return state
}

const sectionNav = page => page.getByRole('navigation', { name: 'Driver sections' })

async function selectSection (page, name) {
  const compact = sectionNav(page).getByRole('button', { name: /^Section / })
  if (await compact.isVisible()) {
    await compact.click()
    await page.getByRole('menuitemradio', { name, exact: true }).click()
  } else {
    await sectionNav(page).getByRole('button', { name, exact: true }).click()
  }
}
const createLink = page => page.getByRole('link', { name: 'Create driver group', exact: true })
const addHeading = page => page.getByRole('heading', { name: 'Add new driver group', exact: true })
const groupName = page => page.getByRole('textbox', { name: /^Name/ })
const driverCheckbox = page => page.getByRole('group', { name: 'Drivers', exact: true }).getByRole('checkbox', { name: 'Ada Lovelace', exact: true })
const storeCheckbox = page => page.getByRole('group', { name: 'Businesses', exact: true }).getByRole('checkbox', { name: STORE.name, exact: true })
const discardDialog = page => page.getByRole('alertdialog', { name: 'Discard your changes?' })
const expectedReturn = url => url.pathname === DRIVERS && url.searchParams.get('id') === String(DRIVER.id) && url.searchParams.get('tab') === 'driver_group'

async function dismissNotice (page) {
  const accept = page.getByRole('button', { name: 'Accept', exact: true })
  if (await accept.last().waitFor({ state: 'visible', timeout: 2000 }).then(() => true).catch(() => false)) await accept.last().click()
}

async function startFromDriver (page) {
  await page.goto(DRIVER_GROUP, { waitUntil: 'domcontentloaded' })
  await expect(createLink(page)).toBeVisible()
  await dismissNotice(page)
  await createLink(page).click()
  await expect(addHeading(page)).toBeVisible()
}

async function reopenAdd (page) {
  await page.getByRole('button', { name: 'Add driver group', exact: true }).click()
  await expect(addHeading(page)).toBeVisible()
}

async function selectManager (page) {
  await page.getByRole('button', { name: 'Select driver manager' }).click()
  await page.getByRole('option', { name: 'Grace Hopper', exact: true }).click()
}

async function expectAssignedGroup (page, name) {
  await expect(page).toHaveURL(expectedReturn)
  await expect(page.getByRole('list', { name: 'Driver group', exact: true }).getByRole('checkbox', { name, exact: true })).toBeChecked()
}

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test.describe(`drivers list · ${viewport.width}px`, () => {
    test.use({ viewport })

    test('create link guards the unsaved driver profile and preserves it on Keep editing', async ({ context, page }) => {
      const state = await setUp(context)
      await page.goto(`${DRIVERS}?id=${DRIVER.id}&tab=profile`, { waitUntil: 'domcontentloaded' })
      await expect(sectionNav(page)).toBeVisible()
      await dismissNotice(page)
      const externalId = page.getByRole('textbox', { name: 'External ID', exact: true })
      await expect(externalId).toHaveValue(DRIVER.external_id)
      await externalId.fill('949494')
      await selectSection(page, 'Driver group')
      await createLink(page).click()
      await expect(discardDialog(page)).toBeVisible()
      await discardDialog(page).getByRole('button', { name: 'Keep editing', exact: true }).click()
      await expect(page).toHaveURL(expectedReturn)
      await selectSection(page, 'Profile')
      await expect(externalId).toHaveValue('949494')
      await selectSection(page, 'Driver group')
      await createLink(page).click()
      await discardDialog(page).getByRole('button', { name: 'Discard', exact: true }).click()
      await expect(addHeading(page)).toBeVisible()
      expect(state.writes).toEqual([])
      expect(state.network.blockedWrites).toEqual([])
      expectClosedNetworkBoundary(state.network)
    })

    test('driver group draft keeps its return through reload and a store detour', async ({ context, page }) => {
      const state = await setUp(context, { storeMissing: true })
      await startFromDriver(page)
      await expect.poll(() => new URL(page.url()).searchParams.has('return')).toBe(false)
      await groupName(page).fill('Night shift couriers')
      await selectManager(page)
      await expect.poll(() => page.evaluate(key => JSON.parse(window.sessionStorage.getItem(key))?.name, draftFor(DRIVER.id))).toBe('Night shift couriers')

      await page.reload({ waitUntil: 'domcontentloaded' })
      await reopenAdd(page)
      await expect(groupName(page)).toHaveValue('Night shift couriers')
      const addStore = page.getByRole('group', { name: 'Businesses', exact: true }).getByRole('link', { name: 'Add new store', exact: true })
      await addStore.click()
      await expect(page).toHaveURL(/\/stores\/add(?:[?#]|$)/)

      state.storeMissing = false
      await page.goto(GROUPS, { waitUntil: 'domcontentloaded' })
      await reopenAdd(page)
      await expect(groupName(page)).toHaveValue('Night shift couriers')
      await driverCheckbox(page).check()
      await storeCheckbox(page).click()
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await expectAssignedGroup(page, 'Night shift couriers')
      expect(state.writes).toHaveLength(1)
      await expect.poll(() => page.evaluate(keys => keys.map(key => sessionStorage.getItem(key)), [draftFor(DRIVER.id), `${DRAFT_KEY}:return`])).toEqual([null, null])
      expectClosedNetworkBoundary(state.network)
    })

    test('keeps drafts from different drivers isolated and assigns the driver who started the group', async ({ context, page }) => {
      const state = await setUp(context)
      await startFromDriver(page)
      await groupName(page).fill('Ada draft')
      await expect.poll(() => page.evaluate(key => JSON.parse(sessionStorage.getItem(key))?.name, draftFor(DRIVER.id))).toBe('Ada draft')

      await page.goto(driverReturn(OTHER_DRIVER.id), { waitUntil: 'domcontentloaded' })
      await dismissNotice(page)
      await createLink(page).click()
      await expect(groupName(page)).toHaveValue('')
      await expect(driverCheckbox(page)).not.toBeChecked()
      const other = page.getByRole('group', { name: 'Drivers', exact: true }).getByRole('checkbox', { name: 'Katherine Johnson', exact: true })
      await expect(other).toBeChecked()
      await groupName(page).fill('Katherine couriers')
      await selectManager(page)
      await storeCheckbox(page).click()
      await page.getByRole('button', { name: 'Save', exact: true }).click()

      await expect(page).toHaveURL(url => url.pathname + url.search === driverReturn(OTHER_DRIVER.id))
      await expect(page.getByRole('list', { name: 'Driver group', exact: true }).getByRole('checkbox', { name: 'Katherine couriers' })).toBeChecked()
      expect(state.writes.map(group => group.drivers)).toEqual([JSON.stringify([OTHER_DRIVER.id])])
      await page.goto(GROUPS, { waitUntil: 'domcontentloaded' })
      await reopenAdd(page)
      await expect(groupName(page)).toHaveValue('Ada draft')
      await expect(driverCheckbox(page)).toBeChecked()
    })

    test('driver-originated creation offers an assignable type and saves this driver as a member', async ({ context, page }) => {
      const state = await setUp(context, { companyGroup: true })
      await startFromDriver(page)
      await groupName(page).fill('Local couriers')
      await selectManager(page)
      await expect(driverCheckbox(page)).toBeChecked()
      const type = page.getByRole('textbox', { name: 'Type', exact: true })
      await expect(type).toHaveValue('In house drivers')
      await expect(type).not.toBeEditable()
      await storeCheckbox(page).click()
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await expectAssignedGroup(page, 'Local couriers')
      expect(state.writes).toHaveLength(1)
      expect(state.writes[0]).toMatchObject({ type: 0, administrator_id: MANAGER.id, drivers: JSON.stringify([DRIVER.id]), business: JSON.stringify([STORE.id]) })
      expectClosedNetworkBoundary(state.network)
    })

    test('Advanced Logs uses the effective page size and bounds reported by the API', async ({ context, page }) => {
      const state = await setUp(context)
      await page.goto(`${DRIVERS}?id=${DRIVER.id}&tab=advanced_logs`, { waitUntil: 'domcontentloaded' })
      const table = page.getByRole('table', { name: 'Advanced logs', exact: true })
      await expect(table).toBeVisible()
      await dismissNotice(page)
      const pagination = page.locator('.odc-dal').getByRole('navigation', { name: 'Pagination' })
      await expect(pagination).toContainText('Showing 1–5 of 8')
      await expect(table.locator('tbody tr')).toHaveCount(5)
      await pagination.getByRole('button', { name: 'Next page', exact: true }).click()
      await expect(pagination).toContainText('Showing 6–8 of 8')
      await expect(table.locator('tbody tr')).toHaveCount(3)
      await expect(table.getByRole('rowheader', { name: 'Driver logged out' })).toHaveCount(3)
      await expect(pagination.getByRole('button', { name: 'Next page', exact: true })).toBeDisabled()
      const where = [{ attribute: 'author_id', value: DRIVER.id }]
      expect(state.tracking).toEqual([{ page: 1, size: '10', where }, { page: 2, size: '5', where }])
      expectClosedNetworkBoundary(state.network)
    })
  })
}
