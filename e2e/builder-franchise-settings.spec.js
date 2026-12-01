import { mkdirSync, readFileSync } from 'node:fs'

import { APP_ORIGIN, expect as baseExpect, installAppNetworkBoundary, installSyntheticSession, test } from './brand-system-app/fixtures'

// browser check of the franchise settings in the Builder (Website settings, Screen designs) and of «Online ordering»
// in a store's Information. The app runs on a synthetic session against the dev server of the checkout;
// the API is answered here and every write is refused and recorded. The schema is the website's (FRANCHISE_SCHEMA, a path to its
// product.schema.json 1.26.0 or later); without it the Builder checks are skipped. BUILDER_SHOTS_DIR=<dir> saves one screenshot per
// scene and color scheme.

const expect = baseExpect.configure({ timeout: 30000 })

// /builder and /stores are not dark routes (src/brand/darkRoutes.json) and dashboard_dark_mode is off: both render light whatever
// the system scheme, so a dark run would only repeat the light one. Add 'dark' here when these routes follow the dark mode.
const SCHEMES = ['light']

const API = '/fixture-api/v1/en/brand-fixture'
const SITE = 45
const FRANCHISE = 58
const MAIN = 2041
const SHOTS = process.env.BUILDER_SHOTS_DIR
const SHOTS_SUFFIX = process.env.BUILDER_SHOTS_SUFFIX ?? ''
// the viewport width: 1440 by default; BUILDER_WIDTH=390 runs the same scenes on a phone
const WIDTH = Number(process.env.BUILDER_WIDTH ?? 1440)
const SCHEMA_PATH = process.env.FRANCHISE_SCHEMA
const SCHEMA = SCHEMA_PATH ? JSON.parse(readFileSync(SCHEMA_PATH, 'utf8')) : null

const ok = (result, extra = {}) => ({ json: { error: false, result, ...extra } })
const page = (items, total = items.length) => ok(items, { pagination: { current_page: 1, page_size: 25, total_pages: Math.max(1, Math.ceil(total / 25)), total } })

const storeRow = (id, name) => ({ id, name, slug: `warren-${id}`, logo: null, enabled: true })

