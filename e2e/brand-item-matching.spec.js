import { mkdirSync } from 'node:fs'

import { APP_ORIGIN, expect as baseExpect, installAppNetworkBoundary, installSyntheticSession, test } from './brand-system-app/fixtures'

// (dashboard F2): browser check of Stores > Brands > (brand) > Item matching, opened by its deep link
// (`/stores/brand?id=<brand>&tab=item_matching`, the one the Builder's notice points to). The app runs on a synthetic session against the
// dev server of the checkout; the franchise API is answered here and NOTHING reaches a real API: a write is
// answered by this file (and recorded) or refused, and a read that nobody answers fails the test. BRAND_MATCHING_SHOTS_DIR=<dir> saves one
// screenshot per scene, width and color scheme (BRAND_MATCHING_SHOTS_SUFFIX=<text> is added to their names).

const expect = baseExpect.configure({ timeout: 30000 })

// /stores/brand is not a dark route (src/brand/darkRoutes.json) and dashboard_dark_mode is off: it renders light whatever the system
// scheme, so a dark run would only repeat the light one. Add 'dark' here when this route follows the dark mode.
const SCHEMES = ['light']
const WIDTHS = [1440, 390]

const API = '/fixture-api/v1/en/brand-fixture'
const BRAND = 58
const SHOTS = process.env.BRAND_MATCHING_SHOTS_DIR
const SHOTS_SUFFIX = process.env.BRAND_MATCHING_SHOTS_SUFFIX ?? ''
const SHELL_READS = /\/(billing\/subscriptions\/upgrade-offer|current\/support|google_actions\/status|ai\/agents|store_preview|dashboard\/builder\/products)$/

const ok = (result, extra = {}) => ({ json: { error: false, result, ...extra } })
const refusal = (code) => ({ status: 500, json: { error: true, result: [code], error_codes: [code] } })
/** A page of `rows` the way the API pages: `page` and `page_size` of the query, `total` is every row. */
const pageOf = (rows, query = {}) => {
  const size = Number(query.page_size) || 25
  const number = Number(query.page) || 1
  return ok(rows.slice((number - 1) * size, number * size), { pagination: { current_page: number, page_size: size, total_pages: Math.max(1, Math.ceil(rows.length / size)), total: rows.length } })
}

// 50 stores: the reference (the first) and the 49 others, which is what «44 of 49 stores» counts
const STORES = Array.from({ length: 50 }, (_, index) => ({ id: 100 + index, name: `Warren – Store ${index + 1}` }))
const REFERENCE = STORES[0]
const OTHERS = STORES.slice(1)
// the brand's own list (`GET backoffice/businesses` with the brand as `franchise_id`, no `enabled` condition): also a store that is turned off,
// which owns a shared menu of this brand
const CLOSED_STORE = { id: 190, name: 'Warren – Closed store' }
const BRAND_STORES = [...STORES.map(store => ({ ...store, enabled: true })), { ...CLOSED_STORE, enabled: false }]

const COVERAGE = {
  products: [
    { entity_id: 501, name: 'Margherita', key: 'margherita', match_value: 'MAR-01', covered: 44, total: 49, suggestions_count: 0 },
    { entity_id: 502, name: 'Pepperoni', key: null, match_value: 'PEP-01', covered: 0, total: 49, suggestions_count: 45 },
    { entity_id: 503, name: 'Garlic bread', key: 'garlic-bread', match_value: 'GAR-01', covered: 49, total: 49, suggestions_count: 0 },
    // an item of the shared menu of another brand: shown, never linked from here
    { entity_id: 504, name: 'Mercado soda', key: 'soda', match_value: 'SODA-1', covered: 12, total: 49, suggestions_count: 0, owner_business_id: 900, owner_business_name: 'Mercado Kitchen' }
  ],
  extras: [{ entity_id: 601, name: 'Extra cheese', key: null, match_value: 'XC', covered: 0, total: 49, suggestions_count: 3 }],
  options: [],
  suboptions: []
}

const candidate = (index, extra = {}) => ({ entity_id: 2000 + index, owner_business_id: OTHERS[index]?.id, name: 'Pepperoni', key: null, match: 'sku', match_value: 'PEP-01', ...extra })

/**
 * Pepperoni of the reference store: 41 stores have an item with its SKU, 4 with its external ID, 4 have nothing in common.
 * `truncated`: the first store has more matches than the API sends (two shown, `truncated: true`); `foreign`: that store's match belongs to the
 * shared menu of another brand; `foreignLinked` (Margherita): its first linked item is another brand's; `big`: that many stores (not the brand's list) instead of the 49.
 */
const candidatesOf = ({ truncated, foreign, foreignLinked, big } = {}, entityId) => {
  if (big) {
    return Array.from({ length: big }, (_, index) => ({
      business_id: 1000 + index,
      business_name: `Big store ${index + 1}`,
      linked: null,
      candidates: [{ entity_id: 6000 + index, owner_business_id: 1000 + index, name: 'Pepperoni', key: null, match: 'sku', match_value: 'PEP-01' }]
    }))
  }
  // Margherita already has its key in 44 stores (linked), which is what changing the key rewrites
  if (entityId === 501) {
    return OTHERS.map((store, index) => ({
      business_id: store.id,
      business_name: store.name,
      // `foreignLinked`: the first of them is linked through an item of the shared menu of another brand
      linked: index < 44 ? { entity_id: 3100 + index, owner_business_id: index === 0 && foreignLinked ? 900 : store.id, owner_business_name: index === 0 && foreignLinked ? 'Mercado Kitchen' : undefined, name: 'Margherita', key: 'margherita' } : null,
      candidates: [],
      truncated: false
    }))
  }
  return OTHERS.map((store, index) => {
    const sku = index < 41
    const external = index >= 41 && index < 45
    let candidates = sku || external
      ? [candidate(index, sku ? {} : { match: 'external_id', match_value: 'ext-pep' })]
      : []
    if (index === 0 && truncated) candidates = [candidate(0), candidate(0, { entity_id: 2100, name: 'Pepperoni Spicy', match: 'external_id', match_value: 'ext-77' })]
    if (index === 0 && foreign) candidates = [candidate(0, { owner_business_id: 900, owner_business_name: 'Mercado Kitchen' })]
    return { business_id: store.id, business_name: store.name, linked: null, candidates, truncated: !!(index === 0 && truncated) }
  })
}

