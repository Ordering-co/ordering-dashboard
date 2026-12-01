import { mkdirSync } from 'node:fs'

import { expect, installAppNetworkBoundary, installSyntheticSession, test } from './brand-system-app/fixtures'

// browser check of the Builder's Pages and Navigation tabs of a Full Website, at 1440 and 390 px.
// The app runs on a synthetic session (brand-system-app/fixtures: the local dev server of
// the checkout) and every call to the API is answered here against CONTRACT-1766: nothing real is written. A write the
// mocks don't know is refused and recorded, and each test asserts there were none.
// BUILDER_SHOTS_DIR=<dir> saves one screenshot per tab and width into it.

const API = '/fixture-api/v1/en/brand-fixture'
const SITE = 45
const SHOTS = process.env.BUILDER_SHOTS_DIR

const ok = (result, extra = {}) => ({ json: { error: false, result, ...extra } })
const refuse = (status, codes, extra = {}) => ({ status, json: { error: true, result: codes, error_codes: codes, ...extra } })

const LANGUAGES = [
  { id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false },
  { id: 2, code: 'es', name: 'Spanish', default: false, enabled: true, rtl: false }
]

const stub = (id, slug, name, extra = {}) => ({ id, site_id: SITE, slug, name, enabled: true, public: true, ...extra })
const KITCHEN = {
  ...stub(7, 'our-kitchen', 'Our kitchen', { seo_title: 'Kitchen | Luna', seo_description: 'Meet our kitchen', seo_image: null }),
  sections: [
    { id: 'intro', type: 'rich_text', order: 0, visible: true, settings: { image: 'https://assets.example/kitchen.jpg' } },
    { id: 'order', type: 'order_cta', order: 1, visible: true, settings: {} }
  ],
  translations: {
    en: { name: 'Our kitchen', section_texts: { intro: { title: 'Our kitchen', body: 'Fresh every day.' }, order: { label: 'Order now' } } },
    es: { name: 'Nuestra cocina', section_texts: { intro: { title: 'Nuestra cocina', body: 'Fresco cada día.' }, order: { label: 'Pedir ahora' } } }
  }
}
// The list is paged: the API answers PAGE_SIZE at a time and says how many pages there are
const PAGE_SIZE = 2
const BASE_PAGES = [stub(1, 'our-story', 'Our Story'), stub(2, 'contact-us', 'Contact Us'), stub(3, 'privacy', 'Privacy', { enabled: false })]

const SCHEMA = {
  pages: {
    landing: {
      sections: {
        $type: 'sections',
        $value: [{ key: 'hero' }, { key: 'menu' }, { key: 'about' }],
        $extensions: {
          'co.ordering.editor': {
            options: [
              { value: 'hero', label: { key: 'BUILDER_THEME_PAGE_SECTION_LANDING_HERO', default: 'Hero' } },
              { value: 'menu', label: { key: 'BUILDER_THEME_PAGE_SECTION_LANDING_MENU', default: 'The menu' } },
              { value: 'about', label: { key: 'BUILDER_THEME_PAGE_SECTION_LANDING_ABOUT', default: 'Our story' } }
            ]
          }
        }
      }
    }
  }
}

/**
 * Answers the API of one Full Website. `writes` records what the app sends (method, path, body); `refuseNext` makes the next
 * write to a path suffix fail with the given status and codes.
 */
