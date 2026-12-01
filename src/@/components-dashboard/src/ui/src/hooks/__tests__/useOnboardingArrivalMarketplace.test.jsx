import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mergeArrivalState, progressLabel, resetOnboardingArrivalCache, runOnboardingArrival } from '../useOnboardingArrival'
import { OnboardingSessionError, sanitizeOnboardingSession } from '../../../../utils/onboardingSession'
import { createFixtureOnboardingSessionSource } from '../../../../utils/onboardingSessionFixtures'
import { businessPayload, draftKey, readDraft } from '../../../../utils/storeOnboarding'

// F2: marketplace sessions (contract v1.3). The restaurant paths stay in useOnboardingArrival.test.jsx.
vi.mock('../../../../contexts/ApiContext', () => ({ useApi: () => [{ root: 'https://test/v400/en/sampletenant', project: 'sampletenant' }] }))
vi.mock('../../../../contexts/SessionContext', () => ({ useSession: () => [{}] }))
vi.mock('../../../../contexts/ConfigContext', () => ({ useConfig: () => [{}, {}] }))
vi.mock('../../../../contexts/LanguageContext', () => ({ useLanguage: () => [null, (key, fallback) => fallback] }))
vi.mock('../../contexts/ProjectContext', () => ({ useProjectState: () => [{}] }))

const ROOT = 'https://test/v400/en/sampletenant'
const KEY = draftKey(ROOT, 1)
const user = { id: 1, email: 'owner@example.invalid' }
const fixture = name => createFixtureOnboardingSessionSource(name).get({})

beforeEach(() => { localStorage.clear(); resetOnboardingArrivalCache() })
afterEach(cleanup)

// An api-core in memory. Like the real publisher: a store is found by its slug before it is created, every resource is checkpointed, and a
// store is enabled last. `events` records the order of what happens; `crash` makes a publish fail (`rows` of them), `rejected` refuses one.
const makeWorld = ({ businesses = [], websiteSites = [{ id: 1, code: 'web_marketplace_26', temporal_domain: 'sampletenant.example.test' }], configs = [{ id: 31, key: 'location_default_latitude', value: '40.7' }, { id: 32, key: 'location_default_longitude', value: '-74' }] } = {}) => {
  const world = { businesses, websiteSites, configs, events: [], publishCalls: [], categories: new Map(), crash: [], rejected: new Set(), nextId: 100, builderCalls: 0 }
  const publish = async (draft, ownerId, save) => {
    world.publishCalls.push({ draft: structuredClone(draft), ownerId })
    const failure = world.crash.shift()
    const payload = businessPayload(draft, ownerId)
    if (world.rejected.has(draft.storeKey)) throw Object.assign(new Error('request_failed'), { rejected: true, status: 422 })
    const j = draft.journal
    j.started = true; await save(draft)
    let row = world.businesses.find(item => item.slug === payload.slug)
    if (!row) { row = { id: world.nextId++, name: payload.name, slug: payload.slug, enabled: false, external_id: payload.external_id, description: payload.description }; world.businesses.push(row) }
    j.businessId = row.id; j.slug = row.slug; await save(draft)
    if (failure === 'midway') throw new Error('network')
    world.categories.set(row.id, draft.form.categories.length)
    for (const category of draft.form.categories) { j.categories[category.key] = 1; for (const product of category.products) j.products[product.key] = 1 }
    j.resourcesComplete = true; j.published = true; draft.step = 6; await save(draft)
    if (failure === 'before-enable') throw new Error('network')
    row.enabled = true
    world.events.push(`published:${payload.external_id}`)
    return row
  }
  world.api = {
    list: vi.fn(async path => {
      const categories = path.match(/^\/business\/(\d+)\/categories/)
      if (categories) return world.categories.get(Number(categories[1])) ? [{ id: 1 }] : []
      return world.businesses.map(row => ({ ...row }))
    }),
    request: vi.fn(async (path, options = {}) => {
      if (path.startsWith('/dashboard/builder')) { world.builderCalls++; return {} }
      // without `storePreview` this is an api-core without the endpoint (404: the store reads as public)
      if (path.startsWith('/store_preview')) {
        if (!world.storePreview) throw Object.assign(new Error('request_failed'), { status: 404 })
        return { ...world.storePreview }
      }
      if (path === '/configs') return world.configs.map(config => ({ ...config }))
      const config = path.match(/^\/configs\/(\d+)$/)
      if (config && options.method === 'PUT') {
        if (world.configsFail) throw new Error('request_failed')
        world.configs.find(row => row.id === Number(config[1])).value = options.body.value
        world.events.push(`config:${options.body.value}`)
        return {}
      }
      return world.businesses.find(row => row.id === Number(path.match(/business\/(\d+)/)[1]))
    }),
    publish: vi.fn(publish),
    applyMenu: vi.fn(),
    getWebsiteAppearance: vi.fn(async () => { throw new Error('ambiguous_website') }),
    getWebsiteSites: vi.fn(async () => world.websiteSites)
  }
  return world
}