/** The project's API for one Builder website: `scope` is franchise, single_store or marketplace; `stores` how many the franchise has. */
async function installBuilderApi (pw, { scope = 'franchise', experience = 'ordering_only', settings = {}, stores = 4, matching = { strategy: 'shared_menu', issues: 0 } } = {}) {
  const product = {
    id: SITE,
    name: 'Warren Pizza website',
    product_type: 'marketplace_website',
    product_status: 'active',
    franchise_id: scope === 'franchise' ? FRANCHISE : null,
    business_id: scope === 'single_store' ? MAIN : null,
    settings: { experience, ...settings }
  }
  const writes = []
  const unknown = []
  const matchingReads = [] // what the Builder asks of the franchise's item matching
  let matchingFailed = 0
  const rows = Array.from({ length: Math.min(stores, 25) }, (_, index) => storeRow(MAIN + index, `Warren – Store ${index + 1}`))
  await pw.route(url => url.pathname.startsWith('/fixture-api/'), async (route) => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    const path = url.pathname.slice(API.length)
    if (method !== 'GET' && !/\/resolve$/.test(path)) {
      writes.push({ method, path, body: request.postData() })
      return route.fulfill({ status: 405, json: { error: true, result: ['fixture.write_refused'], error_codes: ['fixture.write_refused'] } })
    }
    if (path === '/languages') return route.fulfill(ok([{ id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }]))
    if (path === `/dashboard/builder/products/${SITE}`) return route.fulfill(ok(product))
    if (path === `/dashboard/builder/products/${SITE}/theme/schema`) return route.fulfill(ok({ schema: SCHEMA, format: SCHEMA?.format ?? null }))
    if (path === `/dashboard/builder/products/${SITE}/themes`) return route.fulfill(page([{ id: 7, version: 2, name: 'Warren theme', status: 'active', active: true, has_draft: false }]))
    if (path === `/dashboard/builder/products/${SITE}/themes/7`) return route.fulfill(ok({ id: 7, version: 2, name: 'Warren theme', active: true, values: {}, draft_values: null }))
    if (/\/resolve$/.test(path)) return route.fulfill(ok({ resolved: {}, sources: {}, aliases: {} }))
    if (path === '/dashboard/businesses') return route.fulfill(page(rows, stores))
    if (/^\/dashboard\/businesses\/\d+$/.test(path)) return route.fulfill(ok(storeRow(Number(path.split('/').pop()), 'Warren – Hoover Rd')))
    if (path === '/dashboard/franchises') return route.fulfill(page([{ id: FRANCHISE, name: 'Warren Pizza', enabled: true }]))
    if (/^\/dashboard\/franchises\/\d+$/.test(path)) return route.fulfill(ok({ id: FRANCHISE, name: 'Warren Pizza', enabled: true }))
    if (path === `/sites/${SITE}/pages`) return route.fulfill(page([]))
    // the franchise's item matching (`GET franchises/{id}`, then its keys with a problem as a page of one: the total is the count)
    if (path === `/franchises/${FRANCHISE}`) {
      matchingReads.push(`${method} ${path}`)
      // `failFirst`: how many of the first reads are refused (the notice then offers Retry)
      if (matchingFailed < (matching.failFirst ?? 0)) {
        matchingFailed += 1
        return route.fulfill({ status: 500, json: { error: true, result: ['franchise.error'], error_codes: ['franchise.error'] } })
      }
      return route.fulfill(ok({ id: FRANCHISE, name: 'Warren Pizza', product_matching: matching.strategy }))
    }
    if (path === `/franchises/${FRANCHISE}/catalog-keys`) {
      matchingReads.push(`${method} ${path}?${url.searchParams.toString()}`)
      return route.fulfill(page([], matching.issues))
    }
    // what the Item matching tab asks when the notice's link is followed (its list, the brand's stores and the items to compare)
    if (path === '/franchises') return route.fulfill(page([{ id: FRANCHISE, name: 'Warren Pizza', enabled: true }]))
    if (path === '/backoffice/businesses') return route.fulfill(page(rows, stores))
    if (path === `/franchises/${FRANCHISE}/catalog-coverage`) return route.fulfill(page([]))
    unknown.push(`${method} ${path}`)
    return route.fallback()
  })
  return { writes, unknown, matchingReads }
}

async function open (pw, context, { tab, scheme, api: apiOptions, query = '', user }) {
  await installSyntheticSession(context, { authenticated: true })
  if (user) await context.addInitScript((value) => localStorage.setItem('user', JSON.stringify(value)), user)
  await installAppNetworkBoundary(context, { paths: [`/builder/${SITE}`, '/stores/brand'] })
  const api = await installBuilderApi(pw, apiOptions)
  const problems = []
  pw.on('pageerror', error => problems.push(error.message))
  // The key warnings of the Landing and OrderDetails drawings were there before (main has them too): not this check's
  const known = (text) => /^Warning: (Encountered two children with the same key|Each child in a list)/.test(text) && /at (Landing|OrderDetails) \(/.test(text)
  pw.on('console', message => { if (message.type() === 'error' && !/Failed to load resource|^\[vite\]/.test(message.text()) && !known(message.text())) problems.push(message.text()) })
  await pw.emulateMedia({ colorScheme: scheme })
  await pw.setViewportSize({ width: WIDTH, height: WIDTH >= 1000 ? 900 : 844 })
  await pw.goto(`${APP_ORIGIN}/builder/${SITE}?tab=${tab}${query}`)
  return { api, problems }
}

async function shoot (pw, name) {
  if (!SHOTS) return
  mkdirSync(SHOTS, { recursive: true })
  await pw.screenshot({ path: `${SHOTS}/${name}${SHOTS_SUFFIX}.png`, fullPage: true })
}

async function expectSound (pw, scene, { api, problems }) {
  expect(api.writes.map(w => `${w.method} ${w.path}`), `${scene}: writes`).toEqual([])
  expect(problems, `${scene}: page errors`).toEqual([])
  const overflow = await pw.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, `${scene}: horizontal overflow`).toBeLessThanOrEqual(0)
}

