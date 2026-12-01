// the fetch helpers and normalizers of Brand › Item matching (fetch mocked, nothing is sent anywhere).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  MAX_BULK,
  findSellerConflicts,
  findStoreConflicts,
  franchiseUrl,
  getAllCatalogKeys,
  getBrandStores,
  getCandidates,
  getCatalogKeys,
  getKeyHolders,
  getFranchise,
  keyProblem,
  normalizeStrategy,
  proposeKey,
  putKeysBulk,
  sellersOf,
  slugify,
  targetOf,
  uniqueTargets,
  updateProductMatching
} from '../itemMatchingApi'

const ctx = { root: 'https://api.test/v400/en/acme', token: 'tok' }
const reply = (body, status = 200) => Promise.resolve({ ok: status < 400, status, json: async () => body })

beforeEach(() => { global.fetch = vi.fn() })
afterEach(() => { vi.restoreAllMocks() })

describe('proposeKey', () => {
  it('uses the SKU or external ID only where the strategy matches by it', () => {
    const item = { name: 'Margherita pizza', matchValue: 'PZ-MARG' }
    expect(proposeKey(item, 'sku')).toBe('PZ-MARG')
    expect(proposeKey(item, 'external_id')).toBe('PZ-MARG')
    // with franchise keys `match_value` is the key itself, never a proposal
    expect(proposeKey(item, 'franchise_key')).toBe('margherita-pizza')
  })
  it('falls back to the slug of the name, without accents or symbols', () => {
    expect(proposeKey({ name: 'Pizza  Margarita ¡Grande! (12")' }, 'franchise_key')).toBe('pizza-margarita-grande-12')
    expect(slugify('Café   Ñandú')).toBe('cafe-nandu')
  })
  it('drops control characters and caps at 255', () => {
    expect(proposeKey({ matchValue: `A\u0007B${'x'.repeat(300)}` }, 'sku')).toHaveLength(255)
    expect(proposeKey({ matchValue: 'A\u0007B' }, 'sku')).toBe('AB')
  })
})

describe('keyProblem', () => {
  it('accepts a normal key and names each problem', () => {
    expect(keyProblem('pizza-pepperoni')).toBeNull()
    expect(keyProblem('   ')).toBe('required')
    expect(keyProblem('x'.repeat(256))).toBe('too_long')
    expect(keyProblem('a\u0001b')).toBe('control')
  })
})

describe('one item per store and type', () => {
  it('finds two different items of one store that would get the same key', () => {
    const conflicts = findStoreConflicts([
      { business_id: 1, type: 'products', entity_id: 10, key: 'k' },
      { business_id: 1, type: 'products', entity_id: 11, key: 'k' },
      { business_id: 2, type: 'products', entity_id: 10, key: 'k' },
      { business_id: 1, type: 'extras', entity_id: 12, key: 'k' }
    ])
    expect(conflicts).toHaveLength(1)
    expect(conflicts[0]).toMatchObject({ business_id: 1, type: 'products', entityIds: [10, 11] })
  })
  it('does not count the same record twice (two stores of one shared menu)', () => {
    const shared = { id: 10, type: 'products', businessId: 2, ownerBusinessId: 1 }
    const other = { id: 10, type: 'products', businessId: 3, ownerBusinessId: 1 }
    const targets = uniqueTargets([targetOf(shared, 'k'), targetOf(other, 'k')])
    expect(targets).toEqual([{ business_id: 1, type: 'products', entity_id: 10, key: 'k' }])
    expect(findStoreConflicts(targets)).toEqual([])
  })
})

