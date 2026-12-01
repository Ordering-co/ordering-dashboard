import { expect, test } from '@playwright/test'

const API = '/fixture-api/v1/en/brand-fixture'
const ROOT = '/stores/products/synthetic-kitchen'
const user = { id: 999999, name: 'Synthetic', lastname: 'Operator', email: 'operator@example.invalid', level: 0, enabled: true }
const language = { id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }

const PRODUCT = {
  id: 501,
  name: 'Synthetic Dish',
  price: 12.5,
  description: 'An invented dish for a fixture.',
  enabled: true,
  category_id: 401,
  business_id: 1,
  images: null,
  sku: 'SYN-501',
  quantity: 10,
  inventoried: false,
  in_offer: false,
  offer_price: null,
  cost_price: 6,
  featured: false,
  upselling: false,
  extras: [],
  gallery: [],
  tags: [],
  ingredients: [{ id: 801, name: 'Tomato' }, { id: 802, name: 'Basil leaf' }],
  metafields: [],
  duration: 15,
  type: 'product'
}
const SERVICE = { ...PRODUCT, id: 502, name: 'Synthetic Haircut', type: 'service', duration: 30 }
const CATEGORY = { id: 401, name: 'Synthetic Category', enabled: true, rank: 1, products: [PRODUCT, SERVICE], subcategories: [] }
const BUSINESS = {
  id: 1,
  name: 'Synthetic Kitchen',
  slug: 'synthetic-kitchen',
  email: 'store@example.invalid',
  enabled: true,
  city_id: 1,
  address: '1 Example Street',
  location: { lat: 0, lng: 0 },
  timezone: 'UTC',
  ribbon: null,
  logo: null,
  header: null,
  types: [{ id: 1, name: 'Restaurant' }],
  delivery_time: '30min',
  pickup_time: '15min',
  featured: false,
  food: true,
  use_business_schedule: false,
  schedule: [],
  owners: [],
  categories: [CATEGORY]
}
const TAGS = [
  { id: 701, name: 'Spicy', image: null },
  { id: 702, name: 'Vegetarian', image: null },
  { id: 703, name: 'Gluten free with a long label name', image: null }
]

const envelope = result => ({
  error: false,
  result,
  pagination: { current_page: 1, page_size: 10, total_pages: 1, total: Array.isArray(result) ? result.length : 0, from: 1, to: Array.isArray(result) ? result.length : 0 }
})

// Synthetic catalog and shell data. Other fixture reads return an empty list.
const READS = new Map([
  ['/users/me', user],
  ['/validationfields', []],
  ['/languages', [language]],
  ['/translations', {}],
  ['/current', { code: 'brand-fixture', name: 'Synthetic test tenant', status: 'active' }],
  ['/current/support', {}],
  ['/google_actions/status', {}],
  ['/configs', {}],
  ['/order_options', { carts: [] }],
  ['/billing/subscriptions', []],
  ['/billing/subscriptions/upgrade-offer', null],
  ['/sites', []],
  ['/builder/apps', []],
  ['/plugins', []],
  ['/plugins/key/braintree', null],
  ['/ai/agents', []],
  ['/orders', []],
  ['/controls/orders', {}],
  [`/users/${user.id}`, user],
  ['/business', [BUSINESS]],
  ['/backoffice/businesses', [BUSINESS]],
  ['/business/synthetic-kitchen', BUSINESS],
  ['/business/1/categories', [CATEGORY]],
  ['/business/1/categories/401/products', [PRODUCT, SERVICE]],
  ['/business/1/categories/401/products/501', PRODUCT],
  ['/business/1/categories/401/products/502', SERVICE],
  ['/business/1/products', [PRODUCT, SERVICE]],
  ['/tags', TAGS],
  ['/business_types', []],
  ['/countries', []],
  ['/offers', []],
  ['/paymethods', []],
  ['/config_categories', []]
])

function professionalsPage (searchParams) {
  const page = Number(searchParams.get('page')) || 1
  const pageSize = Number(searchParams.get('page_size')) || 10
  const total = 76
  const start = (page - 1) * pageSize
  const to = Math.min(start + pageSize, total)
  const users = Array.from({ length: to - start }, (_, index) => ({
    id: 900 + start + index,
    name: `Professional ${start + index + 1}`,
    lastname: 'Fixture',
    level: 8,
    enabled: true
  }))
  return {
    ...envelope(users),
    pagination: { current_page: page, page_size: pageSize, total_pages: Math.ceil(total / pageSize), total, from: start + 1, to }
  }
}

async function install ({ context, baseURL }) {
  const origin = new URL(baseURL).origin
  await context.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin !== origin || request.method() !== 'GET') return route.abort('blockedbyclient')
    if (!url.pathname.startsWith(`${API}/`)) return route.continue()

    const path = url.pathname.slice(API.length)
    const json = path === '/users' ? professionalsPage(url.searchParams) : envelope(READS.get(path) ?? [])
    return route.fulfill({ json })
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
  }, { language, user, origin })
}