const place = (name, lat = 30.27) => ({ name, phone: '+1 512 555 0100', email: 'real@place.example', address: '1 Main St', addressNotes: '', location: { lat, lng: -97.74 }, timezone: 'America/Chicago', schedule: null, logoUrl: null, coverUrl: null, placeId: 'x' })
const withMenu = { status: 'imported', provider: 'ubereats', sourceUrl: null, data: { categories: [{ external_id: 'c1', name: 'Soups' }], products: [{ external_id: 'p1', category_external_id: 'c1', name: 'Pho', price: 12 }] } }
const noMenu = { status: 'pending', provider: null, sourceUrl: null, data: null }
const storesOf = () => [{ key: '0', business: place('Sample Kitchen', 30.1), menu: withMenu }, { key: '3', business: place('Taco', 30.2), menu: withMenu }, { key: '7', business: place('Corner Cafe', 30.3), menu: noMenu }]
const marketplace = (patch = {}) => sanitizeOnboardingSession({ id: 'mk_1', vertical: 'marketplace', business: { name: 'City Eats Market' }, menu: { status: 'pending' }, marketplace: { done: true, stores: storesOf() }, ...patch })
const makeSource = (session, extra = {}) => ({ get: vi.fn(async () => session), markApplied: vi.fn(async () => ({ ok: true })), markMenuApplied: vi.fn(async () => ({ ok: true })), ...extra })
// What `navigator.locks` does: one holder at a time, in order of arrival.
const makeLocks = () => { let tail = Promise.resolve(); return { request: vi.fn((name, options, callback) => { const run = tail.then(() => callback()); tail = run.catch(() => {}); return run }) } }
const run = async (world, source, extra = {}) => {
  const patches = []
  await runOnboardingArrival({
    api: vi.fn(() => world.api),
    source,
    project: 'sampletenant',
    token: 'secret-token',
    root: ROOT,
    user,
    storageKey: KEY,
    storage: localStorage,
    locks: undefined,
    signal: new AbortController().signal,
    emit: patch => patches.push(patch),
    waitForProject: async () => ({ websiteProduct: 'web_marketplace_26' }),
    afterPublish: vi.fn(),
    wait: async () => {},
    ...extra
  })
  return { patches, final: patches.reduce(mergeArrivalState, {}) }
}
const externalIds = world => world.businesses.map(row => row.external_id)
const ALL = ['onboarding-a:mk_1:0', 'onboarding-a:mk_1:3', 'onboarding-a:mk_1:7']

// What a Convex from before v1.3 sends for a marketplace: only the marketplace name, no location, a pending menu and no `marketplace` field.
const oldMarketplace = () => sanitizeOnboardingSession({ id: 'old-market', vertical: 'marketplace', business: { name: 'City Eats Market' }, menu: { status: 'pending' } })

