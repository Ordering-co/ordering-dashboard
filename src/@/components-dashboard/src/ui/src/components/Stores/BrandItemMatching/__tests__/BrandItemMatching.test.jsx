/* eslint-disable import/first */
// (dashboard F2): Brand › Item matching. The Product wrappers (RadioGroup, DataTable, Dialog, Select, SelectionBar…) are the
// real ones; `fetch` is a router of canned answers (nothing is sent anywhere) and the session is the one each test sets.
// Covered: no permission (no request at all); a failed load with Retry; shared_menu (no tables, no catalog requests); saving the strategy;
// SKU (products read only, extras with «Link stores») and external ID (all read only); By item with «44 of 49 stores»; the «Link stores» dialog
// with 49 stores and the suggestions marked → the exact bulk PUT; a partial failure and the retry of only the failed stores; a manual choice
// by search; Issues with multiple selection and «Assign key» in bulk; the same key twice in one store (nothing is sent); a shared-menu record
// is keyed in its owner; a duplicate → DELETE of the others; «Clear key»; load errors with Retry.
import React from 'react'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const session = vi.hoisted(() => ({ level: 0 }))

const mockModule = vi.hoisted(() => () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  useApi: () => [{ root: 'https://api.test/v400/en/acme' }],
  useSession: () => [{ token: 'tok', user: { id: 1, level: session.level } }]
}))
vi.mock('../../../../../../index', mockModule)
vi.mock('~components', mockModule)

import { BrandItemMatching } from '../index'
import { LinkStoresDialog } from '../LinkStoresDialog'

const BRAND = { id: 7, name: 'Pizza Norte' }

// ---- the API, as a router: the last route registered for a call wins ----
const routes = []
let calls = []
const on = (method, pattern, handler) => routes.unshift({ method, pattern, handler })
const ok = (result, extra = {}) => ({ error: false, result, ...extra })
// no message: the screen says its own words (with a message it says the API's, as the rest of the Dashboard does)
const failure = (messages = [], status = 400) => ({ __status: status, body: { error: true, result: messages } })

const installFetch = () => {
  calls = []
  routes.length = 0
  global.fetch = vi.fn(async (url, options = {}) => {
    const method = options.method ?? 'GET'
    const parsed = new URL(url)
    const call = {
      method,
      path: parsed.pathname.replace('/v400/en/acme', ''),
      query: Object.fromEntries(parsed.searchParams),
      body: options.body ? JSON.parse(options.body) : undefined
    }
    calls.push(call)
    const route = routes.find(candidate => candidate.method === method && (typeof candidate.pattern === 'string' ? candidate.pattern === call.path : candidate.pattern.test(call.path)))
    const answer = route ? await route.handler(call) : { __status: 404, body: { error: true, result: [`No route ${method} ${call.path}`] } }
    const status = answer?.__status ?? 200
    const body = answer?.__status ? answer.body : answer
    return { ok: status < 400, status, json: async () => body }
  })
  // «who else uses this key?»: nobody, unless a test says otherwise (a test's own route for catalog-keys is registered after this one)
  on('GET', '/franchises/7/catalog-keys', () => ok([], { pagination: { total: 0 } }))
}
const callsTo = (method, pattern) => calls.filter(call => call.method === method && (typeof pattern === 'string' ? call.path === pattern : pattern.test(call.path)))

let brandStores = null // a test that needs another list of the brand's stores (paused ones, …) sets it
const stores = (count) => Array.from({ length: count }, (_, index) => ({ id: index + 1, name: `Store ${index + 1}` }))
const serveBrand = (strategy, storeCount = 3) => {
  on('GET', '/franchises/7', () => ok({ id: 7, product_matching: strategy }))
  // every store of the brand, turned off and paused included: the admin list with a franchise filter and no `enabled` condition
  on('GET', '/backoffice/businesses', () => {
    const list = brandStores ?? stores(storeCount)
    return ok(list, { pagination: { total: list.length } })
  })
}
const coverageRow = (overrides = {}) => ({ entity_id: 3, name: 'Margherita pizza', key: null, covered: 0, total: 49, suggestions_count: 0, ...overrides })
// with franchise keys `match_value` is the key itself (null while there is none); only SKU and external ID rows carry a value of their own
const entry = (overrides = {}) => ({ id: 1, type: 'products', business_id: 2, owner_business_id: 2, parent_id: null, name: 'Item', franchise_key: null, match_value: null, status: 'missing', ...overrides })
const later = () => { let release; const promise = new Promise(resolve => { release = resolve }); return { promise, release } }

const renderTab = () => renderWithProviders(<BrandItemMatching brand={BRAND} />)

beforeEach(() => {
  session.level = 0
  brandStores = null
  installFetch()
})
afterEach(() => { vi.restoreAllMocks() })

