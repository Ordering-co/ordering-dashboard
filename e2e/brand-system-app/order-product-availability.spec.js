import { expect, test } from '@playwright/test'
import { expectClosedNetworkBoundary, installAppNetworkBoundary, installSyntheticSession } from './fixtures'

const api = '/fixture-api/v1/en/brand-fixture'
const store = { id: 920001, name: 'Fixture Store', slug: 'fixture-store', enabled: true, open: true }
const address = { id: 931001, address: '200 Fixture Avenue', default: true, location: { lat: 40.7744, lng: -73.9678 } }
const customer = {
  id: 930001,
  name: 'Fixture',
  lastname: 'Customer',
  enabled: true,
  level: 3,
  cellphone: '5550000000',
  addresses: [address]
}
const product = { id: 940001, name: 'Fixture Burger', price: 8, enabled: true, category_id: 3 }

async function openProductsStep (page) {
  await page.goto('/orders', { waitUntil: 'domcontentloaded' })
  const open = page.getByRole('button', { name: 'Create custom order', exact: true }).first()
  await expect(open).toBeVisible()
  const accept = page.getByRole('button', { name: 'Accept', exact: true }).last()
  if (await accept.isVisible()) await accept.click()
  await open.click()
  await page.getByRole('combobox', { name: 'Phone number' }).fill(customer.cellphone)
  await page.getByRole('listbox', { name: 'Customer suggestions' }).getByRole('option', { name: /Fixture Customer/ }).click()
  const next = page.getByRole('button', { name: 'Continue', exact: true })
  await next.click()
  await page.getByRole('button', { name: store.name }).click()
  await next.click()
  return page.locator('[data-step="items"]')
}

for (const width of [1440, 390]) {
  test.describe(`/orders · ${width}px`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 }, hasTouch: width === 390, isMobile: width === 390 })

    test('distinguishes availability, search misses and failures, and retries the same query', async ({ context, page }, testInfo) => {
      const network = await installAppNetworkBoundary(context)
      await installSyntheticSession(context, { authenticated: true })
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      const reads = {
        '/users': [customer],
        '/business': [store],
        '/billing/subscriptions/upgrade-offer': null,
        '/current/support': {},
        '/google_actions/status': {},
        '/ai/agents': []
      }
      await context.route(url => url.pathname.startsWith(api) && Object.hasOwn(reads, url.pathname.slice(api.length)), route => {
        if (route.request().method() !== 'GET') return route.fallback()
        const { pathname } = new URL(route.request().url())
        return route.fulfill({ json: { error: false, result: reads[pathname.slice(api.length)] } })
      })
      await context.route(`**${api}/order_options*`, route => {
        if (!['POST', 'PUT'].includes(route.request().method())) return route.fallback()
        return route.fulfill({ json: { error: false, result: { type: 1, moment: null, address, carts: [] } } })
      })

      const productRequests = []
      const searchAttempts = new Map()
      let completeInitialRetry
      const initialRetry = new Promise(resolve => { completeInitialRetry = resolve })
      await context.route(`**${api}/business/${store.id}/products?**`, async route => {
        if (route.request().method() !== 'GET') return route.fallback()
        const { searchParams } = new URL(route.request().url())
        const where = searchParams.get('where')
        const filter = where ? JSON.parse(where).conditions[0]?.value?.value : undefined
        productRequests.push({ type: searchParams.get('type'), filter })
        const attempt = (searchAttempts.get(filter) ?? 0) + 1
        searchAttempts.set(filter, attempt)
        if ((!filter || filter === '%Burger%') && attempt === 1) {
          return route.fulfill({ status: 503, json: { error: true, result: ['Fixture product lookup failed'] } })
        }
        if (!filter && attempt === 2) await initialRetry
        const result = filter === '%Burger%' ? [product] : []
        return route.fulfill({ json: { error: false, result } })
      })

      const items = await openProductsStep(page)
      const search = items.getByRole('searchbox', { name: 'Search products' })
      const alert = items.getByRole('alert')
      const retry = alert.getByRole('button', { name: 'Try again' })
      const catalog = items.getByRole('link', { name: /Open catalog/ })
      const noProducts = items.getByText('No products available for this order type.', { exact: true })
      const noMatches = items.getByText('No products match your search.', { exact: true })
      const draftId = items.getByRole('textbox', { name: 'External ID' })

      await expect(alert).toHaveText(/We couldn't load the products/)
      await expect(catalog).toHaveCount(0)
      await expect(noProducts).toHaveCount(0)
      await draftId.fill('ORDER-DRAFT')
      await retry.focus()
      await retry.press('Enter')
      try {
        await expect(alert).toHaveAttribute('aria-busy', 'true')
        await expect(retry).toBeFocused()
        await expect(retry).toBeDisabled()
      } finally {
        completeInitialRetry()
      }

      await expect(alert).toHaveCount(0)
      await expect(search).toBeFocused()
      await expect(noProducts).toBeVisible()
      await expect(catalog).toHaveAttribute('href', `/stores/products/${store.slug}`)
      await expect(catalog).toHaveAttribute('target', '_blank')
      await expect(items.getByRole('button', { name: 'Refresh' })).toBeEnabled()
      await expect(draftId).toHaveValue('ORDER-DRAFT')
      const geometry = await items.evaluate(node => ({
        available: node.clientWidth,
        used: node.scrollWidth,
        viewport: innerWidth,
        document: document.documentElement.scrollWidth
      }))
      expect(geometry.used).toBeLessThanOrEqual(geometry.available)
      expect(geometry.document).toBeLessThanOrEqual(geometry.viewport)
      await page.screenshot({ path: testInfo.outputPath(`orders-products-${width}.png`) })

      await search.fill('No match')
      await expect(noMatches).toBeVisible()
      await expect(catalog).toHaveCount(0)
      await items.getByRole('button', { name: 'Clear search' }).click()
      await expect(search).toHaveValue('')
      await expect(search).toBeFocused()
      await expect(noProducts).toBeVisible()

      await search.fill('Burger')
      await expect(alert).toHaveText(/We couldn't load the products/)
      await expect(noMatches).toHaveCount(0)
      await expect(catalog).toHaveCount(0)
      await retry.click()
      await expect(items.getByRole('button', { name: /Fixture Burger/ })).toBeVisible()
      await expect(search).toHaveValue('Burger')
      await expect(draftId).toHaveValue('ORDER-DRAFT')
      await expect(alert).toHaveCount(0)

      expect(productRequests).toEqual([undefined, undefined, '%No match%', undefined, '%Burger%', '%Burger%']
        .map(filter => ({ type: '1', filter })))
      expect(errors).toEqual([])
      expectClosedNetworkBoundary(network)
    })
  })
}
