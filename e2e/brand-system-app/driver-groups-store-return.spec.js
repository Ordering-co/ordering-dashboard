import {
  APP_ORIGIN,
  driverGroup,
  expect,
  expectClosedNetworkBoundary,
  installAppNetworkBoundary,
  installSyntheticSession,
  test
} from './delivery-2-fixtures'

const GROUPS = '/delivery/drivers-groups'
const API = '/fixture-api/v1/en/brand-fixture'
const STORE = { id: 920003, name: 'Return Flow Pizza', slug: 'return_flow_pizza', enabled: true }
const DETAIL = { ...driverGroup, business: [], drivers: [], administrators: [], allowed_paymethods: [] }
const VIEWPORTS = [{ width: 1440, height: 900 }, { width: 390, height: 844 }]

const response = result => ({
  error: false,
  result,
  pagination: { current_page: 1, page_size: 10, total_pages: 1, total: result?.length ?? 0 }
})

async function setUp ({ context, page }, viewport, { existingGroup = false, emptyProject = false } = {}) {
  await page.setViewportSize(viewport)
  const network = await installAppNetworkBoundary(context)
  await installSyntheticSession(context, { authenticated: true })
  const writes = []
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error' && !/ERR_BLOCKED_BY_CLIENT|\[vite\] failed to connect to websocket|changing the default value state of an uncontrolled FieldControl/.test(message.text())) {
      errors.push(message.text())
    }
  })
  let store = null
  let group = existingGroup ? DETAIL : null
  const groupPath = `/drivergroups/${driverGroup.id}`
  await page.route(url => url.origin === APP_ORIGIN && url.pathname.startsWith(API + '/'), async route => {
    const { pathname, searchParams } = new URL(route.request().url())
    const path = pathname.slice(API.length)
    const method = route.request().method()
    const fulfill = result => route.fulfill({ json: response(result) })
    if (method === 'GET') {
      if (['/billing/subscriptions/upgrade-offer', '/current/support', '/google_actions/status'].includes(path)) return fulfill({})
      if (emptyProject && ['/users', '/driver_companies', '/paymethods'].includes(path)) return fulfill([])
      if (path === '/drivergroups') return fulfill(group ? [group] : [])
      if (path === '/backoffice/businesses') return fulfill(store ? [store] : [])
      if (path === groupPath) return fulfill(group)
      if (path === `${groupPath}/deliveryzones` || path === `${groupPath}/logs`) return fulfill([])
      // This port runs the dev-only first-store gate. Model a project that already completed onboarding.
      if (path === '/business' && searchParams.get('params') === 'id') return fulfill([{ id: STORE.id }])
    }
    if (method === 'POST' && path === '/business') {
      writes.push({ method, path, body: route.request().postDataJSON() })
      store = STORE
      return fulfill(store)
    }
    if (method === 'POST' && path === `/business/${STORE.id}/paymethods`) {
      writes.push({ method, path, body: route.request().postDataJSON() })
      return fulfill({ id: 971001 })
    }
    if (method === 'POST' && path === '/drivergroups') {
      const body = route.request().postDataJSON()
      writes.push({ method, path, body })
      group = { ...DETAIL, name: body.name, administrator_id: body.administrator_id, business: [store] }
      return fulfill(group)
    }
    if (method === 'PUT' && path === groupPath) {
      writes.push({ method, path, body: route.request().postDataJSON() })
      group = { ...DETAIL, business: [store] }
      return fulfill(group)
    }
    return route.fallback()
  })
  return { writes, network, errors }
}

const businesses = page => page.getByRole('group', { name: 'Businesses', exact: true })
const groupName = page => page.getByRole('textbox', { name: /^Name/ })

async function openStoreAdd (page, target) {
  const link = businesses(page).getByRole('link', { name: 'Add new store', exact: true })
  await expect(link).toHaveAttribute('href', `/stores/add?${new URLSearchParams({ return: target })}`)
  await link.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Add new store' })).toBeVisible()
}

