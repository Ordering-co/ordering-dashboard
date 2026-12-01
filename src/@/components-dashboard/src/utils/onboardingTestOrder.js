import { createOnboardingApi } from './storeOnboardingApi'

// the test order of the first-store flow. api-core creates it with is_test, cash and pickup; the owner then moves it
// through the same statuses the dashboard offers for a pickup order (OrderStatusTypeSelector, delivery type 2).
export const TEST_ORDER_MAX_PRODUCTS = 10
export const TEST_ORDER_PRODUCT_LIST_LIMIT = 20

// 0 Pending, 7 Accepted by business, 4 Preparation completed (ready for pickup), 15 Pickup completed by customer.
// 15 and not 1 (Completed by admin): both appear in the pickup list, and 15 is the pickup-specific one.
const FLOW = [
  { from: 0, key: 'accept', labelKey: 'ONBOARDING_ARRIVAL_TEST_ORDER_ACCEPT', defaultLabel: 'Accept order', nextStatus: 7 },
  { from: 7, key: 'ready', labelKey: 'ONBOARDING_ARRIVAL_TEST_ORDER_READY', defaultLabel: 'Mark as ready for pickup', nextStatus: 4 },
  { from: 4, key: 'complete', labelKey: 'ONBOARDING_ARRIVAL_TEST_ORDER_COMPLETE', defaultLabel: 'Complete pickup', nextStatus: 15 }
]

// A test order only when the API says so (true or 1): a missing field is a real order, which never gets these buttons.
export const isTestOrder = order => order?.is_test === true || order?.is_test === 1

// Null when the order is finished, in another flow, or not a test order.
export const nextTestOrderStep = order => {
  if (!isTestOrder(order)) return null
  // Number(null) and Number('') are 0: only a real number or numeric string counts as a status.
  const status = ['number', 'string'].includes(typeof order.status) && order.status !== '' ? Number(order.status) : NaN
  const step = FLOW.find(candidate => candidate.from === status)
  return step ? { key: step.key, labelKey: step.labelKey, defaultLabel: step.defaultLabel, nextStatus: step.nextStatus } : null
}

// Label of a step for the screen. Static t() calls on purpose: the i18n scan only sees keys written this way.
export const testOrderStepLabel = (t, step) => {
  if (step?.key === 'accept') return t('ONBOARDING_ARRIVAL_TEST_ORDER_ACCEPT', 'Accept order')
  if (step?.key === 'ready') return t('ONBOARDING_ARRIVAL_TEST_ORDER_READY', 'Mark as ready for pickup')
  if (step?.key === 'complete') return t('ONBOARDING_ARRIVAL_TEST_ORDER_COMPLETE', 'Complete pickup')
  return ''
}

const positiveId = value => Number.isInteger(Number(value)) && Number(value) > 0 ? Number(value) : null

export const createTestOrderApi = ({ root, token, fetcher }) => {
  const { request, list } = createOnboardingApi({ root, token, fetcher })
  const requireBusiness = businessId => {
    const id = positiveId(businessId)
    if (!id) throw new Error('invalid_business')
    return id
  }
  // Category labels and up to 20 enabled products, in menu order, also feed the arrival's website preview.
  const listMenu = async businessId => {
    const id = requireBusiness(businessId)
    const rows = await list(`/business/${id}/categories?params=id,name,enabled&page_size=50`)
    const enabled = rows.filter(category => category.enabled !== false)
    const categories = enabled.filter(category => typeof category.name === 'string' && category.name.trim()).map(category => ({ id: Number(category.id), name: category.name }))
    const items = []
    for (const category of enabled) {
      if (items.length >= TEST_ORDER_PRODUCT_LIST_LIMIT) break
      const rows = await list(`/business/${id}/categories/${category.id}/products?params=id,name,price,images,enabled&page_size=${TEST_ORDER_PRODUCT_LIST_LIMIT}`)
      for (const row of rows) {
        if (row.enabled === false || typeof row.name !== 'string' || !Number.isFinite(Number(row.price))) continue
        items.push({ id: Number(row.id), categoryId: Number(category.id), name: row.name, price: Number(row.price), images: typeof row.images === 'string' && row.images ? row.images : null })
        if (items.length >= TEST_ORDER_PRODUCT_LIST_LIMIT) break
      }
    }
    return { items, categories }
  }
  // stores published before the fix saved cash without pickup (type 2). Adds it to the enabled cash credential; true only when it wrote.
  const allowCashPickup = async businessId => {
    const rows = await list(`/business/${businessId}/paymethods`)
    const cash = rows.find(row => row.enabled && row.paymethod?.gateway === 'cash')
    if (!cash || !Array.isArray(cash.allowed_order_types) || cash.allowed_order_types.map(Number).includes(2)) return false
    const types = [...new Set([...cash.allowed_order_types.map(Number), 2])].sort((a, b) => a - b)
    await request(`/business/${businessId}/paymethods/${cash.id}`, { method: 'PUT', body: { allowed_order_types: JSON.stringify(types) } })
    return true
  }
  // `products` is optional: without it api-core picks from the menu.
  const place = async ({ businessId, products = [] }) => {
    const id = requireBusiness(businessId)
    if (!Array.isArray(products) || products.length > TEST_ORDER_MAX_PRODUCTS) throw new Error('invalid_products')
    const lines = products.map(({ id: productId, quantity = 1 }) => {
      if (!positiveId(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) throw new Error('invalid_products')
      return { id: Number(productId), quantity }
    })
    const send = () => request('/orders/test', { method: 'POST', body: { business_id: id, ...(lines.length && { products: lines }) } })
    try { return await send() } catch (error) {
      if (!error.codes?.includes('orders.test.cash_not_enabled') || !await allowCashPickup(id).catch(() => false)) throw error
      return send() // once: a second refusal reaches the card as it is
    }
  }
  // Newest first. api-core filters by is_test; a row that does not say is_test true is dropped here as well.
  const listOrders = async businessId => {
    const id = requireBusiness(businessId)
    const where = JSON.stringify([{ attribute: 'business_id', value: id }, { attribute: 'is_test', value: true }])
    const orders = await request(`/orders?${new URLSearchParams({ where, orderBy: '-id', page_size: String(TEST_ORDER_PRODUCT_LIST_LIMIT) })}`)
    if (!Array.isArray(orders)) throw new Error('invalid_response')
    return orders.filter(order => positiveId(order?.id) && isTestOrder(order))
  }
  // Moves the order one step. Returns the order unchanged when there is no next step.
  const advance = async order => {
    const step = nextTestOrderStep(order)
    if (!step || !positiveId(order.id)) return order
    return request(`/orders/${Number(order.id)}`, { method: 'PUT', body: { status: step.nextStatus } })
  }
  return { listMenu, place, list: listOrders, advance }
}