describe('calls', () => {
  it('reads the strategy and defaults to shared_menu', async () => {
    global.fetch.mockReturnValueOnce(reply({ error: false, result: { id: 7, product_matching: 'sku' } }))
    expect(await getFranchise(ctx, 7)).toEqual({ strategy: 'sku' })
    expect(global.fetch.mock.calls[0][0]).toBe(`${franchiseUrl(ctx.root, 7)}`)
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer tok')
    expect(normalizeStrategy(undefined)).toBe('shared_menu')
    expect(normalizeStrategy('whatever')).toBe('shared_menu')
  })

  it('saves the strategy with POST franchises/{id}', async () => {
    global.fetch.mockReturnValueOnce(reply({ error: false, result: { product_matching: 'franchise_key' } }))
    await updateProductMatching(ctx, 7, 'franchise_key')
    const [url, options] = global.fetch.mock.calls[0]
    expect(url).toBe(`${ctx.root}/franchises/7`)
    expect(options.method).toBe('POST')
    expect(JSON.parse(options.body)).toEqual({ product_matching: 'franchise_key' })
  })

  it('sends only the filters that have a value and normalizes the entries', async () => {
    global.fetch.mockReturnValueOnce(reply({
      error: false,
      result: [{ id: 5, type: 'products', business_id: 9, owner_business_id: 3, name: 'Lemonade', franchise_key: null, match_value: 'LM', status: 'missing' }],
      pagination: { total: 41 }
    }))
    const { entries, total } = await getCatalogKeys(ctx, 7, { business_id: '', type: 'products', status: 'issues', q: 'lem', page: 2, page_size: 25 })
    expect(global.fetch.mock.calls[0][0]).toBe(`${ctx.root}/franchises/7/catalog-keys?type=products&status=issues&q=lem&page=2&page_size=25`)
    expect(total).toBe(41)
    expect(entries[0]).toMatchObject({ id: 5, businessId: 9, ownerBusinessId: 3, shared: true, key: null, matchValue: 'LM', status: 'missing' })
  })

  it('reads the candidates of each store (the owner of a shared menu is where the key goes)', async () => {
    global.fetch.mockReturnValueOnce(reply({
      error: false,
      result: [{
        business_id: 2,
        linked: null,
        candidates: [{ entity_id: 40, owner_business_id: 1, name: 'Margherita', key: null, match: 'external_id', match_value: 'X1' }]
      }]
    }))
    const [store] = await getCandidates(ctx, 7, { reference_business_id: 1, type: 'products', entity_id: 3 })
    expect(store.candidates[0]).toMatchObject({ id: 40, businessId: 2, ownerBusinessId: 1, shared: true, match: 'external_id', matchValue: 'X1' })
    expect(targetOf(store.candidates[0], 'k')).toEqual({ business_id: 1, type: 'products', entity_id: 40, key: 'k' })
  })

  it('names the store and the owner of a shared menu when api-core says it (also for stores that are off), in entries and in candidates', async () => {
    global.fetch.mockReturnValueOnce(reply({
      error: false,
      result: [{ id: 5, type: 'extras', business_id: 98, business_name: 'Closed store', owner_business_id: 3, owner_business_name: 'Menu owner', name: 'Cheese', status: 'missing' }],
      pagination: { total: 1 }
    }))
    const { entries } = await getCatalogKeys(ctx, 7, { status: 'issues' })
    expect(entries[0]).toMatchObject({ businessName: 'Closed store', ownerName: 'Menu owner', shared: true })
    global.fetch.mockReturnValueOnce(reply({
      error: false,
      result: [{ business_id: 98, business_name: 'Closed store', linked: null, candidates: [{ entity_id: 4, owner_business_id: 98, name: 'Cheese', key: null, match: 'sku' }] }]
    }))
    const [store] = await getCandidates(ctx, 7, { type: 'extras' })
    expect(store.businessName).toBe('Closed store')
    expect(store.candidates[0].businessName).toBe('Closed store')
    expect(store.truncated).toBe(false)
    expect(normalizeStrategy('sku')).toBe('sku')
  })

  it('throws the API messages and marks a duplicate', async () => {
    global.fetch.mockReturnValueOnce(reply({ error: true, result: ['franchise.catalog_key_duplicate'] }, 409))
    await expect(getFranchise(ctx, 7)).rejects.toMatchObject({ duplicate: true, messages: ['franchise.catalog_key_duplicate'] })
  })
})