async function installApi (page, { experience = 'full_website', pages = BASE_PAGES, navigation, refuse: refusals = {} } = {}) {
  const store = { pages: [...pages], product: { id: SITE, name: 'Burger Town website', product_type: 'marketplace_website', product_status: 'active', settings: { experience, ...(navigation ? { navigation } : {}) } } }
  const writes = []
  const stray = []
  const unhandled = []
  await page.route(url => url.pathname.startsWith('/fixture-api/'), async (route) => {
    const request = route.request()
    const method = request.method()
    const path = new URL(request.url()).pathname.slice(API.length)
    const url = new URL(request.url())
    const body = method === 'GET' || method === 'DELETE' ? null : request.postDataJSON()
    const record = () => writes.push({ method, path, body })
    const refusal = Object.entries(refusals).find(([key]) => key.startsWith(`${method} `) && path.endsWith(key.slice(method.length + 1)))
    if (method !== 'GET' && refusal) {
      record()
      return route.fulfill(refuse(...refusal[1]))
    }
    const pageRoute = path.match(/^\/sites\/45\/pages(?:\/(\d+))?$/)
    if (path === '/languages' && method === 'GET') return route.fulfill(ok(LANGUAGES))
    if (/\/builder\/products\/45$/.test(path)) {
      if (method === 'GET') return route.fulfill(ok(store.product))
      if (method === 'PUT') {
        record()
        const settings = { ...store.product.settings }
        Object.entries(body.settings || {}).forEach(([key, value]) => { if (value === null) delete settings[key]; else settings[key] = value })
        store.product = { ...store.product, name: body.name ?? store.product.name, settings }
        return route.fulfill(ok(store.product))
      }
    }
    if (/\/builder\/products\/45\/theme\/schema$/.test(path) && method === 'GET') return route.fulfill(ok({ schema: SCHEMA }))
    if (pageRoute && !pageRoute[1]) {
      if (method === 'GET') {
        const number = Number(url.searchParams.get('page') || 1)
        const slice = store.pages.slice((number - 1) * PAGE_SIZE, number * PAGE_SIZE)
        return route.fulfill(ok(slice, { pagination: { current_page: number, page_size: PAGE_SIZE, total_pages: Math.max(1, Math.ceil(store.pages.length / PAGE_SIZE)), total: store.pages.length } }))
      }
      if (method === 'POST') {
        record()
        const created = { id: 99, site_id: SITE, enabled: true, public: true, ...body }
        store.pages.push(created)
        return route.fulfill(ok(created))
      }
    }
    if (pageRoute?.[1]) {
      const id = Number(pageRoute[1])
      const current = id === KITCHEN.id ? KITCHEN : store.pages.find(item => item.id === id)
      if (method === 'GET' && current) return route.fulfill(ok(current))
      if (method === 'PUT') {
        record()
        return route.fulfill(ok({ ...current, ...body }))
      }
      if (method === 'DELETE') {
        record()
        return route.fulfill(ok(null))
      }
    }
    if (method !== 'GET') {
      stray.push(`${method} ${path}`)
      return route.fulfill(refuse(405, ['fixture.write_refused']))
    }
    unhandled.push(`${method} ${path}`)
    return route.fallback()
  })
  return { store, writes, stray, unhandled }
}

async function open (page, context, { tab, ...options } = {}) {
  await installSyntheticSession(context, { authenticated: true })
  await installAppNetworkBoundary(context, { paths: [`/builder/${SITE}`] })
  const api = await installApi(page, options)
  const problems = []
  page.on('pageerror', error => problems.push(error.message))
  page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource|^\[vite\]/.test(message.text())) problems.push(message.text()) })
  await page.goto(`/builder/${SITE}${tab ? `?tab=${tab}` : ''}`)
  return { ...api, problems }
}

async function expectSound (page, api, scene) {
  expect(api.stray, `${scene}: writes the mocks don't know`).toEqual([])
  expect(api.problems, `${scene}: page errors`).toEqual([])
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, `${scene}: horizontal overflow`).toBeLessThanOrEqual(0)
}

async function shoot (page, name, width) {
  if (!SHOTS) return
  mkdirSync(SHOTS, { recursive: true })
  // The viewport grows to the page, so the sticky save bar and the sidebar stay where a long window would show them
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  await page.setViewportSize({ width, height: Math.min(height, 3000) })
  await page.screenshot({ path: `${SHOTS}/${name}-${width}.png` })
  await page.setViewportSize({ width, height: 900 })
}

const field = (page, name) => page.getByRole('textbox', { name: new RegExp(`^${name}`) })

async function addSection (page, name) {
  await page.getByRole('button', { name: 'Add section' }).click()
  await page.getByRole('menuitem', { name }).click()
  return page.getByRole('group', { name })
}