const franchiseGroup = (pw) => pw.getByRole('heading', { name: 'Franchise settings' })

for (const scheme of SCHEMES) {
  test.describe(`Builder franchise settings (${scheme})`, () => {
    test.skip(!SCHEMA, 'FRANCHISE_SCHEMA is not set')

    test('Website settings of a franchise: store choice, brand content, main store with Browse menu first, and its inline error', async ({ page: pw, context }) => {
      const run = await open(pw, context, { tab: 'site', scheme, api: { scope: 'franchise', experience: 'ordering_only', stores: 4 } })
      await expect(franchiseGroup(pw)).toBeVisible()
      await expect(pw.getByText('Choose store first')).toBeVisible()
      await expect(pw.getByText('Browse menu first')).toBeVisible()
      for (const name of ['Brand logo', 'Brand cover', 'Brand headline', 'Brand story']) await expect(pw.getByText(name, { exact: true }).first()).toBeVisible()
      await expect(pw.getByText(/until you add your own/).first()).toBeVisible()
      // Ordering Only and store first: no main store
      await expect(pw.getByText('Main store', { exact: true })).toHaveCount(0)
      await shoot(pw, `site-franchise-store-first-${scheme}`)
      await pw.getByText('Browse menu first').click()
      await expect(pw.getByText('Main store', { exact: true }).first()).toBeVisible()
      await pw.getByRole('button', { name: 'Save' }).click()
      await expect(pw.getByText('Choose the main store: customers browse its menu first.')).toBeVisible()
      await shoot(pw, `site-franchise-menu-first-error-${scheme}`)
      expect(run.api.writes, 'menu first without a main store sends nothing').toEqual([])
      await expectSound(pw, 'franchise', run)
    })

    test('Full Website shows the main store; one and zero stores have their notices', async ({ page: pw, context }) => {
      const run = await open(pw, context, { tab: 'site', scheme, api: { scope: 'franchise', experience: 'full_website', stores: 1, settings: { main_store: MAIN } } })
      await expect(franchiseGroup(pw)).toBeVisible()
      await expect(pw.getByText('Main store', { exact: true }).first()).toBeVisible()
      await expect(pw.getByText(/With one store, customers go straight to its menu/)).toBeVisible()
      await expect(pw.getByPlaceholder('Using Warren – Store 1 (main store) until you add your own').first()).toBeVisible()
      await shoot(pw, `site-franchise-one-store-${scheme}`)
      await expectSound(pw, 'one store', run)
    })

    test('a franchise with no stores warns', async ({ page: pw, context }) => {
      const run = await open(pw, context, { tab: 'site', scheme, api: { scope: 'franchise', stores: 0 } })
      await expect(pw.getByText(/This franchise has no stores yet/)).toBeVisible()
      await expectSound(pw, 'zero stores', run)
    })

    for (const scope of ['marketplace', 'single_store']) {
      test(`Website settings of a ${scope} site have no franchise settings`, async ({ page: pw, context }) => {
        const run = await open(pw, context, { tab: 'site', scheme, api: { scope } })
        await expect(pw.getByText('Website type').first()).toBeVisible()
        await expect(franchiseGroup(pw)).toHaveCount(0)
        await expect(pw.getByText('Choose store first')).toHaveCount(0)
        await shoot(pw, `site-${scope}-${scheme}`)
        await expectSound(pw, scope, run)
      })
    }

    for (const [stores, recommended, other] of [[4, 'Store cards', 'Nearest store, with Change store'], [49, 'Nearest store, with Change store', 'Store cards']]) {
      test(`Screen designs with ${stores} stores recommend ${recommended} and keep the saved layout`, async ({ page: pw, context }) => {
        const run = await open(pw, context, { tab: 'theme', scheme, query: '&theme=7&section=screens', api: { scope: 'franchise', experience: 'full_website', stores, settings: { main_store: MAIN } } })
        await expect(pw.getByText('Store selector').first()).toBeVisible()
        await expect(pw.getByText(`You have ${stores} stores: we recommend ${recommended}.`)).toBeVisible()
        const card = (name) => pw.getByRole('radio', { name: new RegExp(name.replace(/[()]/g, '\\$&')) })
        await expect(card(recommended)).toContainText('Recommended')
        await expect(card(other)).not.toContainText('Recommended')
        // The saved value (the schema's default, Store cards) stays the chosen one whatever is recommended
        await expect(card('Store cards')).toBeChecked()
        // Every option of both rows has its drawing
        const empty = await pw.evaluate(() => [...document.querySelectorAll('[role="radio"]')]
          .filter(item => /Brand with store finder|Your store first|Store cards|Nearest store|Step by step|List and map/.test(item.textContent))
          .filter(item => !item.querySelector('svg')).map(item => item.textContent))
        expect(empty, 'options without a drawing').toEqual([])
        // The section scrolls inside its own pane: the shot shows the store selector's row
        await pw.getByText(`You have ${stores} stores`).scrollIntoViewIfNeeded()
        await shoot(pw, `screens-${stores}-stores-${scheme}`)
        await expectSound(pw, `screens ${stores}`, run)
      })
    }
  })
}