describe('a marketplace session from a Convex without v1.3', () => {
  it('creates no restaurant store and opens no walkthrough', async () => {
    const world = makeWorld()
    const source = makeSource(oldMarketplace())
    const { final, patches } = await run(world, source)
    expect(final.status).toBe('none')
    expect(patches.some(patch => patch.status === 'loading' || patch.status === 'applying')).toBe(false)
    expect(world.api.publish).not.toHaveBeenCalled()
    expect(source.markApplied).not.toHaveBeenCalled()
    expect(localStorage.getItem(KEY)).toBe(null)
  })

  it('is none too when every slot settled and no store is usable', async () => {
    const world = makeWorld()
    const { final } = await run(world, makeSource(marketplace({ marketplace: { done: true, stores: [] } })))
    expect(final.status).toBe('none')
    expect(world.api.publish).not.toHaveBeenCalled()
  })
})

describe('the words of the marketplace stages', () => {
  it('says «stores» in the plural for finding menus and for creating them, and keeps the singular for a restaurant', () => {
    const t = (key, fallback) => fallback
    expect(progressLabel(t, 'stores')).toBe('Finding menus for your stores…')
    expect(progressLabel(t, 'creating-stores')).toBe('Creating your stores…')
    expect(progressLabel(t, 'store')).toBe('Creating your store…')
  })
})