async function choose (page, scope, combobox, option) {
  await scope.getByRole('combobox', { name: combobox }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

const region = (page, name) => page.getByRole('region', { name })

async function addLink (page, list, { type, target, label, url, es }) {
  await region(page, list).getByRole('button', { name: 'Add link' }).click()
  // A new link is the last of its list; its group is renamed once it has a text, so it is not found by name
  const group = region(page, list).getByRole('listitem').last().getByRole('group')
  if (type) await choose(page, group, /^Goes to/, type)
  if (target) await choose(page, group, /^(Page|Section|Opens)/, target)
  if (url) await group.getByRole('textbox', { name: /^Address/ }).fill(url)
  await group.getByRole('textbox', { name: /^Text in English/ }).fill(label)
  if (es) await group.getByRole('textbox', { name: /^Text in Spanish/ }).fill(es)
  // Closing the row leaves the next new one alone on screen
  await region(page, list).getByRole('button', { name: new RegExp(`^${label}`) }).click()
}

for (const width of [1440, 390]) {
  test.describe(`Builder Pages and Navigation at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } })

    test('the tabs sit after Website settings, and Pages lists every page of a paged answer', async ({ page, context }) => {
      const api = await open(page, context)
      const tabs = page.getByRole('tablist')
      await expect(tabs.getByRole('tab')).toHaveText(['General', 'Website settings', 'Pages', 'Navigation', 'Theme'])
      await tabs.getByRole('tab', { name: 'Pages' }).click()
      const rows = page.getByRole('list', { name: 'Pages' }).getByRole('listitem')
      await expect(rows).toHaveCount(3)
      await expect(rows.nth(0)).toContainText('Our Story')
      await expect(rows.nth(0)).toContainText('/page/our-story')
      // The third page only comes in the second page of the answer
      await expect(rows.nth(2)).toContainText('Privacy')
      await expect(rows.nth(2)).toContainText('Off')
      expect(api.writes).toEqual([])
      await expectSound(page, api, 'pages list')
    })

    test('creates Our kitchen with SEO, two languages and two sections: the contract body, and nothing else is written', async ({ page, context }) => {
      const api = await open(page, context, { tab: 'pages', pages: [] })
      await page.getByRole('button', { name: 'Create your first page' }).click()
      await field(page, 'Page name').fill('Our kitchen')
      // The address follows the name until it is edited
      await expect(field(page, 'Address')).toHaveValue('our-kitchen')
      await field(page, 'Search title').fill('Kitchen | Luna')
      await field(page, 'Search description').fill('Meet our kitchen')

      const intro = await addSection(page, 'Text and image')
      await intro.getByRole('textbox', { name: /^Title/ }).fill('Our kitchen')
      await intro.getByRole('textbox', { name: /^Text/ }).fill('Fresh every day.')
      await intro.getByRole('textbox', { name: /^Image link/ }).fill('https://assets.example/kitchen.jpg')
      const order = await addSection(page, 'Order button')
      await order.getByRole('textbox', { name: /^Button text/ }).fill('Order now')

      await choose(page, page, /^Language of the texts/, 'Spanish')
      await expect(page.getByText('Anything you leave empty shows in English, the default language.')).toBeVisible()
      await field(page, 'Page name').fill('Nuestra cocina')
      await page.getByRole('group', { name: 'Text and image' }).getByRole('textbox', { name: /^Title/ }).fill('Nuestra cocina')
      await page.getByRole('group', { name: 'Text and image' }).getByRole('textbox', { name: /^Text/ }).fill('Fresco cada día.')
      await page.getByRole('group', { name: 'Order button' }).getByRole('textbox', { name: /^Button text/ }).fill('Pedir ahora')
      await shoot(page, 'pages-editor', width)

      await page.getByRole('button', { name: 'Create page' }).click()
      await expect(page.getByText('Page created')).toBeVisible()
      expect(api.writes).toEqual([{
        method: 'POST',
        path: `/sites/${SITE}/pages`,
        body: {
          slug: 'our-kitchen',
          name: 'Our kitchen',
          seo_title: 'Kitchen | Luna',
          seo_description: 'Meet our kitchen',
          sections: [
            { id: 'rich_text-1', type: 'rich_text', order: 0, visible: true, settings: { image: 'https://assets.example/kitchen.jpg' } },
            { id: 'order_cta-1', type: 'order_cta', order: 1, visible: true, settings: {} }
          ],
          translations: {
            en: { name: 'Our kitchen', section_texts: { 'rich_text-1': { title: 'Our kitchen', body: 'Fresh every day.' }, 'order_cta-1': { label: 'Order now' } } },
            es: { name: 'Nuestra cocina', section_texts: { 'rich_text-1': { title: 'Nuestra cocina', body: 'Fresco cada día.' }, 'order_cta-1': { label: 'Pedir ahora' } } }
          }
        }
      }])
      // The page is now an existing one: nothing left to save
      await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled()
      await expectSound(page, api, 'create page')
    })

    test('shows slug.unique under the address, keeps what was typed and clears the error when the address changes', async ({ page, context }) => {
      const api = await open(page, context, { tab: 'pages', refuse: { [`POST /sites/${SITE}/pages`]: [400, ['slug.unique']] } })
      await page.getByRole('button', { name: 'New page' }).click()
      await field(page, 'Page name').fill('Our story')
      await page.getByRole('button', { name: 'Create page' }).click()
      const message = 'Another page already uses this address. Choose a different one.'
      await expect(page.getByText(message)).toBeVisible()
      await expect(field(page, 'Address')).toHaveValue('our-story')
      await expect(field(page, 'Address')).toHaveAttribute('aria-invalid', 'true')
      expect(api.writes.map(write => `${write.method} ${write.path}`)).toEqual([`POST /sites/${SITE}/pages`])
      await field(page, 'Address').fill('our-story-2')
      await expect(page.getByText(message)).toHaveCount(0)
      await expectSound(page, api, 'slug.unique')
    })

    test('app is not an address, and an image link that doesn’t load leaves no broken thumbnail', async ({ page, context }) => {
      const api = await open(page, context, { tab: 'pages', pages: [] })
      await page.getByRole('button', { name: 'Create your first page' }).click()
      await field(page, 'Page name').fill('App')
      await expect(page.getByText('The address “app” is kept for the app download. Choose a different one.')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Create page' })).toBeEnabled()
      await page.getByRole('button', { name: 'Create page' }).click()
      expect(api.writes).toEqual([])

      await field(page, 'Page name').fill('Our kitchen')
      const intro = await addSection(page, 'Text and image')
      const link = intro.getByRole('textbox', { name: /^Image link/ })
      await link.fill('https://assets.invalid/kitchen.jpg')
      // The field keeps the width of the form, at 390 px too, and the image that fails to load is not shown
      const box = await link.boundingBox()
      expect(box.width).toBeGreaterThan(width * 0.6)
      await expect(page.locator('.odc-bp-thumb')).toHaveCount(0)
      await expectSound(page, api, 'reserved address')
    })

    test('reordering and turning off a section sends only the sections to PUT', async ({ page, context }) => {
      const api = await open(page, context, { tab: 'pages', pages: [KITCHEN, ...BASE_PAGES] })
      await page.getByRole('button', { name: 'Our kitchen', exact: true }).click()
      await expect(page.getByRole('heading', { level: 2, name: 'Our kitchen' })).toBeVisible()
      await page.getByRole('button', { name: 'Move Order button up' }).click()
      await page.getByRole('switch', { name: 'Show Text and image' }).click()
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await expect(page.getByText('Page saved')).toBeVisible()
      expect(api.writes).toEqual([{
        method: 'PUT',
        path: `/sites/${SITE}/pages/7`,
        body: {
          sections: [
            { id: 'order', type: 'order_cta', order: 0, visible: true, settings: {} },
            { id: 'intro', type: 'rich_text', order: 1, visible: false, settings: { image: 'https://assets.example/kitchen.jpg' } }
          ]
        }
      }])
      await expectSound(page, api, 'edit page')
    })

    test('Navigation: our-kitchen in the header and the footer, an external and a system link, reordered, saved as settings.navigation', async ({ page, context }) => {
      const api = await open(page, context, { tab: 'navigation', pages: [KITCHEN, ...BASE_PAGES] })
      await expect(page.getByText(/This is the default navigation/)).toBeVisible()
      // Start from an empty header, so the links of the contract are the whole header
      for (const name of ['Menu', 'Our Story', 'Contact Us', 'Order now']) {
        await region(page, 'Header').getByRole('button', { name: `Remove ${name}`, exact: true }).click()
      }
      await addLink(page, 'Header', { target: 'Our kitchen', label: 'Kitchen', es: 'Cocina' })
      await addLink(page, 'Header', { type: 'External link', url: 'https://example.com/blog', label: 'Blog' })
      await addLink(page, 'Header', { type: 'Built-in page', target: 'Gift cards', label: 'Gift cards' })
      // Also in the footer, as its own copy
      await region(page, 'Header').getByRole('button', { name: 'Also add Kitchen to the footer' }).click()
      await region(page, 'Header').getByRole('button', { name: 'Move Gift cards up' }).click()
      await shoot(page, 'navigation', width)

      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await expect(page.getByText('Navigation saved')).toBeVisible()
      const [put] = api.writes
      expect(api.writes).toHaveLength(1)
      expect(put.method).toBe('PUT')
      expect(put.path).toMatch(/\/builder\/products\/45$/)
      expect(put.body.name).toBe('Burger Town website')
      expect(Object.keys(put.body.settings)).toEqual(['navigation'])
      expect(put.body.settings.navigation.header).toEqual([
        { type: 'page', target: 'our-kitchen', order: 0, labels: { en: 'Kitchen', es: 'Cocina' } },
        { type: 'system', target: '/gift-cards', order: 1, labels: { en: 'Gift cards' } },
        { type: 'external', target: 'https://example.com/blog', order: 2, labels: { en: 'Blog' } }
      ])
      // The footer keeps the contract's default (with the links the website fills itself) without the pages the site lacks (terms,
      // accessibility), and takes the copy at the end
      const defaults = [['order', '/order', 'Menu'], ['page', 'our-story', 'Our Story'], ['page', 'contact-us', 'Contact Us'], ['order', '/order', 'Order now'], ['page', 'privacy', 'Privacy'], ['system', 'social', 'Social'], ['system', 'app_badges', 'Get the app']]
      expect(put.body.settings.navigation.footer).toEqual([
        ...defaults.map(([type, target, en], order) => ({ type, target, order, labels: { en } })),
        { type: 'page', target: 'our-kitchen', order: 7, labels: { en: 'Kitchen', es: 'Cocina' } }
      ])
      await expectSound(page, api, 'navigation save')
    })

    test('Navigation: use the default sends navigation null', async ({ page, context }) => {
      const saved = { header: [{ type: 'page', target: 'our-kitchen', order: 0, labels: { en: 'Kitchen' } }], footer: [] }
      const api = await open(page, context, { tab: 'navigation', pages: [KITCHEN, ...BASE_PAGES], navigation: saved })
      await expect(page.getByText(/This is the default navigation/)).toHaveCount(0)
      await page.getByRole('button', { name: 'Use default navigation' }).click()
      await page.getByRole('alertdialog', { name: 'Use the default navigation?' }).getByRole('button', { name: 'Use default navigation' }).click()
      await expect(page.getByText('The website uses the default navigation')).toBeVisible()
      expect(api.writes).toHaveLength(1)
      expect(api.writes[0].body).toEqual({ name: 'Burger Town website', settings: { navigation: null } })
      await expectSound(page, api, 'navigation default')
    })

    test('Navigation: settings.invalid is shown on the tab and the changes stay', async ({ page, context }) => {
      const api = await open(page, context, {
        tab: 'navigation',
        pages: [KITCHEN, ...BASE_PAGES],
        refuse: { 'PUT /builder/products/45': [400, ['settings.invalid'], { errors: [{ path: 'site.navigation', code: 'navigation.invalid' }] }] }
      })
      await region(page, 'Header').getByRole('button', { name: 'Remove Contact Us' }).click()
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await expect(page.getByRole('alert')).toHaveText('The navigation isn’t valid. Check that every link has a target and text in the default language.')
      await expect(region(page, 'Header').getByRole('listitem')).toHaveCount(3)
      expect(api.writes).toHaveLength(1)
      await expectSound(page, api, 'settings.invalid')
    })

    test('a site that is not a Full Website has neither tab', async ({ page, context }) => {
      const api = await open(page, context, { experience: 'ordering_only' })
      const tabs = page.getByRole('tablist')
      await expect(tabs.getByRole('tab')).toHaveText(['General', 'Website settings', 'Theme'])
      await expect(page.getByRole('tab', { name: 'Pages' })).toHaveCount(0)
      await expect(page.getByRole('tab', { name: 'Navigation' })).toHaveCount(0)
      await expectSound(page, api, 'ordering_only')
    })
  })
}