const row = (id, type, businessId, name, extra = {}) => ({
  id, type, business_id: businessId, owner_business_id: businessId, parent_id: null, name, franchise_key: null, match_value: null, status: 'missing', ...extra
})
const ISSUES = [
  row(2001, 'extras', 101, 'Extra cheese', { match_value: 'XC' }),
  row(2002, 'extras', 102, 'Extra cheese', { match_value: 'XC' }),
  row(2003, 'extras', 101, 'Cheese on top', { match_value: 'XC-2' }),
  // three records of Store 4 with one key: A, B and C
  row(2010, 'products', 103, 'Pepperoni', { franchise_key: 'pepperoni', match_value: 'PEP-01', status: 'duplicate' }),
  row(2011, 'products', 103, 'Pepperoni large', { franchise_key: 'pepperoni', match_value: 'PEP-02', status: 'duplicate' }),
  row(2012, 'products', 103, 'Pepperoni XL', { franchise_key: 'pepperoni', match_value: 'PEP-03', status: 'duplicate' }),
  // a record of a shared menu: it is in store 104 and the menu belongs to store 105, which is a store of this brand
  row(2020, 'options', 104, 'Size', { owner_business_id: 105, match_value: 'SIZE' }),
  // a record of a shared menu whose owner is not a store of this brand
  row(2030, 'options', 106, 'Other size', { owner_business_id: 900, owner_business_name: 'Mercado Kitchen', match_value: 'OSIZE' }),
  // two extras SOLD in Store 9: its own, and one of the shared menu of Store 6 (the key is unique per type in the store that sells them)
  row(2040, 'extras', 108, 'Own sauce', { match_value: 'SAUCE-1' }),
  row(2041, 'extras', 108, 'Shared sauce', { owner_business_id: 105, owner_business_name: 'Warren – Store 6', match_value: 'SAUCE-2' }),
  // a record of a shared menu whose owner is a store of this brand that is turned off: it is NOT another brand's
  row(2050, 'options', 107, 'Sauce size', { owner_business_id: CLOSED_STORE.id, owner_business_name: CLOSED_STORE.name, match_value: 'SSIZE' }),
  // a key held by two of this brand's items and one of the shared menu of another brand (Store 10)
  row(2060, 'products', 109, 'Calzone', { franchise_key: 'calzone', match_value: 'CAL-1', status: 'duplicate' }),
  row(2061, 'products', 109, 'Calzone large', { franchise_key: 'calzone', match_value: 'CAL-2', status: 'duplicate' }),
  row(2062, 'products', 109, 'Calzone family', { franchise_key: 'calzone', match_value: 'CAL-3', status: 'duplicate', owner_business_id: 900, owner_business_name: 'Mercado Kitchen' })
]
// a record of another store that already uses PEP-01 (what the check before saving finds), and one in a store where Pepperoni would be written
const HOLDER = row(3000, 'products', 148, 'Old pepperoni', { franchise_key: 'PEP-01', status: 'assigned', match_value: 'OLD-1' })
const HOLDER_SAME_STORE = row(3001, 'products', 101, 'Old pepperoni of Store 2', { franchise_key: 'PEP-01', status: 'assigned', match_value: 'OLD-2' })

/**
 * The franchise API of one brand. Every call is recorded in `calls`; whatever nobody answers goes to `unknown` (reads) or `refused` (writes).
 * Options: `strategy`; `bulk(items, call)` the per item results of the n-th bulk PUT; `holders` adds a record that uses PEP-01 (`'same-store'`: in
 * a store where Pepperoni would be written); `holdersFail` refuses the first checks of «who uses this key» and `holdersGate` holds them; `candidates` (see candidatesOf); `candidatesGate` (a promise the candidates wait for) and
 * `candidatesFail` (how many first answers are refused); `pool` ({ store: n }) the n items of a store a search finds; `deleteFail` ({ id: n })
 * how many deletes of a record are refused.
 */
async function installBrandApi (pw, { strategy = 'franchise_key', bulk, holders = false, holdersFail = 0, holdersGate, candidates = {}, candidatesGate, candidatesFail = 0, pool = {}, deleteFail = {}, deleteGone = [] } = {}) {
  const state = { strategy, rows: [...ISSUES, ...(holders === 'same-store' ? [HOLDER_SAME_STORE] : holders ? [HOLDER] : [])].map(entry => ({ ...entry })) }
  const calls = []
  const unknown = []
  const refused = []
  let bulkCalls = 0
  let holdersFailed = 0
  let candidatesFailed = 0
  const deleteFailed = {}
  await pw.route(url => url.pathname.startsWith('/fixture-api/'), async (route) => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    const path = url.pathname.slice(API.length)
    const query = Object.fromEntries(url.searchParams)
    let body = null
    try { body = request.postDataJSON() } catch (error) { body = null }
    calls.push({ method, path, query, body })

    if (method === 'GET') {
      if (path === '/languages') return route.fulfill(ok([{ id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }]))
      if (path === '/franchises') return route.fulfill(pageOf([{ id: BRAND, name: 'Warren Pizza', enabled: true }], query))
      if (path === `/franchises/${BRAND}`) return route.fulfill(ok({ id: BRAND, name: 'Warren Pizza', enabled: true, product_matching: state.strategy }))
      if (path === '/backoffice/businesses') return route.fulfill(pageOf(BRAND_STORES, query))
      if (path === `/franchises/${BRAND}/catalog-coverage`) {
        const term = (query.q ?? '').toLowerCase()
        return route.fulfill(pageOf((COVERAGE[query.type] ?? []).filter(item => item.name.toLowerCase().includes(term)), query))
      }
      if (path === `/franchises/${BRAND}/catalog-keys/candidates`) {
        if (candidatesGate) await candidatesGate
        if (candidatesFailed < candidatesFail) { candidatesFailed += 1; return route.fulfill(refusal('franchise.catalog_key_error')) }
        return route.fulfill(ok(candidatesOf(candidates, Number(query.entity_id))))
      }
      if (path === `/franchises/${BRAND}/catalog-keys`) {
        if (query.match_value && holdersGate) await holdersGate
        if (query.match_value && holdersFailed < holdersFail) { holdersFailed += 1; return route.fulfill(refusal('franchise.catalog_key_error')) }
        // a search in the catalog of one store (no status, no key): the n items of its pool
        // (a lookup by `match_value` finds the one whose value is that: PSKU-<n>)
        if (pool[query.business_id] && !query.status && !(query.match_value && query.match_value.startsWith('PEP-'))) {
          const found = Array.from({ length: pool[query.business_id] }, (_, index) => row(5000 + index + 1, query.type, Number(query.business_id), `Pepperoni ${index + 1}`, { match_value: `PSKU-${index + 1}` }))
          if (query.match_value) return route.fulfill(pageOf(found.filter(entry => entry.match_value === query.match_value), query))
          return route.fulfill(pageOf(found.filter(entry => !query.q || entry.name.toLowerCase().includes(query.q.toLowerCase())), query))
        }
        const rows = state.rows
          .filter(entry => !query.business_id || entry.business_id === Number(query.business_id))
          .filter(entry => !query.type || entry.type === query.type)
          .filter(entry => !query.status || query.status === 'all' || (query.status === 'issues' ? ['missing', 'duplicate'].includes(entry.status) : entry.status === query.status))
          .filter(entry => !query.match_value || entry.franchise_key === query.match_value || entry.match_value === query.match_value)
          .filter(entry => !query.q || entry.name.toLowerCase().includes(query.q.toLowerCase()))
        return route.fulfill(pageOf(rows, query))
      }
      unknown.push(`${method} ${path}`)
      return route.fallback()
    }

    if (method === 'POST' && path === `/franchises/${BRAND}`) {
      state.strategy = body.product_matching
      return route.fulfill(ok({ id: BRAND, name: 'Warren Pizza', product_matching: state.strategy }))
    }
    if (method === 'PUT' && path === `/franchises/${BRAND}/catalog-keys`) {
      bulkCalls += 1
      const results = bulk ? bulk(body.items, bulkCalls) : body.items.map((_, index) => ({ index, ok: true }))
      body.items.forEach((item, index) => {
        const found = results[index].ok && state.rows.find(entry => entry.id === item.entity_id)
        if (found) { found.franchise_key = item.key; found.status = 'assigned' }
      })
      // the bulk answers at the root, not in `result`
      return route.fulfill({ json: { results } })
    }
    const single = new RegExp(`^/franchises/${BRAND}/catalog-keys/(\\d+)/(\\w+)/(\\d+)$`).exec(path)
    if (method === 'DELETE' && single) {
      const id = Number(single[3])
      if (deleteGone.includes(id)) return route.fulfill({ status: 404, json: { error: true, result: ['franchise.catalog_key_not_found'], error_codes: ['franchise.catalog_key_not_found'] } })
      if ((deleteFailed[id] ?? 0) < (deleteFail[id] ?? 0)) { deleteFailed[id] = (deleteFailed[id] ?? 0) + 1; return route.fulfill(refusal('franchise.catalog_key_error')) }
      const found = state.rows.find(entry => entry.id === id)
      if (found) {
        const peers = state.rows.filter(entry => entry !== found && entry.business_id === found.business_id && entry.type === found.type && entry.franchise_key === found.franchise_key)
        found.franchise_key = null
        found.status = 'missing'
        if (peers.length === 1) peers[0].status = 'assigned'
      }
      return route.fulfill(ok([]))
    }
    refused.push(`${method} ${path}`)
    return route.fulfill({ status: 405, json: { error: true, result: ['fixture.write_refused'], error_codes: ['fixture.write_refused'] } })
  })
  return { state, calls, unknown, refused }
}