describe('creating the stores of a marketplace', () => {
  it('creates exactly the three stores, in order, once, and ends ready', async () => {
    const world = makeWorld()
    const source = makeSource(marketplace())
    const { final, patches } = await run(world, source)
    expect(externalIds(world)).toEqual(ALL)
    expect(world.api.publish).toHaveBeenCalledTimes(3)
    expect(patches.map(patch => patch.status).filter(Boolean)).toEqual(['loading', 'applying', 'ready'])
    expect(patches.filter(patch => patch.progress?.stage === 'creating-stores').map(patch => patch.progress)).toEqual([{ stage: 'creating-stores', done: 0, total: 3 }, { stage: 'creating-stores', done: 1, total: 3 }, { stage: 'creating-stores', done: 2, total: 3 }, { stage: 'creating-stores', done: 3, total: 3 }])
    expect(final).toMatchObject({ status: 'ready', error: null, progress: null, websiteUrl: 'https://sampletenant.example.test', session: { id: 'mk_1' } })
    expect(final.marketplace.stores.map(store => [store.key, store.name, store.hasMenu, store.enabled])).toEqual([['0', 'Sample Kitchen', true, true], ['3', 'Taco', true, true], ['7', 'Corner Cafe', false, true]])
    expect(final.marketplace.stores[0].url).toBe(`https://sampletenant.example.test/store/${world.businesses[0].slug}`)
    expect(final.business).toMatchObject({ id: world.businesses[0].id, name: 'Sample Kitchen' })
    expect(localStorage.getItem(KEY)).toBe(null)
    expect(Object.keys(localStorage).filter(key => key.startsWith(`${KEY}:marketplace:`))).toEqual([])
  })

  it('a private marketplace carries the preview token on its website link and on every store link', async () => {
    const world = makeWorld()
    world.storePreview = { private: true, token: 'tok-m', has_password: false }
    const { final } = await run(world, makeSource(marketplace()))
    expect(final.privacy).toMatchObject({ private: true, token: 'tok-m' })
    expect(final.websiteUrl).toBe('https://sampletenant.example.test/?preview=tok-m')
    expect(final.marketplace.stores[0].url).toBe(`https://sampletenant.example.test/store/${world.businesses[0].slug}?preview=tok-m`)
    // Make public (or a revoke) reaches every store link too
    const after = mergeArrivalState(final, { privacy: { private: false, token: 'tok-m', hasPassword: false } })
    expect(after.marketplace.stores[0].url).toBe(`https://sampletenant.example.test/store/${world.businesses[0].slug}`)
    expect(after.websiteUrl).toBe('https://sampletenant.example.test')
  })

  it('makes sample stores: the description, the owner as email, no real phone, no website color, and no Builder website', async () => {
    const world = makeWorld()
    await run(world, makeSource(marketplace()))
    expect(world.businesses.map(row => row.description)).toEqual(['Sample Kitchen', 'Taco', 'Corner Cafe'].map(name => `Sample store for your demo — not affiliated with ${name}`))
    for (const { draft } of world.publishCalls) {
      expect(draft.form).toMatchObject({ phone: '', email: 'owner@example.invalid', sample: true, websiteColor: '' })
      expect(businessPayload(draft, 1)).not.toHaveProperty('phone')
    }
    expect(world.publishCalls.map(call => call.draft.form.menuPending)).toEqual([undefined, undefined, true])
    expect(world.api.getWebsiteAppearance).not.toHaveBeenCalled()
    expect(world.builderCalls).toBe(0)
  })

  it('skips a store whose draft does not validate and never blocks the others', async () => {
    const stores = storesOf(); stores[1].business = { ...stores[1].business, location: null }
    const world = makeWorld()
    const source = makeSource(marketplace({ marketplace: { done: true, stores } }))
    const { final } = await run(world, source)
    expect(externalIds(world)).toEqual(['onboarding-a:mk_1:0', 'onboarding-a:mk_1:7'])
    expect(final.status).toBe('ready')
    expect(source.markApplied).toHaveBeenCalledWith(expect.objectContaining({ businessIds: world.businesses.map(row => row.id) }))
  })

  it('tells Convex with the ids of the stores, and only after every one is live and the default location is set', async () => {
    const world = makeWorld()
    const source = makeSource(marketplace())
    source.markApplied.mockImplementation(async () => { world.events.push('applied'); return { ok: true } })
    await run(world, source)
    expect(world.events).toEqual([`published:${ALL[0]}`, `published:${ALL[1]}`, `published:${ALL[2]}`, 'config:30.1', 'config:-97.74', 'applied'])
    expect(source.markApplied).toHaveBeenCalledOnce()
    expect(source.markApplied).toHaveBeenCalledWith(expect.objectContaining({ project: 'sampletenant', sessionId: 'mk_1', token: 'secret-token', businessIds: world.businesses.map(row => row.id) }))
    expect(source.markApplied.mock.calls[0][0]).not.toHaveProperty('businessId')
  })

  it('leaves the default location alone when it is already there or the project has no such configs', async () => {
    const there = makeWorld({ configs: [{ id: 31, key: 'location_default_latitude', value: '30.1' }, { id: 32, key: 'location_default_longitude', value: '-97.74' }] })
    await run(there, makeSource(marketplace()))
    expect(there.events.filter(event => event.startsWith('config:'))).toEqual([])
    const missing = makeWorld({ configs: [{ id: 40, key: 'something_else', value: 'x' }] })
    const source = makeSource(marketplace())
    const { final } = await run(missing, source)
    expect(final.status).toBe('ready')
    expect(missing.events.filter(event => event.startsWith('config:'))).toEqual([])
    expect(source.markApplied).toHaveBeenCalledOnce()
  })

  it('still tells Convex when the default location cannot be written', async () => {
    const world = makeWorld(); world.configsFail = true
    const source = makeSource(marketplace())
    const { final } = await run(world, source)
    expect(final.status).toBe('ready')
    expect(world.configs.map(config => config.value)).toEqual(['40.7', '-74'])
    expect(source.markApplied).toHaveBeenCalledOnce()
    expect(source.markApplied).toHaveBeenCalledWith(expect.objectContaining({ businessIds: world.businesses.map(row => row.id) }))
  })

  it('does not tell Convex when one store was refused: the others are live and the next load tries it again', async () => {
    const world = makeWorld(); world.rejected.add('3')
    const source = makeSource(marketplace())
    const { final } = await run(world, source)
    expect(externalIds(world)).toEqual([ALL[0], ALL[2]])
    expect(final.status).toBe('ready')
    expect(final.marketplace.stores.map(store => store.key)).toEqual(['0', '7'])
    expect(source.markApplied).not.toHaveBeenCalled()
  })

  it('shows an error to retry when a request fails, and the next load resumes without duplicating', async () => {
    const world = makeWorld(); world.crash = [undefined, 'midway']
    const source = makeSource(marketplace())
    const first = await run(world, source)
    expect(first.final).toMatchObject({ status: 'error', error: 'apply_failed' })
    expect(externalIds(world)).toEqual([ALL[0], ALL[1]])
    expect(world.businesses[1].enabled).toBe(false)
    expect(source.markApplied).not.toHaveBeenCalled()
    // the journal of the half-made store survived
    expect(readDraft(localStorage, `${KEY}:marketplace:3`)).toMatchObject({ storeKey: '3', journal: { businessId: world.businesses[1].id } })
    const second = await run(world, source)
    expect(second.final.status).toBe('ready')
    expect(externalIds(world)).toEqual(ALL)
    expect(world.businesses.map(row => row.enabled)).toEqual([true, true, true])
    // the first store was not touched again; the second resumed from its journal; the third is new
    expect(world.api.publish).toHaveBeenCalledTimes(4)
    expect(source.markApplied).toHaveBeenCalledOnce()
  })

  it('resumes after a reload in the middle with one store created, and finds a store whose journal was lost by its slug', async () => {
    const world = makeWorld(); world.crash = [undefined, 'before-enable']
    const source = makeSource(marketplace())
    await run(world, source)
    expect(world.businesses.map(row => row.enabled)).toEqual([true, false])
    for (const key of Object.keys(localStorage)) if (key.includes(':marketplace:')) localStorage.removeItem(key)
    const { final } = await run(world, source)
    expect(final.status).toBe('ready')
    expect(externalIds(world)).toEqual(ALL)
    expect(world.businesses.map(row => row.enabled)).toEqual([true, true, true])
  })

  it('does not duplicate when two runs go at the same time under one lock', async () => {
    const world = makeWorld()
    const locks = makeLocks()
    const source = makeSource(marketplace())
    const [one, two] = await Promise.all([run(world, source, { locks }), run(world, source, { locks })])
    expect(externalIds(world)).toEqual(ALL)
    expect(world.api.publish).toHaveBeenCalledTimes(3)
    expect(one.final.status).toBe('ready')
    expect(two.final.status).toBe('ready')
    for (const [name] of locks.request.mock.calls) expect(name).toBe(KEY)
    for (const [args] of source.markApplied.mock.calls) expect(args.businessIds).toEqual(world.businesses.map(row => row.id))
  })

  it('leaves the project alone when a store that is not of this session appears while it waits for the lock', async () => {
    const world = makeWorld()
    const locks = { request: vi.fn(async (name, options, callback) => { world.businesses.push({ id: 5, enabled: true, external_id: 'onboarding-a:other:1', slug: 'x' }); return callback() }) }
    const { final } = await run(world, makeSource(marketplace()), { locks })
    expect(final.status).toBe('none')
    expect(world.api.publish).not.toHaveBeenCalled()
  })
})