async function createStore (page) {
  await page.getByRole('textbox', { name: /^Store name/ }).fill(STORE.name)
  await expect(page.getByRole('checkbox', { name: 'Cash', exact: true })).toBeChecked()
  await page.getByRole('button', { name: 'Create store', exact: true }).click()
}

const expectNoOverflow = page => expect.poll(() => page.evaluate(() => {
  const root = document.scrollingElement
  const panel = document.querySelector('.odc-record')
  return Math.max(root.scrollWidth - root.clientWidth, panel ? panel.scrollWidth - panel.clientWidth : 0)
})).toBeLessThanOrEqual(0)

async function dismissCookies (page) {
  const accept = page.getByRole('button', { name: 'Accept', exact: true }).last()
  const visible = await accept.waitFor({ state: 'visible', timeout: 2000 }).then(() => true, () => false)
  if (visible) await accept.click()
}

function checkStoreWrites (writes) {
  expect(writes).toHaveLength(2)
  expect(writes[0]).toMatchObject({
    method: 'POST',
    path: '/business',
    body: { name: STORE.name, slug: STORE.slug, enabled: true }
  })
  expect(writes[1]).toMatchObject({ method: 'POST', path: `/business/${STORE.id}/paymethods`, body: { paymethod_id: 971001, enabled: true } })
}