async function open (pw, context, { width = 1440, scheme = 'light', user, api: apiOptions, tab = true, query = '' } = {}) {
  await installSyntheticSession(context, { authenticated: true })
  if (user) await context.addInitScript((value) => localStorage.setItem('user', JSON.stringify(value)), user)
  const boundary = await installAppNetworkBoundary(context, { scenario: 'populated', paths: ['/stores/brand'] })
  const api = await installBrandApi(pw, apiOptions)
  const problems = []
  pw.on('pageerror', error => problems.push(error.message))
  pw.on('console', message => { if (message.type() === 'error' && !/Failed to load resource|^\[vite\]/.test(message.text())) problems.push(message.text()) })
  await pw.emulateMedia({ colorScheme: scheme })
  await pw.setViewportSize({ width, height: width >= 1000 ? 900 : 844 })
  await pw.goto(`${APP_ORIGIN}/stores/brand?id=${BRAND}&tab=item_matching${query}`)
  if (tab) await expect(pw.getByRole('heading', { name: 'Item matching', level: 2 })).toBeVisible()
  return { api, boundary, problems }
}

async function shoot (pw, name) {
  if (!SHOTS) return
  mkdirSync(SHOTS, { recursive: true })
  await pw.screenshot({ path: `${SHOTS}/${name}${SHOTS_SUFFIX}.png`, fullPage: true })
}

/** No horizontal overflow of the page, no console errors, no write nobody answered, and no read that no fixture answers. */
async function expectSound (pw, scene, { api, boundary, problems }, { writes = [] } = {}) {
  expect(api.refused, `${scene}: writes nobody answered`).toEqual([])
  expect(api.calls.filter(call => call.method !== 'GET').map(call => `${call.method} ${call.path}`), `${scene}: writes`).toEqual(writes)
  // The shell's own boot reads (support, billing offer, AI agents, Builder menu…) have no fixture in any e2e of the app and answer 404 at the
  // boundary; nothing else may be unanswered, least of all the franchise API
  expect(boundary.unknownFixtureReads.filter(label => !SHELL_READS.test(label)), `${scene}: reads without a fixture`).toEqual([])
  expect(boundary.blockedWrites, `${scene}: writes that reached the boundary`).toEqual([])
  expect(problems, `${scene}: page errors`).toEqual([])
  const overflow = await pw.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, `${scene}: horizontal overflow`).toBeLessThanOrEqual(0)
}

// «By item» / «Issues»: a group of buttons, or a native select when the labels do not fit (the 390px panel)
const viewSwitch = (pw) => pw.getByRole('group', { name: 'View' }).or(pw.getByRole('combobox', { name: 'View' }))
async function showIssues (pw) {
  await expect(viewSwitch(pw)).toBeVisible()
  const button = pw.getByRole('group', { name: 'View' }).getByRole('button', { name: 'Issues', exact: true })
  if (await button.count()) await button.click()
  else await pw.getByRole('combobox', { name: 'View' }).selectOption({ label: 'Issues' })
}
const rowOf = (pw, name) => pw.getByRole('row', { name })
const dialogOf = (pw) => pw.getByRole('dialog')
const bulkCalls = (api) => api.calls.filter(call => call.method === 'PUT' && call.path === `/franchises/${BRAND}/catalog-keys`)
const deletes = (api) => api.calls.filter(call => call.method === 'DELETE').map(call => call.path)
const holderChecks = (api) => api.calls.filter(call => call.method === 'GET' && call.path === `/franchises/${BRAND}/catalog-keys` && call.query.match_value)
const target = (store, type, id, key) => ({ business_id: store, type, entity_id: id, key })
const assignButton = (scope) => scope.getByRole('button', { name: /^Assign key to \d+ items?$/ })
// `has` is relative to the row, so its locator starts at the page
const storeRow = (scope, name) => scope.getByRole('row').filter({ has: scope.page().getByRole('rowheader', { name, exact: true }) })
const checkbox = (scope, name) => scope.getByRole('checkbox', { name, exact: true })

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test.describe(`Brand item matching, ${width}px (${scheme})`, () => {
      test('By item: the reference store\'s items with their coverage', async ({ page: pw, context }) => {
        const run = await open(pw, context, { width, scheme })
        await expect(rowOf(pw, /Margherita/)).toContainText('44 of 49 stores')
        await expect(rowOf(pw, /Margherita/)).toContainText('Missing in 5 stores')
        await expect(rowOf(pw, /Garlic bread/)).toContainText('49 of 49 stores')
        await expect(rowOf(pw, /Garlic bread/)).toContainText('Matches everywhere')
        await expect(rowOf(pw, /Pepperoni/)).toContainText('45 suggestions')
        await expect(pw.getByRole('button', { name: 'Link stores for Pepperoni' })).toBeVisible()
        // with no `?reference=` the first store of the brand is compared
        await expect(pw.getByRole('combobox', { name: 'Compare with' })).toContainText('Warren – Store 1')
        expect(run.api.calls.find(call => call.path === `/franchises/${BRAND}/catalog-coverage`).query.reference_business_id).toBe(String(REFERENCE.id))
        await rowOf(pw, /Margherita/).scrollIntoViewIfNeeded() // on a phone the table is below the strategy card
        await shoot(pw, `by-item-${width}-${scheme}`)
        // The type tabs ask for their own items
        await pw.getByRole('tab', { name: 'Extras' }).click()
        await expect(rowOf(pw, /Extra cheese/)).toContainText('3 suggestions')
        await pw.getByRole('tab', { name: 'Options', exact: true }).click()
        await expect(pw.getByText(/has no options yet/)).toBeVisible()
        expect(run.api.calls.filter(call => call.path.startsWith('/sites/')), 'the site is never read').toEqual([])
        await expectSound(pw, `by item ${width}`, run)
      })

      test('Link stores: 49 stores, the suggestions already marked, nothing sent until confirmed', async ({ page: pw, context }) => {
        const run = await open(pw, context, { width, scheme })
        await pw.getByRole('button', { name: 'Link stores for Pepperoni' }).click()
        const dialog = dialogOf(pw)
        await expect(dialog.getByRole('rowheader')).toHaveCount(49)
        await expect(checkbox(dialog, 'Link Warren – Store 2')).toBeChecked()
        await expect(checkbox(dialog, 'Link Warren – Store 46')).toBeChecked()
        await expect(checkbox(dialog, 'Link Warren – Store 47')).toBeDisabled()
        await expect(checkbox(dialog, 'Link Warren – Store 47')).not.toBeChecked()
        await expect(dialog.getByText('45 suggested · 0 chosen by you')).toBeVisible()
        await expect(dialog.getByRole('textbox', { name: 'Franchise key' })).toHaveValue('PEP-01')
        await expect(dialog.getByRole('button', { name: 'Assign key to 46 items' })).toBeEnabled()
        await shoot(pw, `link-stores-${width}-${scheme}`)
        await expectSound(pw, `link stores ${width}`, run)
      })

      test('Link stores: another store already uses the key, so it is told and nothing is sent until «Link these too»', async ({ page: pw, context }) => {
        const run = await open(pw, context, { width, scheme, api: { holders: true } })
        await pw.getByRole('button', { name: 'Link stores for Pepperoni' }).click()
        const dialog = dialogOf(pw)
        await expect(dialog.getByRole('rowheader')).toHaveCount(49)
        await assignButton(dialog).click()
        await expect(dialog.getByRole('alert').filter({ hasText: /already uses this key/ })).toContainText('Old pepperoni')
        await expect(dialog.getByRole('button', { name: 'Link these too' })).toBeVisible()
        expect(bulkCalls(run.api), 'nothing is saved before the person confirms').toHaveLength(0)
        await shoot(pw, `holders-${width}-${scheme}`)
        await expectSound(pw, `holders ${width}`, run)
      })

      test('Issues: the records without a key or with a repeated one, with filters and a selection bar', async ({ page: pw, context }) => {
        const run = await open(pw, context, { width, scheme })
        await showIssues(pw)
        await expect(rowOf(pw, /Extra cheese.*Warren – Store 2/)).toBeVisible()
        await expect(rowOf(pw, /Pepperoni large/)).toContainText('Duplicate key')
        await expect(rowOf(pw, /Size/).first()).toContainText('shared menu')
        await pw.getByRole('checkbox', { name: 'Select Extra cheese in Warren – Store 2' }).check()
        await pw.getByRole('checkbox', { name: 'Select Extra cheese in Warren – Store 3' }).check()
        await expect(pw.getByText('2 selected')).toBeVisible()
        await shoot(pw, `issues-selection-${width}-${scheme}`)
        await pw.getByRole('button', { name: 'Assign key', exact: true }).click()
        await expect(dialogOf(pw).getByRole('textbox', { name: 'Franchise key' })).toHaveValue('extra-cheese')
        await shoot(pw, `assign-key-${width}-${scheme}`)
        await expectSound(pw, `issues ${width}`, run)
      })

      test('Issues: a record of a shared menu of another brand is read only', async ({ page: pw, context }) => {
        const run = await open(pw, context, { width, scheme })
        await showIssues(pw)
        await expect(rowOf(pw, /Other size/)).toContainText('Belongs to a shared menu of Mercado Kitchen')
        await expect(pw.getByRole('checkbox', { name: 'Select Other size in Warren – Store 7' })).toBeDisabled()
        await rowOf(pw, /Other size/).scrollIntoViewIfNeeded()
        await shoot(pw, `foreign-${width}-${scheme}`)
        await expectSound(pw, `foreign ${width}`, run)
      })

      test('a brand on Shared menu has nothing to match, and an administrator is not asked for keys', async ({ page: pw, context }) => {
        const run = await open(pw, context, { width, scheme, api: { strategy: 'shared_menu' } })
        await expect(pw.getByText('Stores of this brand share their menu')).toBeVisible()
        await expect(pw.getByRole('table', { name: /Items and the stores|Items that need attention/ })).toHaveCount(0)
        await expect(viewSwitch(pw)).toHaveCount(0)
        expect(run.api.calls.filter(call => /catalog-|\/businesses/.test(call.path)), 'no keys and no stores are read').toEqual([])
        await shoot(pw, `shared-menu-${width}-${scheme}`)
        await expectSound(pw, `shared menu ${width}`, run)
      })

      // /stores/brand is a level 0 route (ProtectedRoute allowedLevels [0]): someone else never gets to the tab, so the page is not offered and
      // nothing of the franchise API is asked. The tab's own «Only administrators…» state (a defense in depth) is covered by its vitest.
      test('someone who is not an administrator cannot open the brand, and nothing of item matching is asked', async ({ page: pw, context }) => {
        const run = await open(pw, context, { width, scheme, tab: false, user: { id: 999998, name: 'Store', lastname: 'Owner', email: 'owner@example.invalid', level: 2, enabled: true } })
        await expect(pw.getByRole('heading', { name: "This page isn't available" })).toBeVisible()
        await expect(pw.getByRole('heading', { name: 'Item matching' })).toHaveCount(0)
        expect(run.api.calls.filter(call => /franchises/.test(call.path)), 'no franchise request').toEqual([])
        await shoot(pw, `no-permission-${width}-${scheme}`)
        await expectSound(pw, `no permission ${width}`, run)
      })
    })
  }
}