describe('waiting for the agent', () => {
  const pending = () => marketplace({ marketplace: { done: false, stores: [] } })

  it('is loading with the stores stage, asks again every 15 seconds and creates the stores once it is done', async () => {
    const world = makeWorld()
    const answers = [pending(), pending(), marketplace()]
    const created = []
    const source = makeSource(null, { get: vi.fn(async () => { created.push(world.api.publish.mock.calls.length); return answers.shift() || marketplace() }) })
    const wait = vi.fn(async () => {})
    const { patches, final } = await run(world, source, { wait })
    expect(patches[0]).toMatchObject({ status: 'loading' })
    expect(patches.find(patch => patch.progress?.stage === 'stores')).toMatchObject({ status: 'loading', progress: { stage: 'stores' } })
    expect(wait.mock.calls).toEqual([[15000], [15000]])
    expect(source.get).toHaveBeenCalledTimes(3)
    expect(created).toEqual([0, 0, 0])
    expect(externalIds(world)).toEqual(ALL)
    expect(final.status).toBe('ready')
  })

  it('creates nothing while it is not done, and gives up as unavailable after about 25 minutes', async () => {
    const world = makeWorld()
    const wait = vi.fn(async () => {})
    const { final } = await run(world, makeSource(pending()), { wait })
    expect(final).toMatchObject({ status: 'error', error: 'unavailable' })
    expect(wait).toHaveBeenCalledTimes(100)
    expect(world.api.publish).not.toHaveBeenCalled()
  })

  it('keeps waiting through a short Convex outage and stops at a refusal', async () => {
    const world = makeWorld()
    const answers = [pending(), new OnboardingSessionError('unavailable', { retryable: true }), marketplace()]
    const source = makeSource(null, { get: vi.fn(async () => { const next = answers.shift(); if (next instanceof Error) throw next; return next }) })
    expect((await run(world, source)).final.status).toBe('ready')
    const refused = makeSource(null, { get: vi.fn().mockResolvedValueOnce(pending()).mockRejectedValue(new OnboardingSessionError('unauthorized')) })
    expect((await run(makeWorld(), refused)).final).toMatchObject({ status: 'error', error: 'unauthorized' })
  })

  it('stops waiting when the run is cancelled', async () => {
    const abort = new AbortController()
    const world = makeWorld()
    const source = makeSource(pending())
    const { final } = await run(world, source, { signal: abort.signal, wait: async () => abort.abort() })
    expect(final.status).toBe('loading')
    expect(source.get).toHaveBeenCalledTimes(1)
    expect(world.api.publish).not.toHaveBeenCalled()
  })
})

