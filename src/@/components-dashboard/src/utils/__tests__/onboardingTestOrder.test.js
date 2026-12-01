import { describe, expect, it, vi } from 'vitest'
import { createTestOrderApi, isTestOrder, nextTestOrderStep, testOrderStepLabel } from '../onboardingTestOrder'
import { getOrderStatus } from '../../ui/src/utils/orderStatus'
import { ORDER_STATUS_FAMILIES } from '../../ui/src/utils/orderStatusFamily'

const TOKEN = 'secret-owner-token'
const reply = result => ({ ok: true, status: 200, json: async () => ({ error: false, result }) })
const fake = routes => {
  const calls = []
  const fetcher = vi.fn(async (url, options = {}) => {
    const u = new URL(url)
    calls.push({ path: u.pathname, query: u.searchParams, method: options.method || 'GET', headers: options.headers, body: options.body && JSON.parse(options.body) })
    const route = routes[`${options.method || 'GET'} ${u.pathname}`]
    if (route === undefined) return { ok: false, status: 404, json: async () => ({ error: true, result: 'nope' }) }
    return reply(typeof route === 'function' ? route(u, options) : route)
  })
  return { fetcher, calls }
}
const api = fetcher => createTestOrderApi({ root: 'https://api.test/v400/en/project', token: TOKEN, fetcher })

describe('nextTestOrderStep', () => {
  it('walks the pickup flow pending, accepted, ready, picked up and then stops', () => {
    expect(nextTestOrderStep({ status: 0, is_test: true })).toMatchObject({ key: 'accept', labelKey: 'ONBOARDING_ARRIVAL_TEST_ORDER_ACCEPT', nextStatus: 7 })
    expect(nextTestOrderStep({ status: 7, is_test: true })).toMatchObject({ key: 'ready', nextStatus: 4 })
    expect(nextTestOrderStep({ status: 4, is_test: true })).toMatchObject({ key: 'complete', nextStatus: 15 })
    expect(nextTestOrderStep({ status: 15, is_test: true })).toBe(null)
  })

  it('labels every step with the text its key carries', () => {
    const t = (key, fallback) => `${key}=${fallback}`
    for (const status of [0, 7, 4]) {
      const step = nextTestOrderStep({ status, is_test: true })
      expect(testOrderStepLabel(t, step)).toBe(`${step.labelKey}=${step.defaultLabel}`)
    }
    expect(testOrderStepLabel(t, null)).toBe('')
  })

  it('accepts numeric strings and ignores anything outside the flow', () => {
    expect(nextTestOrderStep({ status: '7', is_test: true }).nextStatus).toBe(4)
    for (const status of [1, 2, 5, 8, 11, 13, 16, null, undefined, 'x']) expect(nextTestOrderStep({ status, is_test: true })).toBe(null)
    expect(nextTestOrderStep(null)).toBe(null)
    expect(nextTestOrderStep({ status: 0, is_test: true })).not.toBe(null)
    expect(nextTestOrderStep({ status: 0, is_test: 1 })).not.toBe(null)
  })

  it('never treats a real order as a test order: only is_test true or 1 counts, a missing field does not', () => {
    for (const flag of [false, 0, null, undefined, '1', 'true', 2]) expect(nextTestOrderStep({ status: 0, is_test: flag })).toBe(null)
    expect(nextTestOrderStep({ status: 0 })).toBe(null)
    expect([true, 1, false, 0, null, undefined, '1'].map(flag => isTestOrder({ is_test: flag }))).toEqual([true, true, false, false, false, false, false])
    expect(isTestOrder(null)).toBe(false)
  })

  it('only uses statuses the dashboard defines, in a forward direction, and ends in a done status', () => {
    let order = { status: 0, is_test: true }
    const seen = []
    for (let step = nextTestOrderStep(order); step; step = nextTestOrderStep(order)) {
      expect(getOrderStatus(step.nextStatus)).toBeTruthy()
      seen.push(step.nextStatus)
      order = { status: step.nextStatus, is_test: true }
    }
    expect(seen).toEqual([7, 4, 15])
    expect(ORDER_STATUS_FAMILIES.done).toContain(order.status)
    expect(ORDER_STATUS_FAMILIES.progress).toEqual(expect.arrayContaining([7, 4]))
  })
})