describe('bulk PUT', () => {
  const items = count => Array.from({ length: count }, (_, index) => ({ business_id: 1, type: 'products', entity_id: index + 1, key: ' k ' }))

  it('splits into batches of 200, trims the key and reads the results by index of each batch', async () => {
    const answer = (body) => {
      const sent = JSON.parse(body).items
      return reply({ results: sent.map((_, index) => (index === 2 ? { index, ok: false, code: 'franchise.catalog_key_duplicate', message: 'dup' } : { index, ok: true })) })
    }
    global.fetch.mockImplementation((_url, options) => answer(options.body))
    const progress = vi.fn()
    const outcomes = await putKeysBulk(ctx, 7, items(1100), { onProgress: progress })

    expect(MAX_BULK).toBe(200) // what the API takes
    expect(global.fetch).toHaveBeenCalledTimes(6)
    const sizes = global.fetch.mock.calls.map(([, options]) => JSON.parse(options.body).items.length)
    expect(sizes).toEqual([200, 200, 200, 200, 200, 100])
    expect(global.fetch.mock.calls[0][0]).toBe(`${ctx.root}/franchises/7/catalog-keys`)
    expect(global.fetch.mock.calls[0][1].method).toBe('PUT')
    expect(JSON.parse(global.fetch.mock.calls[0][1].body).items[0]).toEqual({ business_id: 1, type: 'products', entity_id: 1, key: 'k' })
    expect(outcomes).toHaveLength(1100)
    expect(outcomes.filter(outcome => !outcome.ok)).toHaveLength(6) // item 3 of each batch
    // the code says what kind of failure it is, the message is the API's own words for that item
    expect(outcomes[2]).toEqual({ ok: false, codes: ['franchise.catalog_key_duplicate'], message: 'dup' })
    expect(outcomes[202].ok).toBe(false) // `index` is relative to each batch
    expect(progress.mock.calls.map(call => call[0])).toEqual([200, 400, 600, 800, 1000, 1100])
  })

  it('uses the per item results even when the answer is an error status or carries the error flag', async () => {
    global.fetch.mockReturnValueOnce(reply({ error: true, result: ['some failed'], results: [{ index: 0, ok: true }, { index: 1, ok: false, code: 'franchise.catalog_key_duplicate', message: 'dup' }] }, 409))
    const outcomes = await putKeysBulk(ctx, 7, items(2))
    expect(outcomes).toEqual([{ ok: true, codes: [] }, { ok: false, codes: ['franchise.catalog_key_duplicate'], message: 'dup' }])
  })

  it('an item answered with franchise.catalog_key_error is a failure of that item that can be tried again', async () => {
    global.fetch.mockReturnValueOnce(reply({ results: [{ index: 0, ok: false, code: 'franchise.catalog_key_error', message: 'Temporary problem' }, { index: 1, ok: true }] }))
    const outcomes = await putKeysBulk(ctx, 7, items(2))
    expect(outcomes[0]).toEqual({ ok: false, codes: ['franchise.catalog_key_error'], message: 'Temporary problem' })
    expect(outcomes[1].ok).toBe(true)
  })

  it('marks every item of a batch that fails as a whole, and goes on with the next one', async () => {
    global.fetch
      .mockReturnValueOnce(reply({ error: true, result: ['INTERNAL_ERROR'] }, 500))
      .mockImplementationOnce((_url, options) => reply({ results: JSON.parse(options.body).items.map((_, index) => ({ index, ok: true })) }))
    const outcomes = await putKeysBulk(ctx, 7, items(201))
    expect(outcomes.slice(0, 200).every(outcome => !outcome.ok && outcome.codes[0] === 'INTERNAL_ERROR')).toBe(true)
    expect(outcomes[200].ok).toBe(true)
  })
})

describe('candidates and the site', () => {
  it('says when a store has more matches than the 20 the API sends', async () => {
    global.fetch.mockReturnValueOnce(reply({
      error: false,
      result: [{ business_id: 2, truncated: true, linked: null, candidates: [{ entity_id: 4, owner_business_id: 90, owner_business_name: 'Other brand store', name: 'Cheese', key: null, match: 'sku' }] }]
    }))
    const [store] = await getCandidates(ctx, 7, { type: 'extras' })
    expect(store.truncated).toBe(true)
    expect(store.candidates[0]).toMatchObject({ shared: true, ownerName: 'Other brand store' })
  })

  it('asks who holds a key with match_value, by type, and keeps only the entries that have that key', async () => {
    global.fetch.mockReturnValueOnce(reply({
      error: false,
      result: [
        { id: 1, type: 'products', business_id: 2, name: 'A', franchise_key: 'k' },
        { id: 2, type: 'products', business_id: 3, name: 'B', franchise_key: 'other' }
      ],
      pagination: { total: 2 }
    }))
    const holders = await getKeyHolders(ctx, 7, { key: ' k ', strategy: 'franchise_key', types: ['products'] })
    expect(holders.map(entry => entry.id)).toEqual([1])
    expect(global.fetch.mock.calls[0][0]).toContain('match_value=k')
    expect(global.fetch.mock.calls[0][0]).toContain('strategy=franchise_key')
    expect(global.fetch.mock.calls[0][0]).toContain('type=products')
  })
})