test('390px a project without catalog data can reach store creation from the empty Businesses picker', async ({ context, page }) => {
  const { writes, network, errors } = await setUp({ context, page }, VIEWPORTS[1], { emptyProject: true })
  await page.goto(GROUPS, { waitUntil: 'domcontentloaded' })
  const addGroup = page.getByRole('button', { name: 'Add driver group', exact: true }).first()
  await expect(addGroup).toBeVisible({ timeout: 20000 })
  await dismissCookies(page)
  await addGroup.click()
  await expect(page.getByRole('link', { name: 'Add driver', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Add driver manager', exact: true })).toBeVisible()
  await openStoreAdd(page, `${GROUPS}?add=1`)
  await page.getByRole('textbox', { name: /^Store name/ }).fill(STORE.name)
  await page.getByRole('button', { name: 'Create store', exact: true }).click()
  await expect(page.getByText('At least a payment method is required', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await page.getByRole('button', { name: 'Discard', exact: true }).click()
  await expect(businesses(page).getByRole('link', { name: 'Add new store', exact: true })).toBeFocused()
  expect(writes).toEqual([])
  expect(errors).toEqual([])
  expect(network.blockedWrites).toEqual([])
  expectClosedNetworkBoundary(network)
})

for (const viewport of VIEWPORTS) {
  test(`${viewport.width}px Add group restores its draft after cancel and selects the store after create`, async ({ context, page }) => {
    const { writes, network, errors } = await setUp({ context, page }, viewport)
    await page.goto(GROUPS, { waitUntil: 'domcontentloaded' })
    const addGroup = page.getByRole('button', { name: 'Add driver group', exact: true }).first()
    await expect(addGroup).toBeVisible({ timeout: 20000 })
    await dismissCookies(page)
    await addGroup.click()
    await groupName(page).fill('Night shift couriers')
    await page.getByRole('button', { name: 'Select driver manager' }).click()
    await page.getByRole('option', { name: 'Ada Lovelace', exact: true }).click()
    const driver = page.getByRole('group', { name: 'Drivers', exact: true }).getByRole('checkbox', { name: 'Ada Lovelace', exact: true })
    await driver.click()

    await openStoreAdd(page, `${GROUPS}?add=1`)
    await expectNoOverflow(page)
    await expect(page.getByRole('button', { name: 'Create store', exact: true })).toHaveClass(/odc-btn/)
    if (process.env.E2E_SCREENS_DIR) await page.screenshot({ path: `${process.env.E2E_SCREENS_DIR}/stores-add-${viewport.width}.png` })
    await page.getByRole('textbox', { name: /^Store name/ }).fill('Discarded store draft')
    await page.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Leave without creating the store?' })).toBeVisible()
    await page.getByRole('button', { name: 'Discard', exact: true }).click()
    await expect(groupName(page)).toHaveValue('Night shift couriers')
    const addStoreLink = businesses(page).getByRole('link', { name: 'Add new store', exact: true })
    await expect(addStoreLink).toBeFocused()
    await expect(addStoreLink).toBeInViewport()
    await expect(businesses(page).getByText('0 stores selected', { exact: true })).toBeVisible()
    expect(writes).toEqual([])

    await openStoreAdd(page, `${GROUPS}?add=1`)
    await createStore(page)
    await expect(groupName(page)).toHaveValue('Night shift couriers')
    await expect(businesses(page).getByRole('checkbox', { name: STORE.name, exact: true })).toBeChecked()
    await expect(businesses(page).getByRole('checkbox', { name: STORE.name, exact: true })).toBeFocused()
    await expect(businesses(page).getByText('1 store selected', { exact: true })).toBeVisible()
    await expect(driver).toBeChecked()
    await expectNoOverflow(page)
    await expect(page.getByText('Business added', { exact: true })).toBeHidden()
    if (process.env.E2E_SCREENS_DIR) await page.screenshot({ path: `${process.env.E2E_SCREENS_DIR}/drivers-groups-${viewport.width}.png` })
    checkStoreWrites(writes)
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect.poll(() => writes.at(-1)).toMatchObject({
      method: 'POST',
      path: '/drivergroups',
      body: { name: 'Night shift couriers', administrator_id: 960001, drivers: '[960001]', business: JSON.stringify([STORE.id]) }
    })
    await expect(page.getByRole('heading', { name: /^Night shift couriers/ })).toBeVisible()
    expect(errors).toEqual([])
    expect(network.blockedWrites).toEqual([])
    expectClosedNetworkBoundary(network)
  })

  test(`${viewport.width}px Edit Businesses reopens the same group, with the new store ready to save`, async ({ context, page }) => {
    const { writes, network, errors } = await setUp({ context, page }, viewport, { existingGroup: true })
    const target = `${GROUPS}?id=${driverGroup.id}&tab=businesses`
    await page.goto(target, { waitUntil: 'domcontentloaded' })
    await expect(businesses(page)).toBeVisible({ timeout: 20000 })
    await dismissCookies(page)

    await openStoreAdd(page, target)
    await page.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(businesses(page).getByText('0 stores selected', { exact: true })).toBeVisible()
    const save = page.getByRole('button', { name: 'Save', exact: true })
    await expect(save).toBeDisabled()
    expect(writes).toEqual([])

    await openStoreAdd(page, target)
    await createStore(page)
    await expect(page.getByRole('heading', { name: /^Downtown couriers/ })).toBeVisible()
    await expect(businesses(page).getByRole('checkbox', { name: STORE.name, exact: true })).toBeChecked()
    await expect(businesses(page).getByRole('checkbox', { name: STORE.name, exact: true })).toBeFocused()
    await expect(save).toBeEnabled()
    await expectNoOverflow(page)
    checkStoreWrites(writes)
    await save.click()
    await expect.poll(() => writes.at(-1)).toEqual({
      method: 'PUT',
      path: `/drivergroups/${driverGroup.id}`,
      body: { business: JSON.stringify([STORE.id]) }
    })
    await page.getByRole('button', { name: 'Section Businesses' }).click()
    await page.getByRole('menuitemradio', { name: 'General', exact: true }).click()
    await page.getByRole('button', { name: 'Section General' }).click()
    await page.getByRole('menuitemradio', { name: 'Businesses', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Section Businesses' })).toBeFocused()
    expect(errors).toEqual([])
    expect(network.blockedWrites).toEqual([])
    expectClosedNetworkBoundary(network)
  })
}
