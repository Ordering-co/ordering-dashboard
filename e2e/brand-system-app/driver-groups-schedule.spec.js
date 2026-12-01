import {
  driverGroup,
  expect,
  expectClosedNetworkBoundary,
  installAppNetworkBoundary,
  installSyntheticSession,
  test
} from './delivery-2-fixtures'

const API = '/fixture-api/v1/en/brand-fixture'
const DRAFT_KEY = 'od:draft:brand-fixture:999999:drivers-group-add'
const DRIVER_RETURN = '/delivery/drivers-list?id=960001&tab=driver_group'
const SCOPED_DRAFT_KEY = `${DRAFT_KEY}:${encodeURIComponent(DRIVER_RETURN)}`
const PAGE = '/delivery/drivers-groups'
const NO_PAYMETHODS = 'No payment methods enabled'
const STORE = { id: 920001, name: 'Synthetic Store Alpha', enabled: true }

const success = (result, pagination) => ({ error: false, result, pagination })
const failure = { error: true, result: ['Synthetic request failure'] }

async function installRoutes (page, { stores, paymethods, writes = [] } = {}) {
  let group = { ...driverGroup, business: [STORE], drivers: [], administrators: [] }
  await page.route(url => url.pathname.startsWith(API), route => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.slice(API.length)
    if (request.method() === 'GET') {
      if (path === '/billing/subscriptions/upgrade-offer') return route.fulfill({ json: success(null) })
      if (path === '/current/support' || path === '/google_actions/status') return route.fulfill({ json: success({}) })
      if (path === '/backoffice/businesses' && stores) return stores(route, url)
      if (path === '/paymethods' && paymethods) return paymethods(route)
      if (path === `/drivergroups/${driverGroup.id}`) return route.fulfill({ json: success(group) })
    }
    if (request.method() === 'PUT' && path === `/drivergroups/${driverGroup.id}`) {
      const changes = request.postDataJSON()
      writes.push(changes)
      group = { ...group, ...changes }
      return route.fulfill({ json: success(group) })
    }
    return route.fallback()
  })
}