describe('permission and load', () => {
  it('says who can manage item matching and asks for nothing when the person is not an administrator', async () => {
    session.level = 5
    renderTab()
    expect(await screen.findByText('Only administrators can manage item matching.')).toBeInTheDocument()
    expect(screen.getByText(/Ask an administrator of this project to review the item matching of Pizza Norte/)).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup')).toBeNull()
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('a failed load says so and Retry asks again', async () => {
    let attempt = 0
    on('GET', '/franchises/7', () => (++attempt === 1 ? failure([], 500) : ok({ product_matching: 'shared_menu' })))
    renderTab()
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("We couldn't load how items match for this brand.")
    await userEvent.click(within(alert).getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('radiogroup', { name: 'Matching strategy' })).toBeInTheDocument()
    expect(callsTo('GET', '/franchises/7')).toHaveLength(2)
  })
})

describe('strategy', () => {
  it('shared_menu: explains it and shows no tables nor asks for any catalog', async () => {
    serveBrand('shared_menu')
    renderTab()
    expect(await screen.findByText('Stores of this brand share their menu')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /^Shared menu/ })).toHaveAttribute('aria-checked', 'true')
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Issues' })).toBeNull()
    expect(calls.map(call => call.path)).toEqual(['/franchises/7'])
  })

  it('saves the new strategy with POST franchises/{id} after saying it applies to every website', async () => {
    serveBrand('shared_menu')
    on('POST', '/franchises/7', () => ok({ id: 7, product_matching: 'franchise_key' }))
    on('GET', '/franchises/7/catalog-coverage', () => ok([], { pagination: { total: 0 } }))
    renderTab()
    const save = await screen.findByRole('button', { name: 'Save' })
    expect(save).toBeDisabled()
    await userEvent.click(screen.getByRole('radio', { name: /^Franchise key/ }))
    expect(screen.getByText('This applies to every website of this brand, not only one.')).toBeInTheDocument()
    expect(callsTo('POST', '/franchises/7')).toHaveLength(0)
    await userEvent.click(save)
    await waitFor(() => expect(callsTo('POST', '/franchises/7')).toHaveLength(1))
    expect(callsTo('POST', '/franchises/7')[0].body).toEqual({ product_matching: 'franchise_key' })
    expect(await screen.findByText('Saved. Every website of this brand uses it now.')).toBeInTheDocument()
    // the views of the new strategy are on screen
    expect(await screen.findByRole('button', { name: 'By item' })).toBeInTheDocument()
  })

  it('a failed save keeps the choice and says it', async () => {
    serveBrand('shared_menu')
    on('POST', '/franchises/7', () => failure([], 500))
    renderTab()
    await userEvent.click(await screen.findByRole('radio', { name: /^SKU/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText("The way items match couldn't be saved. Try again.")).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /^SKU/ })).toHaveAttribute('aria-checked', 'true')
  })

  it('SKU: products are read only («Matches by SKU»), extras and options can be linked', async () => {
    serveBrand('sku')
    on('GET', '/franchises/7/catalog-coverage', ({ query }) => ok(
      query.type === 'products'
        ? [coverageRow({ name: 'Calzone', match_value: 'CZ-1', covered: 49 }), coverageRow({ entity_id: 4, name: 'Plain pizza', match_value: null })]
        : [coverageRow({ entity_id: 9, name: 'Extra cheese', key: 'extra-cheese', covered: 40 })],
      { pagination: { total: 2 } }
    ))
    renderTab()
    const table = await screen.findByRole('table', { name: 'Items and the stores that match them' })
    await within(table).findByText('Calzone')
    expect(within(table).getByRole('columnheader', { name: 'Matches by' })).toBeInTheDocument()
    expect(within(table).getByText('SKU CZ-1')).toBeInTheDocument()
    expect(within(table).getByText('No SKU')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Link stores/ })).toBeNull()

    await userEvent.click(screen.getByRole('tab', { name: 'Extras' }))
    expect(await screen.findByRole('button', { name: 'Link stores for Extra cheese' })).toBeInTheDocument()
  })

  it('External ID: everything is read only, in By item and in Issues', async () => {
    serveBrand('external_id')
    on('GET', '/franchises/7/catalog-coverage', () => ok([coverageRow({ match_value: 'EX-9', covered: 10 })], { pagination: { total: 1 } }))
    on('GET', '/franchises/7/catalog-keys', () => ok([entry({ id: 5, name: 'Calzone', match_value: 'EX-9' })], { pagination: { total: 1 } }))
    renderTab()
    await screen.findByText('Margherita pizza')
    expect(screen.queryByRole('button', { name: /Link stores/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Issues' }))
    expect(await screen.findByText('External IDs come from your POS or integration, so they are read only here.')).toBeInTheDocument()
    await screen.findByText('Calzone')
    expect(screen.queryByRole('checkbox')).toBeNull()
  })
})

describe('By item', () => {
  it('lists the items of the reference store with how many stores have their key', async () => {
    serveBrand('franchise_key', 50)
    on('GET', '/franchises/7/catalog-coverage', () => ok([
      coverageRow({ entity_id: 3, name: 'Margherita pizza', suggestions_count: 41 }),
      coverageRow({ entity_id: 4, name: 'Pepperoni pizza', key: 'pizza-pepperoni', covered: 44, total: 49 }),
      coverageRow({ entity_id: 5, name: 'Lemonade', key: 'lemonade', covered: 49, total: 49 })
    ], { pagination: { total: 3 } }))
    renderTab()
    const table = await screen.findByRole('table', { name: 'Items and the stores that match them' })
    const pepperoni = (await within(table).findByText('Pepperoni pizza')).closest('tr')
    expect(pepperoni).toHaveTextContent('44 of 49 stores')
    expect(pepperoni).toHaveTextContent('pizza-pepperoni')
    expect(pepperoni).toHaveTextContent('Missing in 5 stores')
    expect(within(table).getByText('Margherita pizza').closest('tr')).toHaveTextContent('41 suggestions')
    expect(within(table).getByText('Lemonade').closest('tr')).toHaveTextContent('Matches everywhere')
    // the reference is the first store of the brand and the request says so
    const [coverage] = callsTo('GET', '/franchises/7/catalog-coverage')
    expect(coverage.query).toMatchObject({ reference_business_id: '1', type: 'products', page: '1', page_size: '25' })
    expect(screen.getByRole('combobox', { name: /Compare with/ })).toHaveTextContent('Store 1')
  })

  it('a failed load of the items says it and Retry asks again', async () => {
    serveBrand('franchise_key')
    let attempt = 0
    on('GET', '/franchises/7/catalog-coverage', () => (++attempt === 1 ? failure([], 500) : ok([coverageRow()], { pagination: { total: 1 } })))
    renderTab()
    const alert = await screen.findByText("We couldn't load the items of this store.")
    await userEvent.click(within(alert.closest('[role="alert"]')).getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Margherita pizza')).toBeInTheDocument()
  })

  it('a store with no items says so', async () => {
    serveBrand('franchise_key')
    on('GET', '/franchises/7/catalog-coverage', () => ok([], { pagination: { total: 0 } }))
    renderTab()
    expect(await screen.findByText('This store has no products yet')).toBeInTheDocument()
  })
})

describe('By item, the reference item of another brand and the store that is not in the list', () => {
  it('an item of the shared menu of another brand is read only: no «Link stores», its note instead, and nothing for it is ever written', async () => {
    serveBrand('franchise_key', 5)
    on('GET', '/franchises/7/catalog-coverage', () => ok([
      coverageRow({ entity_id: 3, name: 'Own pizza' }),
      coverageRow({ entity_id: 4, name: 'Foreign pizza', owner_business_id: 90, owner_business_name: 'Other brand store' })
    ], { pagination: { total: 2 } }))
    renderTab()
    await screen.findByText('Foreign pizza')
    expect(screen.getByRole('button', { name: 'Link stores for Own pizza' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Link stores for Foreign pizza' })).toBeNull()
    expect(screen.getByText('Foreign pizza').closest('tr')).toHaveTextContent('Belongs to a shared menu of Other brand store (another brand). Set its key from that brand.')
    expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(0)
  })

  it('says it when the store the website asked for is not in the list, and what it compares with instead', async () => {
    serveBrand('franchise_key', 5)
    on('GET', '/franchises/7/catalog-coverage', () => ok([coverageRow()], { pagination: { total: 1 } }))
    renderWithProviders(<BrandItemMatching brand={BRAND} reference='999' />)
    expect(await screen.findByText("The website's main store isn't in this list. Comparing with Store 1.")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('combobox', { name: /Compare with/ }))
    await userEvent.click(await screen.findByRole('option', { name: 'Store 3' }))
    await waitFor(() => expect(screen.queryByText(/main store isn't in this list/)).toBeNull())
  })
})

describe('By item, the store to compare with', () => {
  it('is the first store that is enabled, and the turned off ones say so in the list', async () => {
    brandStores = [{ id: 1, name: 'Closed', enabled: false }, { id: 2, name: 'Open', enabled: true }, { id: 3, name: 'Other', enabled: true }]
    serveBrand('franchise_key', 3)
    on('GET', '/franchises/7/catalog-coverage', () => ok([coverageRow()], { pagination: { total: 1 } }))
    renderTab()
    await screen.findByText('Margherita pizza')
    expect(callsTo('GET', '/franchises/7/catalog-coverage')[0].query.reference_business_id).toBe('2')
    expect(screen.getByRole('combobox', { name: /Compare with/ })).toHaveTextContent('Open')
    await userEvent.click(screen.getByRole('combobox', { name: /Compare with/ }))
    expect(await screen.findByRole('option', { name: 'Closed · Disabled' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Open' })).toBeInTheDocument()
  })
})

describe('Link stores without a list of the brand’s stores', () => {
  it('judges nothing by absence: the reference item with an owner outside an empty list is still written', async () => {
    on('GET', '/franchises/7/catalog-keys/candidates', () => ok([]))
    on('PUT', '/franchises/7/catalog-keys', ({ body }) => ({ results: body.items.map((_, index) => ({ index, ok: true })) }))
    renderWithProviders(
      <LinkStoresDialog
        ctx={{ root: 'https://api.test/v400/en/acme', token: 'tok' }}
        brand={BRAND}
        strategy='franchise_key'
        type='products'
        item={{ id: 3, name: 'Margherita pizza', key: 'k1', ownerBusinessId: 90 }}
        referenceId={1}
        referenceName='Store 1'
        stores={[]}
        onChanged={() => {}}
        onClose={() => {}}
        onDone={() => {}}
      />
    )
    const field = await screen.findByRole('textbox', { name: 'Franchise key' })
    await userEvent.clear(field)
    await userEvent.type(field, 'k2')
    await userEvent.click(await screen.findByRole('button', { name: 'Assign key to 1 item' }))
    await waitFor(() => expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(1))
    expect(callsTo('PUT', '/franchises/7/catalog-keys')[0].body.items).toEqual([{ business_id: 90, type: 'products', entity_id: 3, key: 'k2' }])
  })
})

describe('Link stores', () => {
  // the reference store is Store 1; Stores 2–42 have an item with the same SKU, Stores 43–50 have none (49 stores in all)
  const serveLinking = ({ bulk } = {}) => {
    serveBrand('franchise_key', 50)
    on('GET', '/franchises/7/catalog-coverage', () => ok([coverageRow({ match_value: 'PZ-MARG', suggestions_count: 41 })], { pagination: { total: 1 } }))
    on('GET', '/franchises/7/catalog-keys/candidates', () => ok(Array.from({ length: 49 }, (_, index) => {
      const id = index + 2
      return {
        business_id: id,
        linked: null,
        candidates: id <= 42 ? [{ entity_id: 100 + id, owner_business_id: id, name: `Pizza margherita ${id}`, key: null, match: 'sku', match_value: 'PZ-MARG' }] : []
      }
    })))
    on('PUT', '/franchises/7/catalog-keys', bulk ?? (({ body }) => ({ results: body.items.map((_, index) => ({ index, ok: true })) })))
  }
  const openDialog = async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'Link stores for Margherita pizza' }))
    return screen.findByRole('dialog', { name: 'Link Margherita pizza in other stores' })
  }

  it('shows the 49 stores with the suggestions marked and assigns the key in one bulk request', async () => {
    serveLinking()
    renderTab()
    const dialog = await openDialog()
    await within(dialog).findByText('Store 42')
    expect(callsTo('GET', '/franchises/7/catalog-keys/candidates')[0].query).toEqual({ reference_business_id: '1', type: 'products', entity_id: '3' })
    expect(within(dialog).getByRole('button', { name: 'All stores (49)' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Without a match (8)' })).toBeInTheDocument()
    expect(within(dialog).getByRole('textbox', { name: 'Franchise key' })).toHaveValue('PZ-MARG')
    expect(within(dialog).getByRole('checkbox', { name: 'Link Store 2' })).toBeChecked()
    expect(within(dialog).getByRole('checkbox', { name: 'Link Store 42' })).toBeChecked()
    expect(within(dialog).getByRole('checkbox', { name: 'Link Store 43' })).toBeDisabled()
    expect(within(dialog).getAllByText('Same SKU · PZ-MARG')).toHaveLength(41)
    expect(within(dialog).getByText('41 suggested · 0 chosen by you')).toBeInTheDocument()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Assign key to 42 items' }))
    await waitFor(() => expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(1))
    const { body } = callsTo('PUT', '/franchises/7/catalog-keys')[0]
    expect(body.items).toHaveLength(42)
    // the reference item first, then the 41 suggestions, each in the store of its record
    expect(body.items[0]).toEqual({ business_id: 1, type: 'products', entity_id: 3, key: 'PZ-MARG' })
    expect(body.items[1]).toEqual({ business_id: 2, type: 'products', entity_id: 102, key: 'PZ-MARG' })
    expect(body.items[41]).toEqual({ business_id: 42, type: 'products', entity_id: 142, key: 'PZ-MARG' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await screen.findByText('The key PZ-MARG is assigned to 42 items.')).toBeInTheDocument()
    // the list is asked again to show the new coverage
    expect(callsTo('GET', '/franchises/7/catalog-coverage').length).toBeGreaterThanOrEqual(2)
  })

  it('a store that fails says why and «Retry failed» sends only the failed ones', async () => {
    let attempt = 0
    serveLinking({
      bulk: ({ body }) => ({
        results: body.items.map((item, index) => (
          ++attempt <= 42 && [5, 6].includes(item.business_id)
            ? { index, ok: false, code: 'franchise.catalog_key_duplicate', message: 'Duplicate' }
            : { index, ok: true }
        ))
      })
    })
    renderTab()
    const dialog = await openDialog()
    await within(dialog).findByText('Store 42')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Assign key to 42 items' }))

    expect(await within(dialog).findByText('2 stores could not be linked. Each row says why.')).toBeInTheDocument()
    expect(within(dialog).getAllByText('Another item of that store already uses this key.')).toHaveLength(2)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    // the ones that went through are done and out of the selection
    expect(within(dialog).getByRole('checkbox', { name: 'Link Store 2' })).toBeDisabled()
    expect(within(dialog).getByRole('checkbox', { name: 'Link Store 5' })).toBeChecked()
    // the key can't change now: some stores already hold it
    expect(within(dialog).getByRole('textbox', { name: 'Franchise key' })).toBeDisabled()
    expect(within(dialog).getByText(/The key can’t change after some stores were saved/)).toBeInTheDocument()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Retry failed' }))
    await waitFor(() => expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(2))
    const retry = callsTo('PUT', '/franchises/7/catalog-keys')[1].body
    expect(retry.items.map(item => item.business_id)).toEqual([5, 6])
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    // the notice counts everything that was written, the first attempt and the retry (40 + 2 + the reference item), not just the last batch
    expect(await screen.findByText('The key PZ-MARG is assigned to 42 items.')).toBeInTheDocument()
  })

  it('unmarking a suggestion leaves that store out of the request', async () => {
    serveLinking()
    renderTab()
    const dialog = await openDialog()
    await userEvent.click(await within(dialog).findByRole('checkbox', { name: 'Link Store 7' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Assign key to 41 items' }))
    await waitFor(() => expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(1))
    expect(callsTo('PUT', '/franchises/7/catalog-keys')[0].body.items.some(item => item.business_id === 7)).toBe(false)
  })

  it('a store with no suggestion is looked up in its own catalog, starting with the item name, and chosen by hand', async () => {
    serveLinking()
    on('GET', '/franchises/7/catalog-keys', ({ query }) => ok(
      [entry({ id: 777, type: 'products', business_id: Number(query.business_id), owner_business_id: Number(query.business_id), name: 'Margherita (12")', franchise_key: 'marg-12', status: 'assigned' })],
      { pagination: { total: 1 } }
    ))
    renderTab()
    const dialog = await openDialog()
    const picker = await within(dialog).findByRole('combobox', { name: /Item in Store 43/ })
    await userEvent.click(picker)
    await waitFor(() => expect(callsTo('GET', '/franchises/7/catalog-keys').length).toBeGreaterThan(0))
    expect(callsTo('GET', '/franchises/7/catalog-keys')[0].query).toMatchObject({ business_id: '43', type: 'products', q: 'Margherita pizza' })
    await userEvent.click(await screen.findByRole('option', { name: /Margherita \(12"\)/ }))

    expect(within(dialog).getByRole('checkbox', { name: 'Link Store 43' })).toBeChecked()
    expect(within(dialog).getByText('Has key marg-12 · will be replaced')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Assign key to 43 items' }))
    await waitFor(() => expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(1))
    expect(callsTo('PUT', '/franchises/7/catalog-keys')[0].body.items.at(-1)).toEqual({ business_id: 43, type: 'products', entity_id: 777, key: 'PZ-MARG' })
  })

  // a small brand: Store 1 is the reference; each test says what the other stores have
  const serveStores = ({ item, candidates }) => {
    serveBrand('franchise_key', 5)
    on('GET', '/franchises/7/catalog-coverage', () => ok([coverageRow({ total: 4, ...item })], { pagination: { total: 1 } }))
    on('GET', '/franchises/7/catalog-keys/candidates', () => ok(candidates))
    on('PUT', '/franchises/7/catalog-keys', ({ body }) => ({ results: body.items.map((_, index) => ({ index, ok: true })) }))
  }
  const bulkBody = () => callsTo('PUT', '/franchises/7/catalog-keys')[0].body

  it('a candidate that already has ANOTHER key is not marked by itself: the person marks it, and the dialog says so', async () => {
    serveStores({
      item: { key: 'pizza-k' },
      candidates: [
        { business_id: 2, linked: null, candidates: [{ entity_id: 201, owner_business_id: 2, name: 'Pizza two', key: 'old-key', match: 'sku', match_value: 'S1' }] },
        { business_id: 3, linked: null, candidates: [{ entity_id: 301, owner_business_id: 3, name: 'Pizza three', key: null, match: 'sku', match_value: 'S1' }] }
      ]
    })
    renderTab()
    const dialog = await openDialog()
    await within(dialog).findByText('Store 3')
    expect(within(dialog).getByRole('checkbox', { name: 'Link Store 2' })).not.toBeChecked()
    expect(within(dialog).getByRole('checkbox', { name: 'Link Store 3' })).toBeChecked()
    expect(within(dialog).getByText('Has key old-key · mark it to replace it')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Assign key to 1 item' }))
    await waitFor(() => expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(1))
    expect(bulkBody().items).toEqual([{ business_id: 3, type: 'products', entity_id: 301, key: 'pizza-k' }]) // Store 2 was left alone
  })

  it('marking it replaces the key, and says it will', async () => {
    serveStores({
      item: { key: 'pizza-k' },
      candidates: [{ business_id: 2, linked: null, candidates: [{ entity_id: 201, owner_business_id: 2, name: 'Pizza two', key: 'old-key', match: 'sku', match_value: 'S1' }] }]
    })
    renderTab()
    const dialog = await openDialog()
    await userEvent.click(await within(dialog).findByRole('checkbox', { name: 'Link Store 2' }))
    expect(within(dialog).getByText('Has key old-key · will be replaced')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Assign key to 1 item' }))
    await waitFor(() => expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(1))
    expect(bulkBody().items).toEqual([{ business_id: 2, type: 'products', entity_id: 201, key: 'pizza-k' }])
  })

  // Store 2 sells from the shared menu of Store 5, Stores 3 and 4 from the one of Store 3: the key of a record is written in its owner
  const sharedCandidates = [
    { business_id: 2, business_name: 'Store 2', linked: { entity_id: 201, owner_business_id: 5, name: 'Shared A', key: 'k1' }, candidates: [] },
    { business_id: 3, linked: null, candidates: [{ entity_id: 202, owner_business_id: 3, name: 'Shared B', key: null, match: 'sku', match_value: 'S2' }] },
    { business_id: 4, linked: null, candidates: [{ entity_id: 202, owner_business_id: 3, name: 'Shared B', key: null, match: 'sku', match_value: 'S2' }] }
  ]

  it('a store that is linked already is done, and the records of a shared menu are written once, in their owner', async () => {
    serveStores({ item: { key: 'k1', covered: 1 }, candidates: sharedCandidates })
    renderTab()
    const dialog = await openDialog()
    await within(dialog).findByText('Store 4')
    expect(within(dialog).getByRole('checkbox', { name: 'Link Store 2' })).toBeDisabled()
    expect(within(dialog).getAllByText('Linked')).toHaveLength(1)
    // Stores 3 and 4 are the same record of the shared menu: one write
    await userEvent.click(within(dialog).getByRole('button', { name: 'Assign key to 1 item' }))
    await waitFor(() => expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(1))
    expect(bulkBody().items).toEqual([{ business_id: 3, type: 'products', entity_id: 202, key: 'k1' }])
  })

  it('changing the key of an item that has one marks the stores already linked to rewrite them, and says so', async () => {
    serveStores({ item: { key: 'k1', covered: 1 }, candidates: sharedCandidates })
    renderTab()
    const dialog = await openDialog()
    const field = await within(dialog).findByRole('textbox', { name: 'Franchise key' })
    await within(dialog).findByText('Store 4')
    await userEvent.clear(field)
    await userEvent.type(field, 'k2')
    expect(within(dialog).getByText('Changing the key also rewrites it in the 1 store that is already linked.')).toBeInTheDocument()
    expect(within(dialog).getByRole('checkbox', { name: 'Link Store 2' })).toBeChecked()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Assign key to 3 items' }))
    await waitFor(() => expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(1))
    expect(bulkBody().items).toEqual([
      { business_id: 1, type: 'products', entity_id: 3, key: 'k2' }, // the reference item
      { business_id: 5, type: 'products', entity_id: 201, key: 'k2' }, // the linked one, in its owner
      { business_id: 3, type: 'products', entity_id: 202, key: 'k2' } // Stores 3 and 4 together
    ])
  })

  it('an item without a key is proposed the SKU its equivalents share, and a store off the list is named by the data', async () => {
    serveStores({
      item: {},
      candidates: [
        { business_id: 2, business_name: 'Closed store', linked: null, candidates: [{ entity_id: 201, owner_business_id: 2, name: 'Pizza two', key: null, match: 'sku', match_value: 'PZ-X' }] },
        { business_id: 77, linked: null, candidates: [] }
      ]
    })
    renderTab()
    const dialog = await openDialog()
    expect(await within(dialog).findByText('Closed store')).toBeInTheDocument()
    expect(within(dialog).getByText('Store #77')).toBeInTheDocument()
    expect(within(dialog).getByRole('textbox', { name: 'Franchise key' })).toHaveValue('PZ-X')
  })

  it('the item that opened the dialog keeps the focus after saving, and the table takes it when that row is gone', async () => {
    serveStores({ item: {}, candidates: [{ business_id: 2, linked: null, candidates: [{ entity_id: 201, owner_business_id: 2, name: 'Pizza two', key: null, match: 'sku', match_value: 'S1' }] }] })
    let reads = 0
    on('GET', '/franchises/7/catalog-coverage', () => ok(++reads === 1 ? [coverageRow()] : [], { pagination: { total: reads === 1 ? 1 : 0 } }))
    renderTab()
    const dialog = await openDialog()
    await userEvent.click(await within(dialog).findByRole('button', { name: /Assign key to/ }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.querySelector('.odc-brand-im-table')).toHaveFocus(), { timeout: 3000 })
  })

  it('nothing can be saved until the comparison of the stores came back: not while it loads, not after it failed', async () => {
    serveBrand('franchise_key', 5)
    on('GET', '/franchises/7/catalog-coverage', () => ok([coverageRow({ key: 'pizza-k' })], { pagination: { total: 1 } }))
    const held = later()
    let attempt = 0
    on('GET', '/franchises/7/catalog-keys/candidates', async () => {
      if (++attempt === 1) { await held.promise; return failure([], 500) }
      return ok([{ business_id: 2, linked: null, candidates: [] }])
    })
    on('PUT', '/franchises/7/catalog-keys', () => ({ results: [{ index: 0, ok: true }] }))
    renderTab()
    const dialog = await openDialog()
    const field = await within(dialog).findByRole('textbox', { name: 'Franchise key' })
    await userEvent.clear(field)
    await userEvent.type(field, 'new-key')
    // the reference item alone would be written with the new key: the dialog does not allow it while it does not know the stores
    const assign = within(dialog).getByRole('button', { name: 'Assign key to 1 item' })
    expect(assign).toBeDisabled()
    held.release()
    await within(dialog).findByText("We couldn't compare the stores.")
    expect(within(dialog).getByRole('button', { name: 'Assign key to 1 item' })).toBeDisabled()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Assign key to 1 item' }))
    expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(0)
    // Retry and it can be saved
    await userEvent.click(within(within(dialog).getByText("We couldn't compare the stores.").closest('[role="alert"]')).getByRole('button', { name: 'Retry' }))
    await within(dialog).findByText('Store 2')
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Assign key to 1 item' })).toBeEnabled())
  })

  it('before saving it looks for the other items that already use the key and asks for «Link these too»', async () => {
    serveStores({
      item: { key: 'pizza-k' },
      candidates: [{ business_id: 2, linked: null, candidates: [{ entity_id: 201, owner_business_id: 2, name: 'Pizza two', key: null, match: 'sku', match_value: 'S1' }] }]
    })
    on('GET', '/franchises/7/catalog-keys', ({ query }) => ok(
      [entry({ id: 900, type: 'products', business_id: 5, owner_business_id: 5, business_name: 'Store 5', name: 'Other pizza', franchise_key: query.match_value, status: 'assigned' })],
      { pagination: { total: 1 } }
    ))
    renderTab()
    const dialog = await openDialog()
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Assign key to 1 item' }))
    const warning = await within(dialog).findByText(/1 item of another store already uses this key/)
    expect(warning.closest('[role="alert"]')).toHaveTextContent('Other pizza · Store 5 · ID 900')
    expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(0)
    expect(callsTo('GET', '/franchises/7/catalog-keys').at(-1).query).toMatchObject({ match_value: 'pizza-k', type: 'products', strategy: 'franchise_key' })
    // the same button, now explicit
    await userEvent.click(within(dialog).getByRole('button', { name: 'Link these too' }))
    await waitFor(() => expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(1))
    expect(bulkBody().items).toEqual([{ business_id: 2, type: 'products', entity_id: 201, key: 'pizza-k' }])
  })

  it('does not ask when the only items that use the key are the ones being linked, and does not save when the check fails', async () => {
    serveStores({
      item: { key: 'pizza-k' },
      candidates: [{ business_id: 2, linked: { entity_id: 200, owner_business_id: 2, name: 'Already', key: 'pizza-k' }, candidates: [] }, { business_id: 3, linked: null, candidates: [{ entity_id: 301, owner_business_id: 3, name: 'Pizza three', key: null, match: 'sku', match_value: 'S1' }] }]
    })
    on('GET', '/franchises/7/catalog-keys', () => ok([entry({ id: 200, business_id: 2, owner_business_id: 2, name: 'Already', franchise_key: 'pizza-k', status: 'assigned' })], { pagination: { total: 1 } }))
    renderTab()
    const dialog = await openDialog()
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Assign key to 1 item' }))
    await waitFor(() => expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(1)) // the one already linked is not «another»
  })

  it('a check that fails sends nothing and says so', async () => {
    serveStores({ item: { key: 'pizza-k' }, candidates: [{ business_id: 2, linked: null, candidates: [{ entity_id: 201, owner_business_id: 2, name: 'Pizza two', key: null, match: 'sku', match_value: 'S1' }] }] })
    on('GET', '/franchises/7/catalog-keys', () => failure([], 500))
    renderTab()
    const dialog = await openDialog()
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Assign key to 1 item' }))
    expect(await within(dialog).findByText(/We couldn't check which other items use this key/)).toBeInTheDocument()
    expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(0)
  })

  it('a record of the shared menu of another brand is read only and named, never written', async () => {
    serveStores({
      item: { key: 'pizza-k' },
      candidates: [
        { business_id: 2, linked: null, candidates: [{ entity_id: 201, owner_business_id: 90, owner_business_name: 'Other brand store', name: 'Pizza two', key: null, match: 'sku', match_value: 'S1' }] },
        { business_id: 3, linked: null, candidates: [{ entity_id: 301, owner_business_id: 3, name: 'Pizza three', key: null, match: 'sku', match_value: 'S1' }] }
      ]
    })
    renderTab()
    const dialog = await openDialog()
    await within(dialog).findByText('Store 3')
    expect(within(dialog).getByRole('checkbox', { name: 'Link Store 2' })).toBeDisabled()
    expect(dialog).toHaveTextContent('Belongs to a shared menu of Other brand store (another brand). Set its key from that brand.')
    expect(within(dialog).queryByRole('link')).toBeNull() // no way to that brand: its id is not something the API gives
    await userEvent.click(within(dialog).getByRole('button', { name: 'Assign key to 1 item' }))
    await waitFor(() => expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(1))
    expect(bulkBody().items).toEqual([{ business_id: 3, type: 'products', entity_id: 301, key: 'pizza-k' }])
  })

  it('with more matches than the API sends for a store, the picker stays open and says to search by name, SKU or external ID', async () => {
    serveStores({
      item: { key: 'pizza-k' },
      candidates: [{ business_id: 2, truncated: true, linked: null, candidates: [{ entity_id: 201, owner_business_id: 2, name: 'Pizza two', key: null, match: 'sku', match_value: 'S1' }] }]
    })
    renderTab()
    const dialog = await openDialog()
    expect(await within(dialog).findByRole('combobox', { name: /Item in Store 2/ })).toBeInTheDocument()
    expect(within(dialog).getByText('More matches: search by name, SKU or external ID')).toBeInTheDocument()
  })

  it('the picker pages its results and tells the records apart in the text of each option (SKU or external ID, and ID)', async () => {
    serveStores({ item: { key: 'pizza-k' }, candidates: [{ business_id: 2, linked: null, candidates: [] }] })
    on('GET', '/franchises/7/catalog-keys', ({ query }) => {
      const first = query.page === '2' ? 21 : 1
      const count = query.page === '2' ? 5 : 20
      return ok(
        Array.from({ length: count }, (_, index) => entry({ id: 700 + first + index, business_id: 2, owner_business_id: 2, name: 'Margherita', match_value: `MG-${first + index}`, status: 'missing' })),
        { pagination: { total: 25 } }
      )
    })
    renderTab()
    const dialog = await openDialog()
    await userEvent.click(await within(dialog).findByRole('combobox', { name: /Item in Store 2/ }))
    expect(await screen.findByRole('option', { name: /Margherita.*ID 701/ })).toBeInTheDocument()
    expect(screen.getAllByRole('option')).toHaveLength(20)
    await userEvent.click(screen.getByRole('button', { name: 'Load more' }))
    expect(await screen.findByRole('option', { name: /Margherita.*ID 725/ })).toBeInTheDocument()
    expect(screen.getAllByRole('option')).toHaveLength(25)
    expect(callsTo('GET', '/franchises/7/catalog-keys').at(-1).query).toMatchObject({ page: '2', business_id: '2', type: 'products' })
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull()
  })

  it('while it checks who else uses the key the window is busy: nothing can be changed or closed, and a window that went never sends', async () => {
    serveStores({ item: { key: 'pizza-k' }, candidates: [{ business_id: 2, linked: null, candidates: [{ entity_id: 201, owner_business_id: 2, name: 'Pizza two', key: null, match: 'sku', match_value: 'S1' }] }] })
    const held = later()
    on('GET', '/franchises/7/catalog-keys', async () => { await held.promise; return ok([], { pagination: { total: 0 } }) })
    const view = renderTab()
    const dialog = await openDialog()
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Assign key to 1 item' }))
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled())
    expect(within(dialog).getByRole('textbox', { name: 'Franchise key' })).toBeDisabled()
    expect(within(dialog).getByRole('checkbox', { name: 'Link Store 2' })).toBeDisabled()
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    // the window is gone before the check answers: nothing is sent
    view.unmount()
    held.release()
    await new Promise(resolve => setTimeout(resolve, 30))
    expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(0)
  })

  it('a store that rewrites the old key can’t be unmarked, and the notice counts the stores that are really marked (not those of another brand)', async () => {
    serveStores({
      item: { key: 'k1', covered: 2 },
      candidates: [
        { business_id: 2, linked: { entity_id: 201, owner_business_id: 5, name: 'Own', key: 'k1' }, candidates: [] },
        { business_id: 3, linked: { entity_id: 301, owner_business_id: 90, owner_business_name: 'Other brand store', name: 'Foreign', key: 'k1' }, candidates: [] }
      ]
    })
    renderTab()
    const dialog = await openDialog()
    const field = await within(dialog).findByRole('textbox', { name: 'Franchise key' })
    await within(dialog).findByText('Store 3')
    await userEvent.clear(field)
    await userEvent.type(field, 'k2')
    const own = within(dialog).getByRole('checkbox', { name: 'Link Store 2' })
    expect(own).toBeChecked()
    expect(own).toBeDisabled() // it is not optional
    expect(within(dialog).getByRole('checkbox', { name: 'Link Store 3' })).not.toBeChecked() // another brand's: never written
    expect(within(dialog).getByText('Changing the key also rewrites it in the 1 store that is already linked.')).toBeInTheDocument()
  })

  it('a key that other items already use in the same store and type as a target is a conflict (it would be refused): not offered to link, and sending waits until the key or the selection changes', async () => {
    serveStores({
      item: { key: 'pizza-k' },
      candidates: [
        { business_id: 2, linked: null, candidates: [{ entity_id: 201, owner_business_id: 2, name: 'Pizza two', key: null, match: 'sku', match_value: 'S1' }] },
        { business_id: 3, linked: null, candidates: [{ entity_id: 301, owner_business_id: 3, name: 'Pizza three', key: null, match: 'sku', match_value: 'S1' }] }
      ]
    })
    on('GET', '/franchises/7/catalog-keys', () => ok([entry({ id: 900, type: 'products', business_id: 2, owner_business_id: 2, business_name: 'Store 2', name: 'Already in two', franchise_key: 'pizza-k', status: 'assigned' })], { pagination: { total: 1 } }))
    renderTab()
    const dialog = await openDialog()
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Assign key to 2 items' }))
    const alert = await within(dialog).findByText(/already use this key in a store where another item would get it/)
    expect(alert.closest('[role="alert"]')).toHaveTextContent('Already in two · Store 2 · ID 900')
    expect(within(dialog).queryByRole('button', { name: 'Link these too' })).toBeNull()
    expect(within(dialog).getByRole('button', { name: 'Assign key to 2 items' })).toBeDisabled()
    expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(0)
    // leaving that store out settles it
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Link Store 2' }))
    expect(within(dialog).queryByText(/already use this key in a store where/)).toBeNull()
    expect(within(dialog).getByRole('button', { name: 'Assign key to 1 item' })).toBeEnabled()
  })

  it('«Load more» waits for the page that is loading: a second click asks for nothing', async () => {
    serveStores({ item: { key: 'pizza-k' }, candidates: [{ business_id: 2, linked: null, candidates: [] }] })
    const held = later()
    on('GET', '/franchises/7/catalog-keys', async ({ query }) => {
      if (query.page === '2') await held.promise
      return ok(Array.from({ length: 20 }, (_, index) => entry({ id: 800 + (query.page === '2' ? 20 : 0) + index, business_id: 2, owner_business_id: 2, name: 'Margherita' })), { pagination: { total: 40 } })
    })
    renderTab()
    const dialog = await openDialog()
    await userEvent.click(await within(dialog).findByRole('combobox', { name: /Item in Store 2/ }))
    const more = await screen.findByRole('button', { name: 'Load more' })
    await userEvent.click(more)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Load more' })).toBeDisabled())
    await userEvent.click(screen.getByRole('button', { name: 'Load more' }))
    held.release()
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(40))
    expect(callsTo('GET', '/franchises/7/catalog-keys').filter(call => call.query.page === '2')).toHaveLength(1)
  })

  it('renaming a key: the stores that use an item of another brand can’t be rewritten, they are named, and the person has to confirm before anything is sent', async () => {
    serveStores({
      item: { key: 'k1', covered: 2 },
      candidates: [
        { business_id: 2, linked: { entity_id: 201, owner_business_id: 5, name: 'Own', key: 'k1' }, candidates: [] },
        { business_id: 3, linked: { entity_id: 301, owner_business_id: 90, owner_business_name: 'Other brand store', name: 'Foreign', key: 'k1' }, candidates: [] }
      ]
    })
    renderTab()
    const dialog = await openDialog()
    const field = await within(dialog).findByRole('textbox', { name: 'Franchise key' })
    await within(dialog).findByText('Store 3')
    // the same key: nothing to say
    expect(within(dialog).queryByText(/Left unlinked/)).toBeNull()
    await userEvent.clear(field)
    await userEvent.type(field, 'k2')
    expect(await within(dialog).findByText('Left unlinked: Store 3. Their item belongs to the shared menu of another brand, so it keeps the old key.')).toBeInTheDocument()
    const send = within(dialog).getByRole('button', { name: 'Assign key to 2 items' })
    expect(send).toBeDisabled()
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'I understand these stores stay unlinked' }))
    expect(send).toBeEnabled()
    await userEvent.click(send)
    await waitFor(() => expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(1))
    expect(bulkBody().items).toEqual([
      { business_id: 1, type: 'products', entity_id: 3, key: 'k2' },
      { business_id: 5, type: 'products', entity_id: 201, key: 'k2' } // the one of another brand is never written
    ])
  })

  it('the options say what each candidate matched by (SKU or external ID), and what is typed as a code is looked up as one before it is looked up as a name', async () => {
    serveStores({
      item: { key: 'pizza-k' },
      candidates: [{
        business_id: 2,
        truncated: true,
        linked: null,
        candidates: [
          { entity_id: 201, owner_business_id: 2, name: 'By sku', key: null, match: 'sku', match_value: 'S-1' },
          { entity_id: 202, owner_business_id: 2, name: 'By external', key: null, match: 'external_id', match_value: 'X-9' }
        ]
      }]
    })
    on('GET', '/franchises/7/catalog-keys', ({ query }) => ok(
      query.match_value === 'MG-5' ? [entry({ id: 905, business_id: 2, owner_business_id: 2, name: 'Found by code', match_value: 'MG-5' })] : [],
      { pagination: { total: query.match_value === 'MG-5' ? 1 : 0 } }
    ))
    renderTab()
    const dialog = await openDialog()
    await userEvent.click(await within(dialog).findByRole('combobox', { name: /Item in Store 2/ }))
    expect(await screen.findByRole('option', { name: /By sku.*SKU S-1.*ID 201/ })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /By external.*External ID X-9.*ID 202/ })).toBeInTheDocument()
    const search = screen.getByPlaceholderText('Search this store’s items')
    await userEvent.clear(search)
    await userEvent.type(search, 'MG-5')
    expect(await screen.findByRole('option', { name: /Found by code/ }, { timeout: 3000 })).toBeInTheDocument()
    const asked = callsTo('GET', '/franchises/7/catalog-keys').filter(call => call.query.match_value === 'MG-5')
    expect(asked.length).toBeGreaterThan(0)
    expect(asked[0].query.q).toBeUndefined()
    // a word that no item has as a code is a name
    await userEvent.clear(search)
    await userEvent.type(search, 'Lemonade')
    await waitFor(() => expect(callsTo('GET', '/franchises/7/catalog-keys').some(call => call.query.q === 'Lemonade')).toBe(true), { timeout: 3000 })
    expect(callsTo('GET', '/franchises/7/catalog-keys').some(call => call.query.match_value === 'Lemonade')).toBe(true) // asked first
  })

  it('a one-word search joins what has it as a code and what has it as a name, each item once', async () => {
    serveStores({ item: { key: 'pizza-k' }, candidates: [{ business_id: 2, linked: null, candidates: [] }] })
    on('GET', '/franchises/7/catalog-keys', ({ query }) => {
      if (query.match_value === 'Lemonade') return ok([entry({ id: 1, business_id: 2, owner_business_id: 2, name: 'Lemonade classic' })], { pagination: { total: 1 } })
      if (query.q === 'Lemonade') return ok([entry({ id: 1, business_id: 2, owner_business_id: 2, name: 'Lemonade classic' }), entry({ id: 2, business_id: 2, owner_business_id: 2, name: 'Pink Lemonade' })], { pagination: { total: 2 } })
      return ok([], { pagination: { total: 0 } })
    })
    renderTab()
    const dialog = await openDialog()
    await userEvent.click(await within(dialog).findByRole('combobox', { name: /Item in Store 2/ }))
    const search = screen.getByPlaceholderText('Search this store’s items')
    await userEvent.clear(search)
    await userEvent.type(search, 'Lemonade')
    expect(await screen.findByRole('option', { name: /Pink Lemonade/ }, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getAllByRole('option')).toHaveLength(2) // «Lemonade classic» came from both, once
  })

  it('an invalid key waits: nothing is sent', async () => {
    serveLinking()
    renderTab()
    const dialog = await openDialog()
    const field = await within(dialog).findByRole('textbox', { name: 'Franchise key' })
    await userEvent.clear(field)
    expect(await within(dialog).findByText('Enter a key.')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /Assign key to/ })).toBeDisabled()
    expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(0)
  })

  it('a failed comparison says it and Retry asks again', async () => {
    serveBrand('franchise_key', 50)
    on('GET', '/franchises/7/catalog-coverage', () => ok([coverageRow()], { pagination: { total: 1 } }))
    let attempt = 0
    on('GET', '/franchises/7/catalog-keys/candidates', () => (++attempt === 1 ? failure([], 500) : ok([{ business_id: 2, linked: null, candidates: [] }])))
    renderTab()
    const dialog = await openDialog()
    const alert = await within(dialog).findByText("We couldn't compare the stores.")
    await userEvent.click(within(alert.closest('[role="alert"]')).getByRole('button', { name: 'Retry' }))
    expect(await within(dialog).findByText('Store 2')).toBeInTheDocument()
  })
})

describe('Issues', () => {
  const openIssues = async (strategy = 'franchise_key') => {
    serveBrand(strategy, 12)
    on('GET', '/franchises/7/catalog-coverage', () => ok([], { pagination: { total: 0 } }))
    renderTab()
    await userEvent.click(await screen.findByRole('button', { name: 'Issues' }))
    return screen.findByRole('table', { name: 'Items that need attention' })
  }
  const issues = [
    entry({ id: 11, business_id: 2, owner_business_id: 2, name: 'Margherita pizza' }),
    entry({ id: 12, business_id: 3, owner_business_id: 3, name: 'Pizza margherita' }),
    entry({ id: 13, business_id: 3, owner_business_id: 3, name: 'Margherita XL' }),
    entry({ id: 14, business_id: 4, owner_business_id: 1, name: 'Extra cheese', type: 'extras' })
  ]

  it('asks for status=issues with the strategy, shows one row per record and store, and names the owner of a shared menu', async () => {
    on('GET', '/franchises/7/catalog-keys', () => ok(issues, { pagination: { total: 4 } }))
    const table = await openIssues()
    await within(table).findByText('Margherita pizza')
    const [request] = callsTo('GET', '/franchises/7/catalog-keys')
    expect(request.query).toMatchObject({ status: 'issues', strategy: 'franchise_key', page: '1', page_size: '25' })
    expect(request.query.business_id).toBeUndefined()
    expect(within(table).getAllByText('No key')).toHaveLength(4)
    // with franchise keys there is no SKU or external ID column: `match_value` would be the key itself
    expect(within(table).queryByRole('columnheader', { name: 'SKU or external ID' })).toBeNull()
    expect(within(table).getByText('Extra cheese').closest('tr')).toHaveTextContent('from the shared menu of Store 1')
  })

  it('the filters go to the request', async () => {
    on('GET', '/franchises/7/catalog-keys', () => ok(issues, { pagination: { total: 4 } }))
    await openIssues()
    await userEvent.click(screen.getByRole('combobox', { name: /Problem/ }))
    await userEvent.click(await screen.findByRole('option', { name: 'Duplicate key' }))
    await waitFor(() => expect(callsTo('GET', '/franchises/7/catalog-keys').at(-1).query.status).toBe('duplicate'))
    await userEvent.click(screen.getByRole('combobox', { name: /Type/ }))
    await userEvent.click(await screen.findByRole('option', { name: 'Extras' }))
    await waitFor(() => expect(callsTo('GET', '/franchises/7/catalog-keys').at(-1).query).toMatchObject({ status: 'duplicate', type: 'extras' }))
  })

  it('selects several rows and assigns one key to all of them in a single bulk request; a shared-menu record goes to its owner', async () => {
    on('GET', '/franchises/7/catalog-keys', () => ok([issues[0], issues[1], issues[3]], { pagination: { total: 3 } }))
    on('PUT', '/franchises/7/catalog-keys', ({ body }) => ({ results: body.items.map((_, index) => ({ index, ok: true })) }))
    const table = await openIssues()
    await within(table).findByText('Margherita pizza')
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Select Margherita pizza in Store 2' }))
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Select Pizza margherita in Store 3' }))
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Select Extra cheese in Store 4' }))
    expect(screen.getByRole('region', { name: 'Selected items' })).toHaveTextContent('3 selected')

    await userEvent.click(screen.getByRole('button', { name: 'Assign key' }))
    const dialog = await screen.findByRole('dialog', { name: 'Assign a key to 3 items' })
    // with franchise keys the proposal is the name most of them have, as a key
    expect(within(dialog).getByRole('textbox', { name: 'Franchise key' })).toHaveValue('margherita-pizza')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Assign key to 3 items' }))

    await waitFor(() => expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(1))
    expect(callsTo('PUT', '/franchises/7/catalog-keys')[0].body).toEqual({
      items: [
        { business_id: 2, type: 'products', entity_id: 11, key: 'margherita-pizza' },
        { business_id: 3, type: 'products', entity_id: 12, key: 'margherita-pizza' },
        { business_id: 1, type: 'extras', entity_id: 14, key: 'margherita-pizza' } // the key of a shared menu is written in its owner
      ]
    })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await screen.findByText('The key margherita-pizza is assigned to 3 items.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Selected items' })).toBeNull()
  })

  it('two items of one store and type with the same key: it is said and nothing is sent', async () => {
    on('GET', '/franchises/7/catalog-keys', () => ok(issues.slice(1, 3), { pagination: { total: 2 } }))
    on('PUT', '/franchises/7/catalog-keys', () => ({ results: [] }))
    const table = await openIssues()
    await within(table).findByText('Pizza margherita')
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Select Pizza margherita in Store 3' }))
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Select Margherita XL in Store 3' }))
    await userEvent.click(screen.getByRole('button', { name: 'Assign key' }))
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('Store 3 would have this key on more than one item (Pizza margherita, Margherita XL). A store can have one item per type with a key: unselect all but one.')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /Assign key to/ })).toBeDisabled()
    await userEvent.click(within(dialog).getByRole('button', { name: /Assign key to/ }))
    expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(0)
  })

  const garlic = (overrides) => entry({ business_id: 9, owner_business_id: 9, franchise_key: 'garlic-bread', status: 'duplicate', ...overrides })
  const serveDuplicates = (records) => {
    on('GET', '/franchises/7/catalog-keys', ({ query }) => {
      const list = query.match_value ? records.filter(record => record.franchise_key === query.match_value) : records
      return ok(list, { pagination: { total: list.length } })
    })
  }

  it('a duplicate: the group is read by its key, the one that keeps it is chosen and the others are deleted', async () => {
    serveDuplicates([garlic({ id: 21, name: 'Garlic bread' }), garlic({ id: 22, name: 'Garlic bread XL', parent_id: 5 })])
    on('DELETE', /\/franchises\/7\/catalog-keys\/\d+\/products\/\d+/, () => ok(true))
    const table = await openIssues()
    await within(table).findByText('Garlic bread XL')
    // two records with one name are told apart by id and parent
    expect(within(table).getByText('Garlic bread XL').closest('tr')).toHaveTextContent('ID 22 · in ID 5')
    await userEvent.click(within(table).getByRole('button', { name: 'Fix Garlic bread XL' }))
    const dialog = await screen.findByRole('dialog', { name: 'Items in Store 9 share the key garlic-bread' })
    const keep = await within(dialog).findByRole('radio', { name: /^Garlic bread$/ })
    expect(callsTo('GET', '/franchises/7/catalog-keys').at(-1).query).toMatchObject({ business_id: '9', type: 'products', match_value: 'garlic-bread', page: '1', page_size: '100' })
    expect(within(dialog).getByRole('radio', { name: /Garlic bread XL/ })).toHaveAttribute('aria-checked', 'true') // the one that was clicked
    await userEvent.click(keep)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep Garlic bread' }))

    await waitFor(() => expect(callsTo('DELETE', /catalog-keys/)).toHaveLength(1))
    expect(callsTo('DELETE', /catalog-keys/)[0].path).toBe('/franchises/7/catalog-keys/9/products/22')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('after the first attempt the item that keeps the key is fixed, the group is read again and the retry only deletes what is left', async () => {
    let records = [garlic({ id: 21, name: 'Garlic bread' }), garlic({ id: 22, name: 'Garlic bread B' }), garlic({ id: 23, name: 'Garlic bread C' })]
    let cFails = true
    on('GET', '/franchises/7/catalog-keys', ({ query }) => {
      const list = query.match_value ? records.filter(record => record.franchise_key === query.match_value) : records
      return ok(list, { pagination: { total: list.length } })
    })
    on('DELETE', /\/franchises\/7\/catalog-keys\/\d+\/products\/\d+/, ({ path }) => {
      const id = Number(path.split('/').pop())
      if (id === 23 && cFails) return failure([], 500)
      records = records.filter(record => record.id !== id)
      return ok(true)
    })
    const table = await openIssues()
    await within(table).findByText('Garlic bread C')
    await userEvent.click(within(table).getByRole('button', { name: 'Fix Garlic bread' }))
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByRole('radio', { name: /Garlic bread C/ })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep Garlic bread' }))
    expect(await within(dialog).findByText('Some keys could not be cleared:')).toBeInTheDocument()
    // B went; C is still there; the choice of who keeps the key can't change now
    await waitFor(() => expect(within(dialog).queryByRole('radio', { name: /Garlic bread B/ })).toBeNull())
    expect(within(dialog).getByRole('radio', { name: /^Garlic bread$/ })).toBeDisabled()
    expect(within(dialog).getByRole('radio', { name: /Garlic bread C/ })).toBeDisabled()
    cFails = false
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep Garlic bread' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(callsTo('DELETE', /catalog-keys/).map(call => call.path)).toEqual([
      '/franchises/7/catalog-keys/9/products/22',
      '/franchises/7/catalog-keys/9/products/23',
      '/franchises/7/catalog-keys/9/products/23' // the retry: only C, never the one that keeps the key (21)
    ])
  })

  it('with an item of another brand that has the same key, keeping one of ours does not solve it: it says what still conflicts and does not close', async () => {
    let records = [
      garlic({ id: 21, name: 'Garlic bread' }),
      garlic({ id: 22, name: 'Garlic bread B' }),
      garlic({ id: 23, name: 'Garlic bread F', owner_business_id: 90, owner_business_name: 'Other brand store' })
    ]
    on('GET', '/franchises/7/catalog-keys', ({ query }) => ok(query.match_value ? records.filter(record => record.franchise_key === query.match_value) : records, { pagination: { total: records.length } }))
    on('DELETE', /\/franchises\/7\/catalog-keys\/\d+\/products\/\d+/, ({ path }) => {
      records = records.filter(record => record.id !== Number(path.split('/').pop()))
      return ok(true)
    })
    const table = await openIssues()
    await within(table).findByText('Garlic bread F')
    await userEvent.click(within(table).getByRole('button', { name: 'Fix Garlic bread' }))
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByRole('radio', { name: /Garlic bread F/ })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep Garlic bread' }))
    await waitFor(() => expect(callsTo('DELETE', /catalog-keys/)).toHaveLength(1))
    expect(callsTo('DELETE', /catalog-keys/)[0].path).toBe('/franchises/7/catalog-keys/9/products/22') // ours; never the one of the other brand (23)
    expect(await within(dialog).findByText('Still conflicts with Garlic bread F in Other brand store (another brand): change the key of the item you keep.')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument() // not closed as solved
    expect(within(dialog).getByRole('button', { name: 'Keep Garlic bread' })).toBeDisabled() // nothing of ours is left to delete
    // with nothing pending, what keeps the key can be chosen again: keeping the other brand's is the way out
    const theirs = within(dialog).getByRole('radio', { name: /Garlic bread F/ })
    expect(theirs).toBeEnabled()
    await userEvent.click(theirs)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep Garlic bread F' }))
    await waitFor(() => expect(callsTo('DELETE', /catalog-keys/)).toHaveLength(2))
    expect(callsTo('DELETE', /catalog-keys/)[1].path).toBe('/franchises/7/catalog-keys/9/products/21')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('a delete that failed can be retried: what is already gone (404) counts as done, and a shared-menu option says it is removed everywhere', async () => {
    serveDuplicates([
      garlic({ id: 21, name: 'Garlic bread' }),
      garlic({ id: 22, name: 'Garlic bread XL' }),
      garlic({ id: 23, name: 'Garlic bread shared', owner_business_id: 3, owner_business_name: 'Menu owner' })
    ])
    let attempt = 0
    on('DELETE', /\/franchises\/7\/catalog-keys\/\d+\/products\/\d+/, ({ path }) => {
      attempt++
      if (path.endsWith('/3/products/23')) return attempt <= 2 ? failure([], 500) : ok(true)
      return attempt === 1 ? ok(true) : failure(['franchise.catalog_key_not_found'], 404) // the second time it is gone already
    })
    const table = await openIssues()
    await within(table).findByText('Garlic bread shared')
    await userEvent.click(within(table).getAllByRole('button', { name: 'Fix Garlic bread' })[0])
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByRole('radio', { name: /Garlic bread shared/ })
    expect(dialog).toHaveTextContent('From the shared menu of Menu owner: its key is removed in every store that uses that menu')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep Garlic bread' }))
    expect(await within(dialog).findByText('Some keys could not be cleared:')).toBeInTheDocument()
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Garlic bread shared')
    // again: «Garlic bread XL» answers 404 (done), the shared one goes through
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep Garlic bread' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(callsTo('DELETE', /catalog-keys/).map(call => call.path)).toEqual([
      '/franchises/7/catalog-keys/9/products/22',
      '/franchises/7/catalog-keys/3/products/23', // the owner's store
      '/franchises/7/catalog-keys/9/products/22',
      '/franchises/7/catalog-keys/3/products/23'
    ])
  })

  it('«Clear key» asks first and deletes the key of each selected item that has one', async () => {
    const keyed = [
      entry({ id: 31, business_id: 5, owner_business_id: 5, name: 'Lemonade', franchise_key: 'lemonade', status: 'duplicate' }),
      entry({ id: 32, business_id: 6, owner_business_id: 6, name: 'Lemonade 2', franchise_key: 'lemonade', status: 'duplicate' }),
      entry({ id: 33, business_id: 6, owner_business_id: 6, name: 'No key yet' })
    ]
    on('GET', '/franchises/7/catalog-keys', () => ok(keyed, { pagination: { total: 3 } }))
    on('DELETE', /\/franchises\/7\/catalog-keys\/\d+\/products\/\d+/, () => ok(true))
    const table = await openIssues()
    await within(table).findByText('Lemonade 2')
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Select all items on this page' }))
    expect(screen.getByRole('region', { name: 'Selected items' })).toHaveTextContent('3 selected')
    await userEvent.click(screen.getByRole('button', { name: 'Clear key' }))
    expect(callsTo('DELETE', /catalog-keys/)).toHaveLength(0)
    const confirm = await screen.findByRole('alertdialog')
    expect(confirm).toHaveTextContent('Clear the key of 2 items?')
    await userEvent.click(within(confirm).getByRole('button', { name: 'Clear key' }))
    await waitFor(() => expect(callsTo('DELETE', /catalog-keys/)).toHaveLength(2))
    expect(callsTo('DELETE', /catalog-keys/).map(call => call.path).sort()).toEqual([
      '/franchises/7/catalog-keys/5/products/31',
      '/franchises/7/catalog-keys/6/products/32'
    ])
    expect(await screen.findByText('Cleared the key of 2 items.')).toBeInTheDocument()
  })

  it('SKU: the SKU column shows the value of the read only records, and only extras and options can be selected', async () => {
    on('GET', '/franchises/7/catalog-keys', () => ok([
      entry({ id: 41, name: 'Calzone', match_value: 'CZ-1' }),
      entry({ id: 42, name: 'Extra cheese', type: 'extras', business_id: 3, owner_business_id: 3 })
    ], { pagination: { total: 2 } }))
    const table = await openIssues('sku')
    await within(table).findByText('Calzone')
    expect(within(table).getByRole('columnheader', { name: 'SKU or external ID' })).toBeInTheDocument()
    expect(within(table).getByText('Calzone').closest('tr')).toHaveTextContent('CZ-1')
    expect(within(table).queryByRole('checkbox', { name: /Select Calzone/ })).toBeNull()
    expect(within(table).getByRole('checkbox', { name: 'Select Extra cheese in Store 3' })).toBeInTheDocument()
    expect(callsTo('GET', '/franchises/7/catalog-keys')[0].query.strategy).toBe('sku')
  })

  it('names the stores that are turned off from the data (api-core) and lets them be filtered; «Store #id» only as the last resort', async () => {
    on('GET', '/franchises/7/catalog-keys', ({ query }) => {
      const all = [
        entry({ id: 51, name: 'Old pizza', business_id: 98, owner_business_id: 98, business_name: 'Closed store' }),
        entry({ id: 52, name: 'Nameless', business_id: 99, owner_business_id: 99 }),
        entry({ id: 53, name: 'Shared cheese', type: 'extras', business_id: 2, owner_business_id: 5, business_name: 'Store 2', owner_business_name: 'Menu owner' })
      ]
      const list = query.business_id ? all.filter(row => String(row.business_id) === query.business_id) : all
      return ok(list, { pagination: { total: list.length } })
    })
    const table = await openIssues()
    await within(table).findByText('Old pizza')
    expect(within(table).getByText('Old pizza').closest('tr')).toHaveTextContent('Closed store')
    expect(within(table).getByText('Nameless').closest('tr')).toHaveTextContent('Store #99')
    expect(within(table).getByText('Shared cheese').closest('tr')).toHaveTextContent('from the shared menu of Menu owner')
    await userEvent.click(screen.getByRole('combobox', { name: /Store/ }))
    await userEvent.click(await screen.findByRole('option', { name: 'Closed store' }))
    await waitFor(() => expect(callsTo('GET', '/franchises/7/catalog-keys').at(-1).query.business_id).toBe('98'))
    await waitFor(() => expect(within(table).queryByText('Nameless')).toBeNull())
    expect(within(table).getByText('Old pizza')).toBeInTheDocument()
  })

  it('an old answer does not replace the one of the filter chosen after it', async () => {
    const slow = later()
    on('GET', '/franchises/7/catalog-keys', async ({ query }) => {
      if (query.business_id === '2') await slow.promise
      const list = query.business_id === '2' ? [entry({ id: 61, name: 'From store two', business_id: 2 })] : [entry({ id: 62, name: 'From store three', business_id: 3, owner_business_id: 3 })]
      return ok(list, { pagination: { total: 1 } })
    })
    await openIssues()
    const pick = async (name) => {
      await userEvent.click(screen.getByRole('combobox', { name: /Store/ }))
      await userEvent.click(await screen.findByRole('option', { name }))
    }
    await pick('Store 2') // its answer is held back
    await pick('Store 3')
    expect(await screen.findByText('From store three')).toBeInTheDocument()
    slow.release()
    await new Promise(resolve => setTimeout(resolve, 30))
    expect(screen.getByText('From store three')).toBeInTheDocument()
    expect(screen.queryByText('From store two')).toBeNull()
  })

  it('a new search forgets the selection of the old list', async () => {
    on('GET', '/franchises/7/catalog-keys', () => ok(issues.slice(0, 2), { pagination: { total: 2 } }))
    const table = await openIssues()
    await within(table).findByText('Margherita pizza')
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Select Margherita pizza in Store 2' }))
    expect(screen.getByRole('region', { name: 'Selected items' })).toBeInTheDocument()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search items' }), 'marg')
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Selected items' })).toBeNull(), { timeout: 3000 })
    expect(callsTo('GET', '/franchises/7/catalog-keys').at(-1).query.q).toBe('marg')
  })

  it('after a bulk change the table keeps its rows while it reloads and the focus goes back to the table when the rows are gone', async () => {
    let answers = 0
    const reload = later()
    on('GET', '/franchises/7/catalog-keys', async () => {
      if (++answers === 1) return ok(issues.slice(0, 2), { pagination: { total: 2 } })
      await reload.promise
      return ok([], { pagination: { total: 0 } }) // everything got its key
    })
    on('PUT', '/franchises/7/catalog-keys', ({ body }) => ({ results: body.items.map((_, index) => ({ index, ok: true })) }))
    const table = await openIssues()
    await within(table).findByText('Margherita pizza')
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Select all items on this page' }))
    await userEvent.click(screen.getByRole('button', { name: 'Assign key' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: /Assign key to 2 items/ }))
    await waitFor(() => expect(answers).toBe(2)) // reloading, not answered yet
    expect(screen.getByText('Margherita pizza')).toBeInTheDocument() // the rows stay meanwhile
    reload.release()
    expect(await screen.findByText('No items need attention')).toBeInTheDocument()
    await waitFor(() => expect(document.querySelector('.odc-brand-im-table')).toHaveFocus(), { timeout: 3000 })
  })

  it('before assigning it looks for the other items that already use the key and asks for «Link these too»', async () => {
    on('GET', '/franchises/7/catalog-keys', ({ query }) => (query.match_value
      ? ok([entry({ id: 800, type: 'products', business_id: 6, owner_business_id: 6, name: 'Elsewhere', franchise_key: query.match_value, status: 'assigned' })], { pagination: { total: 1 } })
      : ok(issues.slice(0, 2), { pagination: { total: 2 } })))
    on('PUT', '/franchises/7/catalog-keys', ({ body }) => ({ results: body.items.map((_, index) => ({ index, ok: true })) }))
    const table = await openIssues()
    await within(table).findByText('Margherita pizza')
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Select all items on this page' }))
    await userEvent.click(screen.getByRole('button', { name: 'Assign key' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Assign key to 2 items' }))
    expect(await within(dialog).findByText(/1 item of another store already uses this key/)).toBeInTheDocument()
    expect(dialog).toHaveTextContent('Elsewhere · Store 6 · ID 800')
    expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(0)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Link these too' }))
    await waitFor(() => expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(1))
  })

  it('after a partial failure the key can no longer change, the API’s own message is shown, Retry failed sends what is left and the table shows what went through', async () => {
    on('GET', '/franchises/7/catalog-keys', () => ok(issues.slice(0, 2), { pagination: { total: 2 } }))
    let puts = 0
    on('PUT', '/franchises/7/catalog-keys', ({ body }) => ({
      results: body.items.map((item, index) => (++puts === 2 ? { index, ok: false, code: 'franchise.catalog_key_error', message: 'The key service is busy' } : { index, ok: true }))
    }))
    const table = await openIssues()
    await within(table).findByText('Margherita pizza')
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Select all items on this page' }))
    await userEvent.click(screen.getByRole('button', { name: 'Assign key' }))
    const dialog = await screen.findByRole('dialog')
    const reads = callsTo('GET', '/franchises/7/catalog-keys').length
    await userEvent.click(within(dialog).getByRole('button', { name: 'Assign key to 2 items' }))
    expect(await within(dialog).findByText('Some items could not be saved:')).toBeInTheDocument()
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Pizza margherita · Store 3 · The key service is busy') // the API’s words, not the code
    expect(within(dialog).getByRole('textbox', { name: 'Franchise key' })).toBeDisabled()
    // the table behind was told: it asked again, and the one that went through is out of the selection
    await waitFor(() => expect(callsTo('GET', '/franchises/7/catalog-keys').length).toBeGreaterThan(reads))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Retry failed' }))
    await waitFor(() => expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(2))
    expect(callsTo('PUT', '/franchises/7/catalog-keys')[1].body.items).toEqual([{ business_id: 3, type: 'products', entity_id: 12, key: 'margherita-pizza' }])
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('records of a shared menu of another brand are shown read only (named), never selected and never written', async () => {
    const foreign = (overrides) => entry({ type: 'extras', business_id: 3, owner_business_id: 90, owner_business_name: 'Other brand store', ...overrides })
    on('GET', '/franchises/7/catalog-keys', () => ok([
      entry({ id: 71, name: 'Own cheese', type: 'extras', business_id: 2, owner_business_id: 2 }),
      foreign({ id: 72, name: 'Foreign cheese' }),
      foreign({ id: 73, name: 'Foreign sauce', owner_business_id: 91, owner_business_name: 'Unknown brand store' })
    ], { pagination: { total: 3 } }))
    on('PUT', '/franchises/7/catalog-keys', ({ body }) => ({ results: body.items.map((_, index) => ({ index, ok: true })) }))
    const table = await openIssues()
    await within(table).findByText('Foreign cheese')
    expect(within(table).getByRole('checkbox', { name: 'Select Foreign cheese in Store 3' })).toBeDisabled()
    expect(within(table).getByText('Foreign cheese').closest('tr')).toHaveTextContent('Belongs to a shared menu of Other brand store (another brand). Set its key from that brand.')
    expect(within(table).queryByRole('link', { name: 'Open that brand' })).toBeNull()
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Select all items on this page' }))
    expect(screen.getByRole('region', { name: 'Selected items' })).toHaveTextContent('1 selected')
    await userEvent.click(screen.getByRole('button', { name: 'Assign key' }))
    const dialog = await screen.findByRole('dialog', { name: 'Assign a key to 1 item' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Assign key to 1 item' }))
    await waitFor(() => expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(1))
    expect(callsTo('PUT', '/franchises/7/catalog-keys')[0].body.items).toEqual([{ business_id: 2, type: 'extras', entity_id: 71, key: 'own-cheese' }])
  })

  it('the key is unique where the item is SOLD, also for a shared menu written in its owner: two records sold by one store clash although their owners differ', async () => {
    on('GET', '/franchises/7/catalog-keys', () => ok([
      entry({ id: 81, name: 'Cheese A', type: 'extras', business_id: 2, owner_business_id: 5 }),
      entry({ id: 82, name: 'Cheese B', type: 'extras', business_id: 2, owner_business_id: 6 })
    ], { pagination: { total: 2 } }))
    on('PUT', '/franchises/7/catalog-keys', () => ({ results: [] }))
    const table = await openIssues()
    await within(table).findByText('Cheese B')
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Select all items on this page' }))
    await userEvent.click(screen.getByRole('button', { name: 'Assign key' }))
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('Store 2 would have this key on more than one item (Cheese A, Cheese B). A store can have one item per type with a key: unselect all but one.')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /Assign key to 2 items/ })).toBeDisabled()
    expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(0)
  })

  it('a holder of the key that a selling store of the batch has is a conflict too, even when the batch writes to the owner', async () => {
    on('GET', '/franchises/7/catalog-keys', ({ query }) => (query.match_value
      ? ok([entry({ id: 900, type: 'extras', business_id: 2, owner_business_id: 2, name: 'Own cheese in two', franchise_key: query.match_value, status: 'assigned' })], { pagination: { total: 1 } })
      : ok([entry({ id: 83, name: 'Shared cheese', type: 'extras', business_id: 2, owner_business_id: 5 })], { pagination: { total: 1 } })))
    on('PUT', '/franchises/7/catalog-keys', () => ({ results: [] }))
    const table = await openIssues()
    await within(table).findByText('Shared cheese')
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Select Shared cheese in Store 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Assign key' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Assign key to 1 item' }))
    const alert = await within(dialog).findByText(/already use this key in a store where another item would get it/)
    expect(alert.closest('[role="alert"]')).toHaveTextContent('Own cheese in two · Store 2 · ID 900')
    expect(within(dialog).getByRole('button', { name: 'Assign key to 1 item' })).toBeDisabled()
    expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(0)
  })

  it('judges what is another brand’s against ALL the stores of the brand: a paused or turned off owner is the brand’s own', async () => {
    brandStores = [...stores(12), { id: 77, name: 'Paused store', enabled: false }]
    on('GET', '/franchises/7/catalog-keys', () => ok([entry({ id: 84, name: 'Paused cheese', type: 'extras', business_id: 2, owner_business_id: 77 })], { pagination: { total: 1 } }))
    const table = await openIssues()
    await within(table).findByText('Paused cheese')
    expect(within(table).getByRole('checkbox', { name: 'Select Paused cheese in Store 2' })).toBeEnabled()
    expect(within(table).getByText('Paused cheese').closest('tr')).toHaveTextContent('from the shared menu of Paused store')
    expect(within(table).getByText('Paused cheese').closest('tr')).not.toHaveTextContent('another brand')
    // the list of the brand’s stores was asked for the brand, with no «enabled» condition
    const [request] = callsTo('GET', '/backoffice/businesses')
    expect(JSON.parse(request.query.where)).toEqual({ conditions: [{ attribute: 'franchise_id', value: 7 }], conector: 'AND' })
  })

  it('«Clear key»: a key that is already gone (404) counts as cleared', async () => {
    on('GET', '/franchises/7/catalog-keys', () => ok([
      entry({ id: 31, business_id: 5, owner_business_id: 5, name: 'Lemonade', franchise_key: 'lemonade', status: 'duplicate' }),
      entry({ id: 32, business_id: 6, owner_business_id: 6, name: 'Lemonade 2', franchise_key: 'lemonade', status: 'duplicate' })
    ], { pagination: { total: 2 } }))
    on('DELETE', /\/franchises\/7\/catalog-keys\/\d+\/products\/\d+/, ({ path }) => (path.endsWith('/32') ? failure(['franchise.catalog_key_not_found'], 404) : ok(true)))
    const table = await openIssues()
    await within(table).findByText('Lemonade 2')
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Select all items on this page' }))
    await userEvent.click(screen.getByRole('button', { name: 'Clear key' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Clear key' }))
    expect(await screen.findByText('Cleared the key of 2 items.')).toBeInTheDocument()
    expect(screen.queryByText(/could not be cleared/)).toBeNull()
  })

  it('when what is left turns out to be another brand’s (a write says «not found»), the window closes: nothing is left to write', async () => {
    on('GET', '/franchises/7/catalog-keys', () => ok([entry({ id: 44, name: 'Shared cheese', type: 'extras', business_id: 2, owner_business_id: 5, owner_business_name: 'Menu owner' })], { pagination: { total: 1 } }))
    on('PUT', '/franchises/7/catalog-keys', () => ({ results: [{ index: 0, ok: false, code: 'franchise.catalog_key_not_found', message: 'Not found' }] }))
    const table = await openIssues()
    await within(table).findByText('Shared cheese')
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Select Shared cheese in Store 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Assign key' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Assign key to 1 item' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    // and the row says what it is now: another brand's, read only
    await waitFor(() => expect(within(table).getByText('Shared cheese').closest('tr')).toHaveTextContent('Belongs to a shared menu of Menu owner (another brand)'))
    expect(within(table).getByRole('checkbox', { name: 'Select Shared cheese in Store 2' })).toBeDisabled()
    expect(callsTo('PUT', '/franchises/7/catalog-keys')).toHaveLength(1)
  })

  it('no problems: says so; a failed load says it with Retry', async () => {
    let attempt = 0
    on('GET', '/franchises/7/catalog-keys', () => (++attempt === 1 ? failure([], 500) : ok([], { pagination: { total: 0 } })))
    serveBrand('franchise_key')
    on('GET', '/franchises/7/catalog-coverage', () => ok([], { pagination: { total: 0 } }))
    renderTab()
    await userEvent.click(await screen.findByRole('button', { name: 'Issues' }))
    const alert = (await screen.findByText("We couldn't load the items that need attention.")).closest('[role="alert"]')
    await userEvent.click(within(alert).getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('No items need attention')).toBeInTheDocument()
  })
})

describe('the store to compare with first', () => {
  const renderWith = (props, brand = BRAND) => renderWithProviders(<BrandItemMatching brand={brand} {...props} />)
  const referenceOfCoverage = () => callsTo('GET', '/franchises/7/catalog-coverage')[0].query.reference_business_id
  beforeEach(() => {
    serveBrand('franchise_key', 6)
    on('GET', '/franchises/7/catalog-coverage', () => ok([coverageRow()], { pagination: { total: 1 } }))
  })

  it('is the one the Builder’s link asked for (the main store of the website being edited), and can be changed', async () => {
    renderWith({ reference: '4' })
    await screen.findByText('Margherita pizza')
    expect(referenceOfCoverage()).toBe('4')
    expect(screen.getByRole('combobox', { name: /Compare with/ })).toHaveTextContent('Store 4')
    await userEvent.click(screen.getByRole('combobox', { name: /Compare with/ }))
    await userEvent.click(await screen.findByRole('option', { name: 'Store 6' }))
    await waitFor(() => expect(callsTo('GET', '/franchises/7/catalog-coverage').at(-1).query.reference_business_id).toBe('6'))
  })

  it('without a link, or when what it says is not a store of the brand, it is the first store (and no website is read)', async () => {
    renderWith({ reference: '999' }, { ...BRAND, site_id: 9 })
    await screen.findByText('Margherita pizza')
    expect(referenceOfCoverage()).toBe('1')
    expect(callsTo('GET', /^\/sites\//)).toHaveLength(0)
  })
})