describe('a project that already has marketplace stores', () => {
  const rows = (enabled = true) => ALL.map((externalId, index) => ({ id: 10 + index, name: `Store ${index}`, slug: `store_${index}`, enabled, external_id: externalId }))
  const applied = () => marketplace({ marketplace: { done: true, stores: [] }, businessIds: ['10', '11', '12'], businessId: 10, appliedAt: Date.now() - 1000 })

  it('shows the stores from api-core after Convex purged them, and creates and tells nothing', async () => {
    const world = makeWorld({ businesses: rows() }); world.categories.set(10, 1); world.categories.set(11, 1)
    const source = makeSource(applied())
    const { final } = await run(world, source)
    expect(final).toMatchObject({ status: 'ready', session: { id: 'mk_1', businessIds: ['10', '11', '12'] }, business: { id: 10 } })
    expect(final.marketplace.stores.map(store => [store.key, store.id, store.hasMenu])).toEqual([['0', 10, true], ['3', 11, true], ['7', 12, false]])
    expect(world.api.publish).not.toHaveBeenCalled()
    expect(source.markApplied).not.toHaveBeenCalled()
  })

  it('takes the first store with a menu as the one to try, or the first', async () => {
    const world = makeWorld({ businesses: rows() }); world.categories.set(11, 1)
    expect((await run(world, makeSource(applied()))).final.business.id).toBe(11)
    expect((await run(makeWorld({ businesses: rows() }), makeSource(applied()))).final.business.id).toBe(10)
  })

  it('is the normal Home, silently, when the stores exist and Convex does not answer (the next load tries again)', async () => {
    for (const source of [makeSource(null, { get: vi.fn(async () => { throw new OnboardingSessionError('unavailable', { retryable: true }) }) }), makeSource(null)]) {
      const world = makeWorld({ businesses: rows() })
      const { final, patches } = await run(world, source)
      expect(final).toMatchObject({ status: 'none', session: null, marketplace: null })
      expect(patches.some(patch => patch.status === 'ready')).toBe(false)
      expect(world.api.publish).not.toHaveBeenCalled()
      expect(source.markApplied).not.toHaveBeenCalled()
    }
  })

  it('shows an error when no store is live', async () => {
    expect((await run(makeWorld({ businesses: rows(false) }), makeSource(applied()))).final).toMatchObject({ status: 'error', error: 'store_inactive' })
  })

  it('is the normal Home after 30 days', async () => {
    const old = marketplace({ marketplace: { done: true, stores: [] }, businessId: 10, appliedAt: Date.now() - 31 * 24 * 60 * 60 * 1000 })
    expect((await run(makeWorld({ businesses: rows() }), makeSource(old))).final.status).toBe('none')
  })

  it('honours a dismissal only once Convex was told: before that the arrival goes on and finishes the stores and the call', async () => {
    localStorage.setItem(`${KEY}:arrival-dismissed`, '1')
    const done = makeSource(applied())
    expect((await run(makeWorld({ businesses: rows() }), done)).final.status).toBe('none')
    expect(done.markApplied).not.toHaveBeenCalled()
    const world = makeWorld({ businesses: rows().slice(0, 1) }); world.nextId = 20
    const source = makeSource(marketplace())
    const { final } = await run(world, source)
    expect(final.status).toBe('ready')
    expect(externalIds(world)).toEqual(ALL)
    expect(source.markApplied).toHaveBeenCalledWith(expect.objectContaining({ businessIds: [10, 20, 21] }))
    expect(localStorage.getItem(`${KEY}:arrival-dismissed`)).toBe('1')
  })

  it('resumes the missing stores of a session that was not applied yet, and one store alone is not a restaurant', async () => {
    const world = makeWorld({ businesses: rows().slice(0, 1) }); world.nextId = 20
    const source = makeSource(marketplace())
    const { final } = await run(world, source)
    expect(world.publishCalls.map(call => call.draft.storeKey)).toEqual(['3', '7'])
    expect(final.status).toBe('ready')
    expect(source.markApplied).toHaveBeenCalledWith(expect.objectContaining({ businessIds: [10, 20, 21] }))
  })

  it('stays out of the way with stores that are not of one marketplace session, and calls no Convex', async () => {
    for (const businesses of [[{ id: 1, external_id: 'onboarding-a:mk_1:0' }, { id: 2, external_id: 'onboarding-a:other:1' }], [{ id: 1, external_id: 'onboarding-a:mk_1:0' }, { id: 2, external_id: null }], [...rows(), { id: 9, external_id: null }], [{ id: 1, external_id: 'onboarding:abc' }]]) {
      const source = makeSource(marketplace())
      const { final } = await run(makeWorld({ businesses }), source)
      expect(final.status).toBe('none')
      expect(source.get).not.toHaveBeenCalled()
    }
  })

  it('does not take a store with a key for the restaurant of its session', async () => {
    const source = makeSource({ ...(await fixture('imported')), id: 'mk_1' })
    const { final } = await run(makeWorld({ businesses: [{ id: 1, name: 'x', slug: 'x', enabled: true, external_id: 'onboarding-a:mk_1:0' }] }), source)
    expect(source.markApplied).not.toHaveBeenCalledWith(expect.objectContaining({ businessId: 1 }))
    expect(final.status).not.toBe('error')
  })
})