describe('the stores that sell a record', () => {
  const entries = [
    { id: 11, type: 'products', businessId: 2, ownerBusinessId: 5 },
    { id: 11, type: 'products', businessId: 3, ownerBusinessId: 5 },
    { id: 12, type: 'products', businessId: 2, ownerBusinessId: 6 }
  ]
  it('are its owner and every store whose loaded entries are that record', () => {
    expect(sellersOf({ business_id: 5, type: 'products', entity_id: 11 }, entries).sort()).toEqual([2, 3, 5])
    expect(sellersOf({ business_id: 6, type: 'products', entity_id: 12 }, entries).sort()).toEqual([2, 6])
  })
  it('only count records of the target’s type: product 5 and extra 5 of one owner are not the same record', () => {
    const mixed = [
      { id: 5, type: 'products', businessId: 2, ownerBusinessId: 9 },
      { id: 5, type: 'extras', businessId: 3, ownerBusinessId: 9 }
    ]
    expect(sellersOf({ business_id: 9, type: 'products', entity_id: 5 }, mixed).sort()).toEqual([2, 9])
    expect(sellersOf({ business_id: 9, type: 'extras', entity_id: 5 }, mixed).sort()).toEqual([3, 9])
    const targets = [{ business_id: 9, type: 'products', entity_id: 5, key: 'k' }, { business_id: 9, type: 'extras', entity_id: 5, key: 'k' }]
    expect(findSellerConflicts(targets, target => sellersOf(target, mixed))).toEqual([])
  })

  it('two records of one type that end with one key in one selling store clash, wherever each one is written', () => {
    const targets = [
      { business_id: 5, type: 'products', entity_id: 11, key: 'k' },
      { business_id: 6, type: 'products', entity_id: 12, key: 'k' }
    ]
    const conflicts = findSellerConflicts(targets, target => sellersOf(target, entries))
    expect(conflicts.map(conflict => conflict.seller)).toEqual([2]) // Store 2 sells both
    expect(conflicts[0].targets).toHaveLength(2)
    // other types, or records nobody sells together, do not
    expect(findSellerConflicts([targets[0], { ...targets[1], type: 'extras' }], target => sellersOf(target, entries))).toEqual([])
    expect(findSellerConflicts([targets[0]], target => sellersOf(target, entries))).toEqual([])
  })
})

describe('the brand’s stores', () => {
  it('asks the admin list of stores with the brand as filter and NO enabled condition, so turned off and paused stores are in', async () => {
    global.fetch.mockReturnValueOnce(reply({ error: false, result: [{ id: 5, name: 'Open', enabled: true }, { id: 6, name: 'Closed', enabled: false }], pagination: { total: 2 } }))
    const stores = await getBrandStores(ctx, 7)
    const url = new URL(global.fetch.mock.calls[0][0])
    expect(url.pathname).toBe('/v400/en/acme/backoffice/businesses')
    expect(JSON.parse(url.searchParams.get('where'))).toEqual({ conditions: [{ attribute: 'franchise_id', value: 7 }], conector: 'AND' })
    expect(url.searchParams.get('params')).toBe('id,name,enabled')
    expect(stores).toEqual([{ id: 5, name: 'Open', enabled: true }, { id: 6, name: 'Closed', enabled: false }])
  })

  const page = (from, count) => Array.from({ length: count }, (_, index) => ({ id: from + index, name: `Store ${from + index}` }))

  it('reads every page, with no limit of pages', async () => {
    const total = 1250 // 13 pages
    global.fetch.mockImplementation((url) => {
      const number = Number(new URL(url).searchParams.get('page'))
      return reply({ error: false, result: page((number - 1) * 100 + 1, Math.min(100, total - (number - 1) * 100)), pagination: { total } })
    })
    const stores = await getBrandStores(ctx, 7)
    expect(stores).toHaveLength(1250)
    expect(global.fetch).toHaveBeenCalledTimes(13)
    expect(stores.at(-1)).toEqual({ id: 1250, name: 'Store 1250', enabled: true })
  })

  it('stops at a short page when the API gives no total, and does not loop on an API that ignores the page', async () => {
    global.fetch.mockImplementation(() => reply({ error: false, result: page(1, 100) }))
    const stores = await getBrandStores(ctx, 7)
    expect(stores).toHaveLength(100)
    expect(global.fetch).toHaveBeenCalledTimes(2)
  })
})

describe('every page of catalog-keys', () => {
  it('follows the pages of a filter, with the key as match_value', async () => {
    const entry = id => ({ id, type: 'extras', business_id: 9, owner_business_id: 9, name: `E${id}`, franchise_key: 'k', status: 'duplicate' })
    global.fetch
      .mockReturnValueOnce(reply({ error: false, result: Array.from({ length: 100 }, (_, i) => entry(i + 1)), pagination: { total: 130 } }))
      .mockReturnValueOnce(reply({ error: false, result: Array.from({ length: 30 }, (_, i) => entry(i + 101)), pagination: { total: 130 } }))
    const { entries, total } = await getAllCatalogKeys(ctx, 7, { business_id: 9, type: 'extras', match_value: 'k' })
    expect(entries).toHaveLength(130)
    expect(total).toBe(130)
    expect(global.fetch.mock.calls[1][0]).toContain('match_value=k')
    expect(global.fetch.mock.calls[1][0]).toContain('page=2')
  })
})