// ---- the writes, at the desktop width ----------------------------------------------------------------------------------------------

test.describe('Brand item matching: what is sent', () => {
  test('Link stores sends one bulk PUT; a failed store says why and «Retry failed» sends only the failed ones', async ({ page: pw, context }) => {
    // index 0 is the reference item, then the 45 marked stores in order: 3 is Store 4 and 10 is Store 11
    const bulk = (items, call) => items.map((_, index) => (call === 1 && index === 3
      ? { index, ok: false, code: 'franchise.catalog_key_duplicate', message: 'duplicate' }
      : call === 1 && index === 10
        ? { index, ok: false, code: 'franchise.catalog_key_not_found', message: 'not found' }
        : { index, ok: true }))
    const run = await open(pw, context, { api: { bulk } })
    await pw.getByRole('button', { name: 'Link stores for Pepperoni' }).click()
    const dialog = dialogOf(pw)
    await expect(checkbox(dialog, 'Link Warren – Store 2')).toBeChecked()
    await assignButton(dialog).click()

    await expect(dialog.getByRole('button', { name: 'Retry failed' })).toBeVisible()
    expect(holderChecks(run.api), 'the key is checked before it is saved').toHaveLength(1)
    expect(holderChecks(run.api)[0].query).toMatchObject({ type: 'products', match_value: 'PEP-01' })
    expect(bulkCalls(run.api)).toHaveLength(1)
    const first = bulkCalls(run.api)[0].body.items
    expect(first).toHaveLength(46)
    expect(first[0], 'the reference item gets the key too').toEqual(target(REFERENCE.id, 'products', 502, 'PEP-01'))
    expect(first[1]).toEqual(target(OTHERS[0].id, 'products', 2000, 'PEP-01'))
    expect(first[45]).toEqual(target(OTHERS[44].id, 'products', 2044, 'PEP-01'))
    // the errors are per store, in their rows
    await expect(dialog.getByRole('alert').filter({ hasText: '2 stores could not be linked' })).toBeVisible()
    await expect(storeRow(dialog, 'Warren – Store 4')).toContainText('Another item of that store already uses this key.')
    await expect(storeRow(dialog, 'Warren – Store 11')).toContainText("That item doesn't exist anymore.")
    // the key is fixed once something was saved
    await expect(dialog.getByRole('textbox', { name: 'Franchise key' })).toBeDisabled()
    await shoot(pw, 'link-stores-partial-errors-1440-light')

    await dialog.getByRole('button', { name: 'Retry failed' }).click()
    await expect(dialog).toHaveCount(0)
    expect(bulkCalls(run.api)).toHaveLength(2)
    expect(bulkCalls(run.api)[1].body.items, 'only the failed ones are sent again').toEqual([
      target(OTHERS[2].id, 'products', 2002, 'PEP-01'),
      target(OTHERS[9].id, 'products', 2009, 'PEP-01')
    ])
    expect(holderChecks(run.api), 'the retry does not ask again').toHaveLength(1)
    await expectSound(pw, 'link stores writes', run, { writes: ['PUT /franchises/58/catalog-keys', 'PUT /franchises/58/catalog-keys'] })
  })

  test('before saving a key it asks who else uses it: the alert and «Link these too» come first, and nothing is sent until then', async ({ page: pw, context }) => {
    const run = await open(pw, context, { api: { holders: true, holdersFail: 1 } })
    await pw.getByRole('button', { name: 'Link stores for Pepperoni' }).click()
    const dialog = dialogOf(pw)
    await expect(dialog.getByRole('rowheader')).toHaveCount(49)
    // the first check fails: nothing is saved, and the next press asks again
    await assignButton(dialog).click()
    await expect(dialog.getByRole('alert').filter({ hasText: /couldn't check which other items use this key/ })).toBeVisible()
    expect(bulkCalls(run.api)).toHaveLength(0)
    await assignButton(dialog).click()
    const alert = dialog.getByRole('alert').filter({ hasText: /already uses this key/ })
    await expect(alert).toContainText('Old pepperoni')
    await expect(alert).toContainText('Warren – Store 49')
    await expect(alert).toContainText('ID 3000')
    expect(holderChecks(run.api)).toHaveLength(2)
    expect(holderChecks(run.api)[1].query).toMatchObject({ type: 'products', strategy: 'franchise_key', match_value: 'PEP-01', page: '1' })
    expect(bulkCalls(run.api), 'nothing is saved until «Link these too»').toHaveLength(0)
    await dialog.getByRole('button', { name: 'Link these too' }).click()
    await expect(dialog).toHaveCount(0)
    expect(bulkCalls(run.api)).toHaveLength(1)
    expect(bulkCalls(run.api)[0].body.items).toHaveLength(46)
    await expectSound(pw, 'holders', run, { writes: ['PUT /franchises/58/catalog-keys'] })
  })

  test('while the key is being checked, Cancel, the key and the marks are off', async ({ page: pw, context }) => {
    let release
    const gate = new Promise(resolve => { release = resolve })
    const run = await open(pw, context, { api: { holders: true, holdersGate: gate } })
    await pw.getByRole('button', { name: 'Link stores for Pepperoni' }).click()
    const dialog = dialogOf(pw)
    await expect(dialog.getByRole('rowheader')).toHaveCount(49)
    await assignButton(dialog).click()
    await expect.poll(() => holderChecks(run.api).length).toBe(1)
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    await expect(dialog.getByRole('textbox', { name: 'Franchise key' })).toBeDisabled()
    await expect(checkbox(dialog, 'Link Warren – Store 2')).toBeDisabled()
    expect(bulkCalls(run.api)).toHaveLength(0)
    release()
    await expect(dialog.getByRole('button', { name: 'Link these too' })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeEnabled()
    await expectSound(pw, 'checking', run)
  })

  test('a holder in a store where Pepperoni would be written is a conflict: the main button is off and there is no «Link these too»', async ({ page: pw, context }) => {
    const run = await open(pw, context, { api: { holders: 'same-store' } })
    await pw.getByRole('button', { name: 'Link stores for Pepperoni' }).click()
    const dialog = dialogOf(pw)
    await expect(dialog.getByRole('rowheader')).toHaveCount(49)
    await assignButton(dialog).click()
    await expect(dialog.getByRole('alert').filter({ hasText: /already use this key in a store where another item would get it/ })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Link these too' })).toHaveCount(0)
    await expect(assignButton(dialog)).toBeDisabled()
    expect(bulkCalls(run.api)).toHaveLength(0)
    await expectSound(pw, 'holder conflict', run)
  })

  test('changing the key of Margherita rewrites it in the stores already linked: those rows are marked and can\'t be unmarked', async ({ page: pw, context }) => {
    const run = await open(pw, context)
    await pw.getByRole('button', { name: 'Link stores for Margherita' }).click()
    const dialog = dialogOf(pw)
    await expect(dialog.getByRole('rowheader')).toHaveCount(49)
    const key = dialog.getByRole('textbox', { name: 'Franchise key' })
    await expect(key).toHaveValue('margherita')
    // with its own key nothing is left to send
    await expect(storeRow(dialog, 'Warren – Store 2')).toContainText('Linked')
    await key.fill('margherita-2')
    await expect(dialog.getByText(/rewrites it in the 44 stores that are already linked/)).toBeVisible()
    await expect(storeRow(dialog, 'Warren – Store 2')).toContainText('Rewritten with the new key')
    await expect(checkbox(dialog, 'Link Warren – Store 2')).toBeChecked()
    await expect(checkbox(dialog, 'Link Warren – Store 2')).toBeDisabled()
    await expect(assignButton(dialog)).toHaveText('Assign key to 45 items')
    await assignButton(dialog).click()
    await expect(dialog).toHaveCount(0)
    const items = bulkCalls(run.api)[0].body.items
    expect(items).toHaveLength(45)
    expect(items[0], 'the reference item').toEqual(target(REFERENCE.id, 'products', 501, 'margherita-2'))
    expect(items[1]).toEqual(target(OTHERS[0].id, 'products', 3100, 'margherita-2'))
    expect(items.every(item => item.key === 'margherita-2')).toBe(true)
    await expectSound(pw, 'rewrite', run, { writes: ['PUT /franchises/58/catalog-keys'] })
  })

  test('nothing can be saved while the stores are being compared, nor when the comparison failed', async ({ page: pw, context }) => {
    let release
    const gate = new Promise(resolve => { release = resolve })
    const run = await open(pw, context, { api: { candidatesGate: gate, candidatesFail: 1 } })
    await pw.getByRole('button', { name: 'Link stores for Pepperoni' }).click()
    const dialog = dialogOf(pw)
    // while the comparison is on its way the button is there and does nothing
    await expect(assignButton(dialog)).toBeDisabled()
    expect(holderChecks(run.api)).toHaveLength(0)
    release()
    // the first answer is a failure: still nothing to save, and the way to ask again
    await expect(dialog.getByRole('alert').getByRole('button', { name: 'Retry' })).toBeVisible()
    await expect(assignButton(dialog)).toBeDisabled()
    await dialog.getByRole('alert').getByRole('button', { name: 'Retry' }).click()
    await expect(dialog.getByRole('rowheader')).toHaveCount(49)
    await expect(assignButton(dialog)).toBeEnabled()
    expect(bulkCalls(run.api)).toHaveLength(0)
    expect(holderChecks(run.api)).toHaveLength(0)
    await expectSound(pw, 'comparing', run)
  })

  test('a store with more matches than the API sends says so, and its picker pages with «Load more»', async ({ page: pw, context }) => {
    const run = await open(pw, context, { api: { candidates: { truncated: true }, pool: { 101: 30 } } })
    await pw.getByRole('button', { name: 'Link stores for Pepperoni' }).click()
    const dialog = dialogOf(pw)
    await expect(dialog.getByRole('rowheader')).toHaveCount(49)
    await expect(storeRow(dialog, 'Warren – Store 2')).toContainText('More matches: search by name, SKU or external ID')
    await storeRow(dialog, 'Warren – Store 2').getByRole('combobox', { name: 'Item in Warren – Store 2' }).click()
    const search = () => run.api.calls.filter(call => call.path === `/franchises/${BRAND}/catalog-keys` && call.query.business_id === '101' && call.query.q)
    await expect.poll(() => search().length).toBe(1)
    expect(search()[0].query).toMatchObject({ type: 'products', q: 'Pepperoni', page: '1', page_size: '20' })
    await pw.getByRole('button', { name: 'Load more' }).click()
    await expect.poll(() => search().length).toBe(2)
    expect(search()[1].query).toMatchObject({ q: 'Pepperoni', page: '2', page_size: '20' })
    // all 30 are in the list now, so there is no more to load
    await expect(pw.getByRole('button', { name: 'Load more' })).toHaveCount(0)
    await pw.getByRole('option', { name: /Pepperoni 25/ }).click()
    await expect(dialog.getByText('44 suggested · 1 chosen by you')).toBeVisible()
    await expectSound(pw, 'more matches', run)
  })

  test('the manual picker asks a text without spaces as a SKU, external ID or key first, and the options say what they matched by', async ({ page: pw, context }) => {
    const run = await open(pw, context, { api: { candidates: { truncated: true }, pool: { 101: 30 } } })
    await pw.getByRole('button', { name: 'Link stores for Pepperoni' }).click()
    const dialog = dialogOf(pw)
    await expect(dialog.getByRole('rowheader')).toHaveCount(49)
    await storeRow(dialog, 'Warren – Store 2').getByRole('combobox', { name: 'Item in Warren – Store 2' }).click()
    const reads = (filter) => run.api.calls.filter(call => call.path === `/franchises/${BRAND}/catalog-keys` && call.query.business_id === '101' && filter(call.query))
    // «Pepperoni» is one word: it is looked up as a value first, and by name when nothing has it
    await expect.poll(() => reads(query => query.q).length).toBe(1)
    expect(reads(query => query.match_value)[0].query).toMatchObject({ match_value: 'Pepperoni', type: 'products' })
    // the two matches the API gave say how they matched
    await expect(pw.getByRole('option', { name: /Pepperoni\b.*SKU PEP-01/ }).first()).toBeVisible()
    await expect(pw.getByRole('option', { name: /Pepperoni Spicy.*External ID ext-77/ })).toBeVisible()
    // a value: asked as `match_value`, and the one that has it is there
    const search = pw.getByRole('searchbox', { name: /Search this store/ }).or(pw.getByRole('textbox', { name: /Search this store/ }))
    await search.fill('PSKU-7')
    await expect.poll(() => reads(query => query.match_value === 'PSKU-7').length).toBe(1)
    await expect(pw.getByRole('option', { name: /Pepperoni 7$|Pepperoni 7 / })).toBeVisible()
    // two words are a name: only `q`
    const before = reads(query => query.match_value).length
    await search.fill('Pepperoni 12')
    await expect.poll(() => reads(query => query.q === 'Pepperoni 12').length).toBe(1)
    expect(reads(query => query.match_value).length, 'a name with spaces is not looked up as a value').toBe(before)
    await expectSound(pw, 'picker lookup', run)
  })

  test('Assign key refuses two items that one store sells (its own and one of a shared menu), and sends nothing', async ({ page: pw, context }) => {
    const run = await open(pw, context)
    await showIssues(pw)
    await pw.getByRole('checkbox', { name: 'Select Own sauce in Warren – Store 9' }).check()
    await pw.getByRole('checkbox', { name: 'Select Shared sauce in Warren – Store 9' }).check()
    await pw.getByRole('button', { name: 'Assign key', exact: true }).click()
    const dialog = dialogOf(pw)
    // the two are written in different stores (Store 9 and the owner of the menu, Store 6) but Store 9 would sell both with the key
    await expect(dialog.getByText(/Warren – Store 9 would have this key on more than one item \(Own sauce, Shared sauce\)/)).toBeVisible()
    await expect(assignButton(dialog)).toBeDisabled()
    await shoot(pw, 'seller-conflict-1440-light')
    expect(holderChecks(run.api)).toHaveLength(0)
    expect(bulkCalls(run.api)).toHaveLength(0)
    await expectSound(pw, 'seller conflict', run)
  })

  test('a shared menu owned by a store of this brand that is turned off is not another brand\'s', async ({ page: pw, context }) => {
    const run = await open(pw, context)
    await showIssues(pw)
    await expect(rowOf(pw, /Sauce size/)).toContainText('from the shared menu of Warren – Closed store')
    await expect(rowOf(pw, /Sauce size/)).not.toContainText('Belongs to a shared menu')
    await pw.getByRole('checkbox', { name: 'Select Sauce size in Warren – Store 8' }).check()
    await pw.getByRole('button', { name: 'Assign key', exact: true }).click()
    await dialogOf(pw).getByRole('button', { name: 'Assign key to 1 item' }).click()
    await expect(dialogOf(pw)).toHaveCount(0)
    expect(bulkCalls(run.api)[0].body.items, 'written in the turned off owner, as in any shared menu of the brand').toEqual([target(CLOSED_STORE.id, 'options', 2050, 'sauce-size')])
    // the brand's stores come from the backoffice list, with the brand as `franchise_id` and no `enabled` condition, a hundred at a time
    const list = run.api.calls.filter(call => call.path === '/backoffice/businesses')
    expect(list.length).toBeGreaterThan(0)
    expect(list[0].query).toMatchObject({ params: 'id,name,enabled', page: '1', page_size: '100' })
    expect(JSON.parse(list[0].query.where)).toEqual({ conditions: [{ attribute: 'franchise_id', value: BRAND }], conector: 'AND' })
    expect(run.api.calls.filter(call => call.path === `/franchises/${BRAND}/businesses`), 'the public list is not used').toEqual([])
    await expectSound(pw, 'closed owner', run, { writes: ['PUT /franchises/58/catalog-keys'] })
  })

  test('renaming a key leaves unlinked the store linked through another brand\'s item: it asks to be understood, and the PUT leaves that store out', async ({ page: pw, context }) => {
    const run = await open(pw, context, { api: { candidates: { foreignLinked: true } } })
    await pw.getByRole('button', { name: 'Link stores for Margherita' }).click()
    const dialog = dialogOf(pw)
    await expect(dialog.getByRole('rowheader')).toHaveCount(49)
    // with the key it has, there is nothing to leave unlinked
    await expect(dialog.getByText(/Left unlinked/)).toHaveCount(0)
    await dialog.getByRole('textbox', { name: 'Franchise key' }).fill('margherita-2')
    await expect(dialog.getByRole('alert').filter({ hasText: /Left unlinked: Warren – Store 2\./ })).toBeVisible()
    const ack = dialog.getByRole('checkbox', { name: 'I understand these stores stay unlinked' })
    await expect(ack).not.toBeChecked()
    // the reference and the 43 stores linked through their own items: 44 writes, and the button waits for the person
    await expect(assignButton(dialog)).toHaveText('Assign key to 44 items')
    await expect(assignButton(dialog)).toBeDisabled()
    await shoot(pw, 'unlinked-1440-light')
    await ack.check()
    await expect(assignButton(dialog)).toBeEnabled()
    await assignButton(dialog).click()
    await expect(dialog).toHaveCount(0)
    const items = bulkCalls(run.api)[0].body.items
    expect(items).toHaveLength(44)
    expect(items[0]).toEqual(target(REFERENCE.id, 'products', 501, 'margherita-2'))
    expect(items.some(item => item.entity_id === 3100 || item.business_id === 900), 'the item of the other brand is not written').toBe(false)
    expect(items.map(item => item.entity_id)).toContain(3101)
    await expectSound(pw, 'unlinked', run, { writes: ['PUT /franchises/58/catalog-keys'] })
  })

  test('a key that two of this brand\'s items and one of another brand\'s menu have: «Still conflicts», the window stays and the other brand\'s item gets no DELETE', async ({ page: pw, context }) => {
    const run = await open(pw, context)
    await showIssues(pw)
    await pw.getByRole('button', { name: 'Fix Calzone', exact: true }).click()
    const dialog = dialogOf(pw)
    await expect(dialog.getByRole('radio')).toHaveCount(3)
    await expect(dialog.getByRole('alert').filter({ hasText: /Still conflicts with Calzone family in Mercado Kitchen \(another brand\)/ })).toBeVisible()
    await shoot(pw, 'duplicate-foreign-1440-light')
    await dialog.getByRole('button', { name: 'Keep Calzone', exact: true }).click()
    // only the brand's own other item is cleared; the dialog stays because the clash with the other brand is still there
    await expect.poll(() => deletes(run.api)).toEqual([`/franchises/${BRAND}/catalog-keys/109/products/2061`])
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('alert').filter({ hasText: /Still conflicts with Calzone family/ })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Keep Calzone', exact: true })).toBeDisabled()
    // with nothing of this brand left to clear and no error pending, what keeps the key can be chosen again
    await expect(dialog.getByRole('radio').first()).toBeEnabled()
    expect(deletes(run.api).filter(path => path.endsWith('/2062')), 'no DELETE to the other brand\'s item').toEqual([])
    await expectSound(pw, 'duplicate foreign', run, { writes: [`DELETE /franchises/${BRAND}/catalog-keys/109/products/2061`] })
  })

  test('the keys go in batches of 200, and an item the API could not save is retried alone', async ({ page: pw, context }) => {
    test.setTimeout(120000)
    // 249 stores and the reference item are 250 items: 200 + 50; item 5 of the first batch fails with franchise.catalog_key_error
    const bulk = (items, call) => items.map((_, index) => (call === 1 && index === 5
      ? { index, ok: false, code: 'franchise.catalog_key_error', message: 'The key could not be saved right now.' }
      : { index, ok: true }))
    const run = await open(pw, context, { api: { candidates: { big: 249 }, bulk } })
    await pw.getByRole('button', { name: 'Link stores for Pepperoni' }).click()
    const dialog = dialogOf(pw)
    await expect(dialog.getByRole('rowheader')).toHaveCount(249)
    await assignButton(dialog).click()
    await expect(dialog.getByRole('button', { name: 'Retry failed' })).toBeVisible()
    expect(bulkCalls(run.api).map(call => call.body.items.length), 'two batches').toEqual([200, 50])
    const first = bulkCalls(run.api)[0].body.items
    expect(first[0]).toEqual(target(REFERENCE.id, 'products', 502, 'PEP-01'))
    await expect(dialog.getByRole('alert').filter({ hasText: '1 store could not be linked' })).toBeVisible()
    await expect(storeRow(dialog, 'Big store 5')).toContainText('The key could not be saved right now.')

    await dialog.getByRole('button', { name: 'Retry failed' }).click()
    await expect(dialog).toHaveCount(0)
    expect(bulkCalls(run.api).map(call => call.body.items.length)).toEqual([200, 50, 1])
    expect(bulkCalls(run.api)[2].body.items, 'only the one that failed').toEqual([first[5]])
    expect(first[5]).toEqual(target(1004, 'products', 6004, 'PEP-01'))
    await expectSound(pw, 'batches', run, { writes: Array(3).fill('PUT /franchises/58/catalog-keys') })
  })

  test('a match that belongs to the shared menu of another brand is read only in Link stores', async ({ page: pw, context }) => {
    const run = await open(pw, context, { api: { candidates: { foreign: true } } })
    await pw.getByRole('button', { name: 'Link stores for Pepperoni' }).click()
    const dialog = dialogOf(pw)
    await expect(dialog.getByRole('rowheader')).toHaveCount(49)
    await expect(checkbox(dialog, 'Link Warren – Store 2')).toBeDisabled()
    await expect(storeRow(dialog, 'Warren – Store 2')).toContainText('Belongs to a shared menu of Mercado Kitchen')
    await assignButton(dialog).click()
    await expect.poll(() => bulkCalls(run.api).length).toBe(1)
    const items = bulkCalls(run.api)[0].body.items
    expect(items, 'the reference and the 44 other stores, not the other brand\'s item').toHaveLength(45)
    expect(items.some(item => item.entity_id === 2000 || item.business_id === 900), 'nothing is written to the other brand').toBe(false)
    await expectSound(pw, 'foreign link', run, { writes: ['PUT /franchises/58/catalog-keys'] })
  })

  test('Assign key in bulk sends the selected records; two items of one store are refused before sending', async ({ page: pw, context }) => {
    const run = await open(pw, context)
    await showIssues(pw)
    // 2001 and 2003 are both extras of Store 2: a key names one item per store
    await pw.getByRole('checkbox', { name: 'Select Extra cheese in Warren – Store 2' }).check()
    await pw.getByRole('checkbox', { name: 'Select Cheese on top in Warren – Store 2' }).check()
    await pw.getByRole('button', { name: 'Assign key', exact: true }).click()
    await expect(dialogOf(pw).getByText(/would have this key on more than one item \(Extra cheese, Cheese on top\)/)).toBeVisible()
    await expect(assignButton(dialogOf(pw))).toBeDisabled()
    await dialogOf(pw).getByRole('button', { name: 'Cancel' }).click()
    await pw.getByRole('checkbox', { name: 'Select Cheese on top in Warren – Store 2' }).uncheck()
    await pw.getByRole('checkbox', { name: 'Select Extra cheese in Warren – Store 3' }).check()
    await pw.getByRole('button', { name: 'Assign key', exact: true }).click()
    await dialogOf(pw).getByRole('button', { name: 'Assign key to 2 items' }).click()
    await expect(dialogOf(pw)).toHaveCount(0)
    expect(holderChecks(run.api)).toHaveLength(1)
    expect(holderChecks(run.api)[0].query).toMatchObject({ type: 'extras', match_value: 'extra-cheese' })
    expect(bulkCalls(run.api)).toHaveLength(1)
    expect(bulkCalls(run.api)[0].body).toEqual({ items: [target(101, 'extras', 2001, 'extra-cheese'), target(102, 'extras', 2002, 'extra-cheese')] })
    await expect(rowOf(pw, /Extra cheese/)).toHaveCount(0)
    await expectSound(pw, 'assign in bulk', run, { writes: ['PUT /franchises/58/catalog-keys'] })
  })

  test('a record of a shared menu is keyed in the store that owns the menu', async ({ page: pw, context }) => {
    const run = await open(pw, context)
    await showIssues(pw)
    await pw.getByRole('checkbox', { name: 'Select Size in Warren – Store 5' }).check()
    await pw.getByRole('button', { name: 'Assign key', exact: true }).click()
    await dialogOf(pw).getByRole('button', { name: 'Assign key to 1 item' }).click()
    await expect(dialogOf(pw)).toHaveCount(0)
    expect(bulkCalls(run.api)[0].body.items, 'business_id is the owner (105), not the store (104)').toEqual([target(105, 'options', 2020, 'size')])
    await expectSound(pw, 'shared menu owner', run, { writes: ['PUT /franchises/58/catalog-keys'] })
  })

  test('Clear key asks first and deletes each selected key', async ({ page: pw, context }) => {
    const run = await open(pw, context)
    await showIssues(pw)
    await pw.getByRole('checkbox', { name: 'Select Pepperoni in Warren – Store 4' }).check()
    await pw.getByRole('button', { name: 'Clear key', exact: true }).click()
    expect(deletes(run.api)).toHaveLength(0)
    await pw.getByRole('alertdialog').getByRole('button', { name: 'Clear key' }).click()
    await expect.poll(() => deletes(run.api)).toEqual([`/franchises/${BRAND}/catalog-keys/103/products/2010`])
    await expectSound(pw, 'clear key', run, { writes: [`DELETE /franchises/${BRAND}/catalog-keys/103/products/2010`] })
  })

  test('Clear key counts a record that is already gone (404) as done', async ({ page: pw, context }) => {
    const run = await open(pw, context, { api: { deleteGone: [2010] } })
    await showIssues(pw)
    await pw.getByRole('checkbox', { name: 'Select Pepperoni in Warren – Store 4' }).check()
    await pw.getByRole('button', { name: 'Clear key', exact: true }).click()
    await pw.getByRole('alertdialog').getByRole('button', { name: 'Clear key' }).click()
    await expect(pw.getByText(/Cleared the key of 1 items/)).toBeVisible()
    await expect(pw.getByText(/could not be cleared/)).toHaveCount(0)
    expect(deletes(run.api)).toEqual([`/franchises/${BRAND}/catalog-keys/103/products/2010`])
    await expectSound(pw, 'clear gone', run, { writes: [`DELETE /franchises/${BRAND}/catalog-keys/103/products/2010`] })
  })

  test('a duplicate key of A, B and C: A keeps it, B is deleted, C fails, and the retry deletes only C', async ({ page: pw, context }) => {
    const run = await open(pw, context, { api: { deleteFail: { 2012: 1 } } })
    await showIssues(pw)
    await pw.getByRole('button', { name: 'Fix Pepperoni', exact: true }).click()
    const dialog = dialogOf(pw)
    await expect(dialog.getByRole('radio')).toHaveCount(3)
    await expect(dialog.getByRole('radio', { name: /^Pepperoni\b(?! large| XL)/ })).toBeChecked()
    // the group is read with the key as match value
    expect(run.api.calls.filter(call => call.query.match_value === 'pepperoni' && call.query.business_id === '103').length).toBeGreaterThan(0)
    await shoot(pw, 'duplicate-1440-light')
    await dialog.getByRole('button', { name: 'Keep Pepperoni' }).click()
    await expect(dialog.getByRole('alert').filter({ hasText: /could not be cleared/ })).toContainText('Pepperoni XL')
    expect(deletes(run.api), 'B and C are tried, A never').toEqual([
      `/franchises/${BRAND}/catalog-keys/103/products/2011`,
      `/franchises/${BRAND}/catalog-keys/103/products/2012`
    ])
    // B is gone from the list; the one that keeps the key can't change halfway
    await expect(dialog.getByRole('radio')).toHaveCount(2)
    await expect(dialog.getByRole('radio').first()).toBeDisabled()
    await dialog.getByRole('button', { name: 'Keep Pepperoni' }).click()
    await expect(dialog).toHaveCount(0)
    expect(deletes(run.api), 'the retry deletes only C').toEqual([
      `/franchises/${BRAND}/catalog-keys/103/products/2011`,
      `/franchises/${BRAND}/catalog-keys/103/products/2012`,
      `/franchises/${BRAND}/catalog-keys/103/products/2012`
    ])
    expect(deletes(run.api).filter(path => path.endsWith('/2010')), 'A never gets a DELETE').toEqual([])
    await expectSound(pw, 'duplicate', run, { writes: Array(3).fill(null).map((_, index) => `DELETE /franchises/${BRAND}/catalog-keys/103/products/${index === 0 ? 2011 : 2012}`) })
  })

  test('a record of the shared menu of another brand is never written: no PUT and no DELETE', async ({ page: pw, context }) => {
    const run = await open(pw, context)
    await showIssues(pw)
    await expect(rowOf(pw, /Other size/)).toContainText('Belongs to a shared menu of Mercado Kitchen')
    const foreign = pw.getByRole('checkbox', { name: 'Select Other size in Warren – Store 7' })
    await expect(foreign).toBeDisabled()
    // «select all» leaves it out
    await pw.getByRole('checkbox', { name: 'Select all items on this page' }).check()
    await expect(foreign).not.toBeChecked()
    await expect(pw.getByRole('button', { name: 'Fix Other size' })).toHaveCount(0)
    await expectSound(pw, 'foreign issues', run)
  })

  test('changing the strategy saves product_matching; with SKU only extras and options are linked by hand', async ({ page: pw, context }) => {
    const run = await open(pw, context)
    await pw.getByRole('radio', { name: /^SKU/ }).click()
    await expect(pw.getByText('This applies to every website of this brand, not only one.')).toBeVisible()
    await pw.getByRole('button', { name: 'Save', exact: true }).click()
    await expect.poll(() => run.api.calls.filter(call => call.method === 'POST').map(call => call.body)).toEqual([{ product_matching: 'sku' }])
    await expect(pw.getByRole('button', { name: /^Link stores for/ })).toHaveCount(0)
    await expect(rowOf(pw, /Margherita/)).toContainText('SKU MAR-01')
    await pw.getByRole('tab', { name: 'Extras' }).click()
    await expect(pw.getByRole('button', { name: 'Link stores for Extra cheese' })).toBeVisible()
    await expectSound(pw, 'strategy', run, { writes: [`POST /franchises/${BRAND}`] })
  })

  test('with External ID everything is read only', async ({ page: pw, context }) => {
    const run = await open(pw, context, { api: { strategy: 'external_id' } })
    await expect(rowOf(pw, /Margherita/)).toBeVisible()
    await expect(pw.getByRole('button', { name: /^Link stores for/ })).toHaveCount(0)
    await showIssues(pw)
    await expect(pw.getByText(/External IDs come from your POS/)).toBeVisible()
    await expect(pw.getByRole('checkbox', { name: /^Select / })).toHaveCount(0)
    await expectSound(pw, 'external id', run)
  })

  test('the link of the Builder (`&reference=`) opens the tab comparing with the main store of that website', async ({ page: pw, context }) => {
    const run = await open(pw, context, { query: '&reference=105' })
    await expect(pw.getByRole('combobox', { name: 'Compare with' })).toContainText('Warren – Store 6')
    await expect(rowOf(pw, /Margherita/)).toBeVisible()
    expect(run.api.calls.find(call => call.path === `/franchises/${BRAND}/catalog-coverage`).query.reference_business_id).toBe('105')
    expect(run.api.calls.filter(call => call.path.startsWith('/sites/')), 'the site is never read').toEqual([])
    await shoot(pw, 'by-item-reference-1440-light')
    await expectSound(pw, 'reference', run)
  })

  test('«Compare with» lists the stores that are turned off, marked, and compares with the first one that is on', async ({ page: pw, context }) => {
    const run = await open(pw, context)
    const compare = pw.getByRole('combobox', { name: 'Compare with' })
    await expect(compare).toContainText('Warren – Store 1')
    await compare.click()
    await expect(pw.getByRole('option', { name: 'Warren – Closed store · Disabled' })).toBeVisible()
    await expect(pw.getByRole('option', { name: 'Warren – Store 3', exact: true })).toBeVisible()
    await expectSound(pw, 'compare with disabled', run)
  })

  test('a `?reference=` that is not a store of the brand falls back to the first store and says so', async ({ page: pw, context }) => {
    const run = await open(pw, context, { query: '&reference=999999' })
    await expect(pw.getByRole('combobox', { name: 'Compare with' })).toContainText('Warren – Store 1')
    await expect(pw.getByRole('status').filter({ hasText: /main store isn't in this list/ })).toContainText('Comparing with Warren – Store 1')
    await expect(rowOf(pw, /Margherita/)).toBeVisible()
    expect(run.api.calls.find(call => call.path === `/franchises/${BRAND}/catalog-coverage`).query.reference_business_id).toBe(String(REFERENCE.id))
    await shoot(pw, 'by-item-reference-missing-1440-light')
    await expectSound(pw, 'reference fallback', run)
  })

  test('an item of the shared menu of another brand has no «Link stores» and says whose it is', async ({ page: pw, context }) => {
    const run = await open(pw, context)
    await expect(rowOf(pw, /Mercado soda/)).toContainText('Belongs to a shared menu of Mercado Kitchen')
    await expect(pw.getByRole('button', { name: 'Link stores for Mercado soda' })).toHaveCount(0)
    await expect(pw.getByRole('button', { name: 'Link stores for Pepperoni' })).toBeVisible()
    await expectSound(pw, 'foreign by item', run)
  })
})