describe('restaurant and franchise sessions are untouched', () => {
  it('still creates one restaurant store and tells Convex with businessId', async () => {
    const world = makeWorld({ businesses: [] })
    const imported = await fixture('imported')
    world.api.publish.mockImplementation(async draft => { const row = { id: 11, name: draft.form.name, slug: 's', enabled: true, external_id: businessPayload(draft, 1).external_id }; world.businesses = [row]; draft.journal.businessId = 11; return row })
    const source = makeSource(imported)
    const { final } = await run(world, source)
    expect(final).toMatchObject({ status: 'ready', business: { id: 11, external_id: 'onboarding-a:fixture-session' } })
    expect(final.marketplace).toBeUndefined()
    expect(source.markApplied).toHaveBeenCalledWith(expect.objectContaining({ businessId: 11 }))
    expect(source.markApplied.mock.calls[0][0]).not.toHaveProperty('businessIds')
  })

  it('still creates the store of a franchise', async () => {
    const world = makeWorld({ businesses: [] })
    world.api.publish.mockImplementation(async draft => { const row = { id: 12, name: draft.form.name, slug: 's', enabled: true, external_id: businessPayload(draft, 1).external_id }; world.businesses = [row]; draft.journal.businessId = 12; return row })
    const { final } = await run(world, makeSource({ ...(await fixture('imported')), vertical: 'franchise' }))
    expect(final.status).toBe('ready')
    expect(world.api.publish).toHaveBeenCalledOnce()
  })
})