describe('createTestOrderApi', () => {
  it('lists enabled categories and up to 20 enabled products with their source category and photo', async () => {
    const product = (id, extra = {}) => ({ id, name: `Product ${id}`, price: String(id), images: id % 2 ? `https://img.example.invalid/${id}.png` : null, enabled: true, ...extra })
    const { fetcher, calls } = fake({
      'GET /v400/en/project/business/7/categories': [{ id: 1, name: 'Breakfast', enabled: true }, { id: 2, name: 'Disabled', enabled: false }, { id: 3, name: 'Lunch', enabled: true }, { id: 4, name: 'Drinks', enabled: true }],
      'GET /v400/en/project/business/7/categories/1/products': [product(1), product(2, { enabled: false }), ...Array.from({ length: 15 }, (_, i) => product(10 + i))],
      'GET /v400/en/project/business/7/categories/3/products': Array.from({ length: 10 }, (_, i) => product(100 + i))
    })
    const { items: products, categories } = await api(fetcher).listMenu(7)
    expect(categories).toEqual([{ id: 1, name: 'Breakfast' }, { id: 3, name: 'Lunch' }, { id: 4, name: 'Drinks' }])
    expect(products).toHaveLength(20)
    expect(products[0]).toEqual({ id: 1, categoryId: 1, name: 'Product 1', price: 1, images: 'https://img.example.invalid/1.png' })
    expect(products[1]).toEqual({ id: 10, categoryId: 1, name: 'Product 10', price: 10, images: null })
    expect(products.some(p => p.id === 2)).toBe(false)
    expect(calls.some(call => call.path.includes('/categories/2/'))).toBe(false)
    expect(calls.some(call => call.path.includes('/categories/4/'))).toBe(false)
    expect(calls[0].query.get('params')).toBe('id,name,enabled')
    expect(calls[0].headers).toMatchObject({ Authorization: `Bearer ${TOKEN}`, 'X-INTERNAL-PRODUCT-X': 'dashboard' })
    expect(calls[0].query.get('mode')).toBe('dashboard')
  })

  it('places a test order with a validated body', async () => {
    const { fetcher, calls } = fake({ 'POST /v400/en/project/orders/test': { id: 55, is_test: true, status: 0 } })
    await expect(api(fetcher).place({ businessId: '7', products: [{ id: 3, quantity: 2 }, { id: 4 }] })).resolves.toMatchObject({ id: 55, is_test: true })
    expect(calls[0]).toMatchObject({ method: 'POST', body: { business_id: 7, products: [{ id: 3, quantity: 2 }, { id: 4, quantity: 1 }] } })
    await api(fetcher).place({ businessId: 7 })
    expect(calls[1].body).toEqual({ business_id: 7 })
  })

  describe('cash pickup self-correction', () => {
    const PAYMETHODS = 'GET /v400/en/project/business/7/paymethods'
    const refusal = codes => ({ ok: false, status: 400, json: async () => ({ error: true, result: ['refused'], error_codes: codes }) })
    const cashRow = (types, extra = {}) => ({ id: 31, paymethod_id: 1, enabled: true, allowed_order_types: types, paymethod: { id: 1, gateway: 'cash' }, ...extra })
    // The POST answers each call from `posts`, in order; every other route goes through `fake`.
    const scenario = (posts, rows, routes = {}) => {
      const base = fake({ [PAYMETHODS]: rows, 'PUT /v400/en/project/business/7/paymethods/31': { id: 31 }, ...routes })
      let post = 0
      const fetcher = vi.fn(async (url, options = {}) => {
        if (options.method !== 'POST') return base.fetcher(url, options)
        base.calls.push({ path: new URL(url).pathname, method: 'POST' })
        const next = posts[post++]
        return next.ok === false ? next : reply(next)
      })
      return { fetcher, calls: base.calls }
    }
    const count = (calls, method, path) => calls.filter(c => c.method === method && c.path.endsWith(path)).length

    it('adds pickup to a cash credential saved for delivery only, then retries the order once', async () => {
      const { fetcher, calls } = scenario([refusal(['orders.test.cash_not_enabled']), { id: 55, is_test: true }], [cashRow([1]), { id: 32, enabled: true, allowed_order_types: [1], paymethod: { gateway: 'card_delivery' } }])
      await expect(api(fetcher).place({ businessId: 7 })).resolves.toMatchObject({ id: 55 })
      const puts = calls.filter(c => c.method === 'PUT')
      expect(puts).toHaveLength(1)
      expect(puts[0]).toMatchObject({ path: '/v400/en/project/business/7/paymethods/31', body: { allowed_order_types: '[1,2]' } })
      expect(count(calls, 'POST', '/orders/test')).toBe(2)
    })

    it('sorts the types it writes', async () => {
      const { fetcher, calls } = scenario([refusal(['orders.test.cash_not_enabled']), { id: 55 }], [cashRow([3, 1])])
      await api(fetcher).place({ businessId: 7 })
      expect(calls.find(c => c.method === 'PUT').body.allowed_order_types).toBe('[1,2,3]')
    })

    it.each([[[1, 2]], [null]])('writes nothing and rethrows the original error when cash already allows pickup (%j)', async types => {
      const { fetcher, calls } = scenario([refusal(['orders.test.cash_not_enabled'])], [cashRow(types)])
      const error = await api(fetcher).place({ businessId: 7 }).catch(e => e)
      expect(error.codes).toEqual(['orders.test.cash_not_enabled'])
      expect(calls.some(c => c.method === 'PUT')).toBe(false)
      expect(count(calls, 'POST', '/orders/test')).toBe(1)
    })

    it('does not look at the paymethods for any other refusal', async () => {
      const { fetcher, calls } = scenario([refusal(['orders.test.product_unavailable'])], [cashRow([1])])
      const error = await api(fetcher).place({ businessId: 7 }).catch(e => e)
      expect(error.codes).toEqual(['orders.test.product_unavailable'])
      expect(calls.some(c => c.path.endsWith('/paymethods'))).toBe(false)
    })

    it('does not loop when the retry is refused again', async () => {
      const { fetcher, calls } = scenario([refusal(['orders.test.cash_not_enabled']), refusal(['orders.test.product_unavailable'])], [cashRow([1])])
      const error = await api(fetcher).place({ businessId: 7 }).catch(e => e)
      expect(error.codes).toEqual(['orders.test.product_unavailable'])
      expect(count(calls, 'POST', '/orders/test')).toBe(2)
      expect(calls.filter(c => c.method === 'PUT')).toHaveLength(1)
    })

    it('writes nothing when there is no enabled cash credential', async () => {
      const { fetcher, calls } = scenario([refusal(['orders.test.cash_not_enabled'])], [cashRow([1], { enabled: false }), { id: 32, enabled: true, allowed_order_types: [1], paymethod: { gateway: 'card_delivery' } }])
      const error = await api(fetcher).place({ businessId: 7 }).catch(e => e)
      expect(error.codes).toEqual(['orders.test.cash_not_enabled'])
      expect(calls.some(c => c.method === 'PUT')).toBe(false)
      expect(count(calls, 'POST', '/orders/test')).toBe(1)
    })
  })

  it('refuses a malformed order before calling the API', async () => {
    const { fetcher } = fake({})
    const bad = [
      { businessId: 0 },
      { businessId: 'x' },
      { businessId: 7, products: Array.from({ length: 11 }, (_, i) => ({ id: i + 1, quantity: 1 })) },
      { businessId: 7, products: [{ id: 1, quantity: 0 }] },
      { businessId: 7, products: [{ id: 1, quantity: 11 }] },
      { businessId: 7, products: [{ id: 1, quantity: 1.5 }] },
      { businessId: 7, products: [{ id: -1, quantity: 1 }] },
      { businessId: 7, products: 'all' }
    ]
    for (const input of bad) await expect(() => api(fetcher).place(input)).rejects.toThrow()
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('lists the test orders of the business newest first', async () => {
    const { fetcher, calls } = fake({ 'GET /v400/en/project/orders': [{ id: 9, is_test: true, status: 4 }, { id: 8, is_test: false, status: 0 }, { id: 7, status: 0 }, { id: 6, is_test: 1, status: 0 }, { id: 5, is_test: 0, status: 0 }, null] })
    const orders = await api(fetcher).list(7)
    expect(orders.map(order => order.id)).toEqual([9, 6]) // an order that does not say it is a test (false, 0 or missing) is dropped
    expect(calls[0].query.get('orderBy')).toBe('-id')
    expect(calls[0].query.get('mode')).toBe('dashboard')
    expect(JSON.parse(calls[0].query.get('where'))).toEqual([{ attribute: 'business_id', value: 7 }, { attribute: 'is_test', value: true }])
  })

  it('advances one status per call with the normal order update and stops at the end', async () => {
    const { fetcher, calls } = fake({ 'PUT /v400/en/project/orders/55': (url, options) => ({ id: 55, is_test: true, status: JSON.parse(options.body).status }) })
    const orders = api(fetcher)
    let order = { id: 55, is_test: true, status: 0 }
    const statuses = []
    for (let i = 0; i < 5; i++) { order = await orders.advance(order); statuses.push(order.status) }
    expect(statuses).toEqual([7, 4, 15, 15, 15])
    expect(calls).toHaveLength(3)
    expect(calls.map(call => [call.method, call.body])).toEqual([['PUT', { status: 7 }], ['PUT', { status: 4 }], ['PUT', { status: 15 }]])
  })

  it('never advances a real order and keeps the token out of errors', async () => {
    const { fetcher } = fake({})
    await expect(api(fetcher).advance({ id: 1, is_test: false, status: 0 })).resolves.toMatchObject({ id: 1, status: 0 })
    expect(fetcher).not.toHaveBeenCalled()
    const error = await api(fetcher).place({ businessId: 7 }).catch(e => e)
    expect(error.message).not.toContain(TOKEN)
  })
})