const editorUrl = (product, section) => `${ROOT}?category=401&product=${product}&section=${section}`

async function clickSheetScrim (sheet, width) {
  const scrim = sheet.locator('..').locator('> .odc-overlay-backdrop')
  await expect(scrim).toBeVisible()
  if (width === 390) {
    // The full-width phone sheet covers the scrim. Exercise its click handler directly.
    await scrim.dispatchEvent('click')
  } else {
    const box = await sheet.boundingBox()
    await scrim.click({ position: { x: box.x / 2, y: box.height / 2 } })
  }
}

const drafts = [
  { editor: 'new product', url: ROOT, trigger: 'Add product', field: /^Product name/ },
  { editor: 'category', url: ROOT, trigger: 'Edit Synthetic Category', field: /^Category name/ },
  { editor: 'label', url: `${editorUrl(501, 'product_details')}&tab=labels`, trigger: 'Spicy', field: /^Name/ }
]

for (const width of [1440, 390]) {
  test.describe(`product catalog at ${width}px`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 }, hasTouch: width === 390, reducedMotion: 'reduce', actionTimeout: 10000 })
    test.beforeEach(async ({ context, baseURL }) => install({ context, baseURL }))

    for (const { editor, url, trigger, field } of drafts) {
      test(`${editor} draft survives a scrim click`, async ({ page }) => {
        await page.goto(url, { waitUntil: 'domcontentloaded' })
        const opener = editor === 'label'
          ? page.getByText(trigger, { exact: true })
          : page.getByRole('button', { name: trigger, exact: true })
        await opener.click()
        const sheet = page.locator('.odc-sheet')
        const name = sheet.getByRole('textbox', { name: field })
        await name.fill('Unsaved draft name')
        await clickSheetScrim(sheet, width)
        await expect(sheet).toBeVisible()
        await expect(name).toHaveValue('Unsaved draft name')
        await name.fill('Still editing')
        await expect(name).toHaveValue('Still editing')
        await sheet.getByRole('button', { name: 'Close', exact: true }).first().click()
        await expect(sheet).toBeHidden()
      })
    }

    test('professionals jump directly to a distant page at the chosen page size', async ({ page }) => {
      await page.goto(editorUrl(502, 'professionals'), { waitUntil: 'domcontentloaded' })
      const pagination = page.locator('#product_details').getByRole('navigation', { name: 'Pagination' })
      await pagination.getByRole('button', { name: /Items per page/ }).click()
      await page.getByRole('menuitemradio', { name: '25', exact: true }).click()
      await expect(pagination).toContainText('25 of 76')

      const input = pagination.getByRole('textbox', { name: 'Page', exact: true })
      await input.fill('4')
      await Promise.all([
        page.waitForRequest(request => {
          const target = new URL(request.url())
          return target.pathname === `${API}/users` && target.searchParams.get('page') === '4' && target.searchParams.get('page_size') === '25'
        }, { timeout: 10000 }),
        input.press('Enter')
      ])
      await expect(pagination).toContainText('76–76 of 76')
      await expect(page.locator('#product_details').getByText('Professional 76', { exact: true })).toBeVisible()
    })

    test('ingredient rows show keyboard focus and keep their actionable height', async ({ page }) => {
      await page.goto(editorUrl(501, 'ingredients'), { waitUntil: 'domcontentloaded' })
      const section = page.locator('.odc-ping')
      const row = section.getByRole('button', { name: 'Tomato', exact: true })
      await section.getByRole('button', { name: 'Add ingredient' }).first().focus()
      await page.keyboard.press('Tab')
      await expect(row).toBeFocused()
      const metrics = await row.evaluate(node => {
        const { x, y, width, height } = node.getBoundingClientRect()
        const style = getComputedStyle(node)
        const hit = offset => node.contains(document.elementFromPoint(x + width / 2, y + height / 2 + offset))
        return {
          height,
          outlineStyle: style.outlineStyle,
          outlineWidth: parseFloat(style.outlineWidth),
          outlineOffset: parseFloat(style.outlineOffset),
          focusVisible: node.matches(':focus-visible'),
          actionable: hit(-21) && hit(21)
        }
      })
      expect(metrics.focusVisible).toBe(true)
      expect(metrics.outlineStyle).toBe('solid')
      expect(metrics.outlineWidth).toBeGreaterThan(0)
      expect(metrics.outlineOffset + metrics.outlineWidth).toBeLessThanOrEqual(0)
      expect(metrics.height).toBeGreaterThanOrEqual(width === 390 ? 44 : 24)
      if (width === 390) expect(metrics.actionable).toBe(true)

      await row.press('Enter')
      await expect(page.locator('.odc-pingd').getByRole('textbox', { name: 'Name', exact: true })).toHaveValue('Tomato')
      await expect(page).toHaveURL(/[?&]ingredient=801(?:&|$)/)
    })
  })
}