// ---- what the franchise's item matching says, under «Browse menu first» ---------------------------------------------

const MATCHING_LINK = `/stores/brand?id=${FRANCHISE}&tab=item_matching`
const matchingLink = (pw) => pw.getByRole('link', { name: /Item matching|Review/ })

for (const scheme of SCHEMES) {
  test.describe(`Website settings: item matching of the franchise (${scheme})`, () => {
    test.skip(!SCHEMA, 'FRANCHISE_SCHEMA is not set')

    test('keys with problems: a warning with the count and a link that opens the Item matching tab', async ({ page: pw, context }) => {
      const run = await open(pw, context, { tab: 'site', scheme, api: { scope: 'franchise', stores: 4, matching: { strategy: 'franchise_key', issues: 12 } } })
      await pw.getByText('Browse menu first').click()
      await expect(pw.getByText(/12 store items/)).toBeVisible()
      await expect(matchingLink(pw)).toHaveAttribute('href', MATCHING_LINK)
      expect(run.api.matchingReads, 'the strategy, then the keys with a problem as a page of one').toEqual([
        `GET /franchises/${FRANCHISE}`,
        `GET /franchises/${FRANCHISE}/catalog-keys?status=issues&strategy=franchise_key&page=1&page_size=1`
      ])
      await shoot(pw, `site-matching-issues-${scheme}`)
      await expectSound(pw, 'matching issues', run)
    })

    test('one item says it in the singular', async ({ page: pw, context }) => {
      const run = await open(pw, context, { tab: 'site', scheme, api: { scope: 'franchise', stores: 4, matching: { strategy: 'sku', issues: 1 } } })
      await pw.getByText('Browse menu first').click()
      await expect(pw.getByText(/1 store item /)).toBeVisible()
      await expect(matchingLink(pw)).toHaveAttribute('href', MATCHING_LINK)
      await expectSound(pw, 'matching one', run)
    })

    test('shared menu: no count, only how it works and the link to choose another way', async ({ page: pw, context }) => {
      const run = await open(pw, context, { tab: 'site', scheme, api: { scope: 'franchise', stores: 4, matching: { strategy: 'shared_menu', issues: 0 } } })
      await pw.getByText('Browse menu first').click()
      await expect(matchingLink(pw)).toHaveAttribute('href', MATCHING_LINK)
      await expect(pw.getByText(/same shared menu/)).toBeVisible()
      await expect(pw.getByText(/have no key or share one|has no key or shares one/)).toHaveCount(0)
      expect(run.api.matchingReads, 'nothing to audit with a shared menu: only the strategy is read').toEqual([`GET /franchises/${FRANCHISE}`])
      await shoot(pw, `site-matching-shared-menu-${scheme}`)
      await expectSound(pw, 'matching shared menu', run)
    })

    test('no missing or duplicate keys: the notice says so, with «Review coverage», which opens the Item matching tab', async ({ page: pw, context }) => {
      const run = await open(pw, context, { tab: 'site', scheme, api: { scope: 'franchise', stores: 4, matching: { strategy: 'franchise_key', issues: 0 } } })
      await pw.getByText('Browse menu first').click()
      await expect(pw.getByText('No missing or duplicate keys')).toBeVisible()
      const review = pw.getByRole('link', { name: 'Review coverage', exact: true })
      await expect(review).toHaveAttribute('href', MATCHING_LINK)
      await expect(pw.getByText(/have no key or share one|has no key or shares one/)).toHaveCount(0)
      await shoot(pw, `site-matching-clear-${scheme}`)
      // it is a link of the app: it goes to the brand, on its Item matching tab
      await review.click()
      await expect(pw).toHaveURL(new RegExp(`/stores/brand\\?id=${FRANCHISE}&tab=item_matching`))
      await expect(pw.getByRole('heading', { name: 'Item matching', level: 2 })).toBeVisible()
      await expectSound(pw, 'matching clear', run)
    })

    test('the link carries the saved main store as `&reference=`, so the tab compares with it first', async ({ page: pw, context }) => {
      const run = await open(pw, context, {
        tab: 'site',
        scheme,
        api: { scope: 'franchise', experience: 'full_website', stores: 4, settings: { main_store: MAIN, franchise_store_choice: 'menu_first' }, matching: { strategy: 'franchise_key', issues: 3 } }
      })
      await expect(pw.getByText(/3 store items/)).toBeVisible()
      await expect(matchingLink(pw)).toHaveAttribute('href', `${MATCHING_LINK}&reference=${MAIN}`)
      await expectSound(pw, 'matching reference', run)
    })

    test('a failed read says so with a Retry that asks again and then shows the notice', async ({ page: pw, context }) => {
      const run = await open(pw, context, { tab: 'site', scheme, api: { scope: 'franchise', stores: 4, matching: { strategy: 'franchise_key', issues: 7, failFirst: 1 } } })
      await pw.getByText('Browse menu first').click()
      await expect(pw.getByText('We couldn’t check item matching.')).toBeVisible()
      await expect(matchingLink(pw)).toHaveCount(0)
      expect(run.api.matchingReads, 'the strategy was asked once').toEqual([`GET /franchises/${FRANCHISE}`])
      await shoot(pw, `site-matching-error-${scheme}`)
      await pw.getByRole('button', { name: 'Retry' }).click()
      await expect(pw.getByText(/7 store items/)).toBeVisible()
      await expect(matchingLink(pw)).toHaveAttribute('href', MATCHING_LINK)
      expect(run.api.matchingReads, 'Retry asks again, strategy and keys').toEqual([
        `GET /franchises/${FRANCHISE}`,
        `GET /franchises/${FRANCHISE}`,
        `GET /franchises/${FRANCHISE}/catalog-keys?status=issues&strategy=franchise_key&page=1&page_size=1`
      ])
      await expectSound(pw, 'matching retry', run)
    })

    test('with Choose store first nothing is asked', async ({ page: pw, context }) => {
      const first = await open(pw, context, { tab: 'site', scheme, api: { scope: 'franchise', stores: 4, matching: { strategy: 'franchise_key', issues: 12 } } })
      await expect(pw.getByText('Choose store first')).toBeVisible()
      await expect(matchingLink(pw)).toHaveCount(0)
      expect(first.api.matchingReads).toEqual([])
      await expectSound(pw, 'matching not menu first', first)
    })

    // /builder is a level 0 route (ProtectedRoute allowedLevels [0]): someone else never reaches the settings, so nothing of item matching is read
    test('someone who is not an administrator cannot open the Builder and nothing is asked', async ({ page: pw, context }) => {
      const run = await open(pw, context, {
        tab: 'site',
        scheme,
        user: { id: 999998, name: 'Store', lastname: 'Owner', email: 'owner@example.invalid', level: 2, enabled: true },
        api: { scope: 'franchise', stores: 4, matching: { strategy: 'franchise_key', issues: 12 } }
      })
      await expect(pw.getByRole('heading', { name: "This page isn't available" })).toBeVisible()
      await expect(matchingLink(pw)).toHaveCount(0)
      expect(run.api.matchingReads).toEqual([])
      await expectSound(pw, 'matching not admin', run)
    })
  })
}