async function openAdd (page) {
  await page.goto(`${PAGE}?add=1`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Add new driver group', exact: true })).toBeVisible()
}

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test.describe(`driver groups at ${viewport.width}px`, () => {
    test.use({ viewport })
    let network
    test.beforeEach(async ({ context }) => {
      network = await installAppNetworkBoundary(context)
      await installSyntheticSession(context, { authenticated: true })
    })
    test.afterEach(() => {
      expectClosedNetworkBoundary(network)
      expect(network.blockedWrites).toEqual([])
    })

    test('restores segmented times and assignment mode, then keeps the other time segments on edit', async ({ context, page }) => {
      await context.addInitScript(({ key, returnKey, returnPath }) => {
        if (sessionStorage.getItem(key)) return
        sessionStorage.setItem(returnKey, returnPath)
        sessionStorage.setItem(key, JSON.stringify({
          name: 'Restored group',
          orders_group_max_time_between: 125,
          orders_group_max_time_between_pickup: 246,
          orders_group_max_time_between_delivery: 367,
          orders_group_use_maps_api: true,
          orders_group_max_orders: 2,
          autoassign_amount_drivers: 2,
          autoassign_initial_radius: 1000,
          autoassign_increment_radius: 500,
          autoassign_max_radius: 15000,
          autoassign_autoreject_time: 428
        }))
      }, { key: SCOPED_DRAFT_KEY, returnKey: `${DRAFT_KEY}:return`, returnPath: DRIVER_RETURN })
      await installRoutes(page)
      await openAdd(page)
      await expect(page.getByRole('button', { name: /Batch wise/i })).toHaveAttribute('aria-pressed', 'true')

      const times = [
        [/Maximum time between orders/i, '2', '5', '3'],
        [/Maximum time between pickup/i, '4', '6', '5'],
        [/Maximum time between deliver/i, '6', '7', '7'],
        [/Auto reject orders after/i, '7', '8', '8']
      ]
      for (const [name, minutes, seconds, next] of times) {
        const group = page.getByRole('group', { name })
        const minuteInput = group.getByRole('textbox', { name: 'Minutes', exact: true })
        await expect(minuteInput).toHaveValue(minutes)
        await expect(group.getByRole('textbox', { name: 'Seconds', exact: true })).toHaveValue(seconds)
        await minuteInput.fill(next)
      }
      await expect.poll(() => page.evaluate(key => JSON.parse(sessionStorage.getItem(key)), SCOPED_DRAFT_KEY)).toMatchObject({
        orders_group_max_time_between: 185,
        orders_group_max_time_between_pickup: 306,
        orders_group_max_time_between_delivery: 427,
        autoassign_autoreject_time: 488
      })
      expect(await page.evaluate(key => sessionStorage.getItem(`${key}:return`), DRAFT_KEY)).toBe(DRIVER_RETURN)
    })

    test('store load failure offers Retry and successful empty response offers Add new store', async ({ page }) => {
      let attempts = 0
      await installRoutes(page, {
        stores: route => route.fulfill({ json: ++attempts === 1 ? failure : success([]) })
      })
      await openAdd(page)
      const businesses = page.getByRole('group', { name: 'Businesses', exact: true })
      await expect(businesses.getByRole('alert')).toContainText("We couldn't load the stores.")
      await expect(businesses.getByRole('link', { name: 'Add new store' })).toHaveCount(0)
      await businesses.getByRole('button', { name: 'Retry', exact: true }).click()
      await expect(businesses.getByRole('link', { name: 'Add new store' })).toBeVisible()
      await expect(businesses.getByRole('alert')).toHaveCount(0)
      expect(attempts).toBe(2)
    })

    test('jumps directly to the last store page using the API page count alone', async ({ page }) => {
      const requestedPages = []
      await installRoutes(page, {
        stores: (route, url) => {
          const current = Number(url.searchParams.get('page'))
          requestedPages.push(current)
          return route.fulfill({
            json: success([{ ...STORE, id: STORE.id + current, name: `Synthetic Store Page ${current}` }], {
              current_page: current,
              total_pages: 4
            })
          })
        }
      })
      await openAdd(page)
      const businesses = page.getByRole('group', { name: 'Businesses', exact: true })
      const jump = businesses.getByRole('textbox', { name: 'Page', exact: true })
      await expect(jump).toHaveValue('1')
      await jump.fill('4')
      await jump.press('Enter')
      await expect(businesses.getByRole('checkbox', { name: 'Synthetic Store Page 4' })).toBeVisible()
      await expect(jump).toHaveValue('4')
      await expect(businesses.getByRole('button', { name: 'Next page' })).toBeDisabled()
      expect(requestedPages).toEqual([1, 4])
    })

    for (const outcome of ['empty', 'error']) {
      test(`payment methods distinguish loading from ${outcome}`, async ({ page }) => {
        let respond
        const pending = new Promise(resolve => { respond = resolve })
        await installRoutes(page, {
          paymethods: async route => {
            await pending
            return route.fulfill({ json: outcome === 'error' ? failure : success([]) })
          }
        })
        try {
          await openAdd(page)
          const methods = page.getByRole('group', { name: 'Payment methods', exact: true })
          await expect(methods.getByRole('status', { name: 'Loading' })).toHaveAttribute('aria-busy', 'true')
          await expect(methods.getByText(NO_PAYMETHODS)).toHaveCount(0)
          respond()
          if (outcome === 'error') {
            await expect(methods.getByRole('alert')).toContainText("We couldn't load the payment methods.")
            await expect(methods.getByText(NO_PAYMETHODS)).toHaveCount(0)
          } else {
            await expect(methods.getByText(NO_PAYMETHODS)).toBeVisible()
            await expect(methods.getByRole('alert')).toHaveCount(0)
          }
          await expect(methods.getByRole('status', { name: 'Loading' })).toHaveCount(0)
        } finally {
          respond()
        }
      })
    }

    test('ArrowRight, Home and End each move focus and save a new logistics status', async ({ page }) => {
      const writes = []
      await installRoutes(page, { writes })
      await page.goto(`${PAGE}?id=${driverGroup.id}&tab=advanced_logistics`, { waitUntil: 'domcontentloaded' })
      const radios = page.getByRole('radiogroup', { name: 'Start group in status' })
      const accepted = radios.getByRole('radio', { name: 'Accepted by the business' })
      const prepared = radios.getByRole('radio', { name: 'Preparation completed' })
      const save = page.getByRole('button', { name: 'Save', exact: true })
      await expect(accepted).toHaveAttribute('tabindex', '0')
      await expect(prepared).toHaveAttribute('tabindex', '-1')

      const steps = [
        ['ArrowRight', accepted, prepared, 4],
        ['Home', prepared, accepted, 7],
        ['End', accepted, prepared, 4]
      ]
      for (const [index, [key, from, to, status]] of steps.entries()) {
        await from.press(key)
        await expect(to).toBeFocused()
        await expect(to).toHaveAttribute('aria-checked', 'true')
        await expect(to).toHaveAttribute('tabindex', '0')
        await expect(from).toHaveAttribute('aria-checked', 'false')
        await expect(from).toHaveAttribute('tabindex', '-1')
        await save.click()
        await expect.poll(() => writes.length).toBe(index + 1)
        expect(writes[index]).toEqual({ orders_group_start_in_status: status })
        await expect(save).toBeDisabled()
      }
    })
  })
}