// ---- Store details › Information › Listing: «Online ordering» ------------------------------------------------------------------

const STORE = 41

const storeOf = ({ phone = '+1 555 0100', onlineOrdering } = {}) => ({
  id: STORE,
  name: 'Warren – Hoover Rd',
  slug: 'warren-hoover-rd',
  enabled: true,
  featured: false,
  phone,
  cellphone: '',
  description: '',
  logo: null,
  header: null,
  ...(onlineOrdering === undefined ? {} : { online_ordering: onlineOrdering })
})

/** The API of one store, its list and its editor; writes are refused and recorded (`save` answers `saveAnswer`). */
async function installStoreApi (pw, { store, saveAnswer }) {
  const writes = []
  const unknown = []
  await pw.route(url => url.pathname.startsWith('/fixture-api/'), async (route) => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    const path = url.pathname.slice(API.length)
    if (method !== 'GET') {
      writes.push({ method, path, body: request.postData() })
      if (saveAnswer && new RegExp(`/business/${STORE}$`).test(path)) return route.fulfill(saveAnswer)
      return route.fulfill({ status: 405, json: { error: true, result: ['fixture.write_refused'], error_codes: ['fixture.write_refused'] } })
    }
    if (path === '/languages') return route.fulfill(ok([{ id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }]))
    if (new RegExp(`/business/${STORE}$`).test(path)) return route.fulfill(ok(store))
    if (/\/business$/.test(path)) return route.fulfill(page([store]))
    unknown.push(`${method} ${path}`)
    return route.fallback()
  })
  return { writes, unknown }
}

async function openStore (pw, context, { scheme, user, api: apiOptions }) {
  await installSyntheticSession(context, { authenticated: true })
  if (user) await context.addInitScript((value) => localStorage.setItem('user', JSON.stringify(value)), user)
  const boundary = await installAppNetworkBoundary(context, { scenario: 'populated' })
  const api = await installStoreApi(pw, apiOptions)
  const problems = []
  pw.on('pageerror', error => problems.push(error.message))
  pw.on('console', message => { if (message.type() === 'error' && !/Failed to load resource|^\[vite\]/.test(message.text())) problems.push(message.text()) })
  await pw.emulateMedia({ colorScheme: scheme })
  await pw.setViewportSize({ width: WIDTH, height: WIDTH >= 1000 ? 900 : 844 })
  await pw.goto(`${APP_ORIGIN}/stores/list`)
  await pw.getByRole('rowheader', { name: /Warren – Hoover Rd/ }).click()
  await pw.getByRole('button', { name: 'Store details' }).click()
  await expect(pw.getByRole('heading', { name: 'Listing' })).toBeVisible()
  return { api, problems, boundary }
}

const onlineSwitch = (pw) => pw.getByRole('switch', { name: 'Online ordering' })
const saveChanges = (pw) => pw.getByRole('button', { name: /^Save/ }).last()
const phoneError = 'Add a phone number so customers can call.'

for (const scheme of SCHEMES) {
  test.describe(`Store «Online ordering» (${scheme})`, () => {
    // Below 768px the store list is a list of cards, not a table: these scenes open a store by its table row header, so they run on desktop only
    test.skip(WIDTH < 768, 'the store list is cards on a phone: these scenes open it by its table row')
    test('an administrator sees it on by default, next to Featured, and turning it off with a phone sends online_ordering: false', async ({ page: pw, context }) => {
      const run = await openStore(pw, context, { scheme, api: { store: storeOf(), saveAnswer: ok({ ...storeOf(), online_ordering: false }) } })
      await expect(onlineSwitch(pw)).toBeChecked()
      await expect(onlineSwitch(pw)).toBeEnabled()
      await expect(pw.getByText('When off, your website shows this store with a Call button only.')).toBeVisible()
      // Right after Featured in the Listing group
      const order = await pw.evaluate(() => [...document.querySelectorAll('[data-bi-field]')].map(item => item.dataset.biField))
      expect(order.indexOf('online_ordering')).toBe(order.indexOf('featured') + 1)
      await shoot(pw, `store-on-${scheme}`)
      await onlineSwitch(pw).click()
      await expect(pw.getByText(/Customers can’t order from it online/)).toBeVisible()
      await shoot(pw, `store-off-with-phone-${scheme}`)
      await saveChanges(pw).click()
      await expect.poll(() => run.api.writes.length).toBe(1)
      expect(JSON.parse(run.api.writes[0].body || '{}')).toMatchObject({ online_ordering: false })
      expect(run.problems).toEqual([])
    })

    test('off without a phone is not sent and the Phone field says why', async ({ page: pw, context }) => {
      const run = await openStore(pw, context, { scheme, api: { store: storeOf({ phone: '' }) } })
      await onlineSwitch(pw).click()
      await expect(pw.getByText(/Without one, the store appears with no way to contact it/)).toBeVisible()
      await saveChanges(pw).click()
      await expect(pw.getByText(phoneError).first()).toBeVisible()
      await expect(pw.getByRole('textbox', { name: /Phone number/ })).toBeFocused()
      await shoot(pw, `store-off-no-phone-${scheme}`)
      expect(run.api.writes, 'nothing is sent').toEqual([])
      expect(run.problems).toEqual([])
    })

    test('the API refusal online_ordering.phone_required and a failed save show in place', async ({ page: pw, context }) => {
      const run = await openStore(pw, context, { scheme, api: { store: storeOf(), saveAnswer: { json: { error: true, result: [phoneError], error_codes: ['online_ordering.phone_required'] } } } })
      await onlineSwitch(pw).click()
      await saveChanges(pw).click()
      await expect(pw.getByText(phoneError).first()).toBeVisible()
      await expect(onlineSwitch(pw)).not.toBeChecked()
      await shoot(pw, `store-save-error-${scheme}`)
      expect(run.api.writes.length).toBe(1)
      expect(run.problems).toEqual([])
    })

    test('a user who is not an administrator sees it and cannot change it', async ({ page: pw, context }) => {
      const run = await openStore(pw, context, { scheme, user: { id: 999998, name: 'Store', lastname: 'Owner', email: 'owner@example.invalid', level: 2, enabled: true }, api: { store: storeOf({ onlineOrdering: false }) } })
      await expect(onlineSwitch(pw)).toBeDisabled()
      await expect(onlineSwitch(pw)).not.toBeChecked()
      await expect(pw.getByText(/Only administrators can change this/)).toBeVisible()
      await shoot(pw, `store-not-admin-${scheme}`)
      expect(run.api.writes).toEqual([])
    })
  })
}
