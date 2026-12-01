import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mergeArrivalState, progressOf, resetOnboardingArrivalCache, runOnboardingArrival, useOnboardingArrival } from '../useOnboardingArrival'
import { useStorePreview } from '../useStorePreview'
import { createFixtureOnboardingSessionSource } from '../../../../utils/onboardingSessionFixtures'
import { OnboardingSessionError } from '../../../../utils/onboardingSession'
import { businessPayload, createDraft, draftKey, readDraft } from '../../../../utils/storeOnboarding'
import { draftFromOnboardingSession, menuFromData } from '../../../../utils/onboardingSessionDraft'

const state = vi.hoisted(() => ({ api: null, source: null, session: {}, project: {}, language: 'en', refreshConfigs: vi.fn() }))
vi.mock('../../../../utils/storeOnboardingApi', () => ({ createOnboardingApi: (...args) => state.api(...args) }))
vi.mock('../../../../utils/onboardingSession', async importOriginal => ({ ...(await importOriginal()), resolveOnboardingSessionSource: () => state.source }))
vi.mock('../../../../contexts/ApiContext', () => ({ useApi: () => [{ root: 'https://test/v400/en/sampletenant', project: 'sampletenant' }] }))
vi.mock('../../../../contexts/SessionContext', () => ({ useSession: () => [state.session] }))
vi.mock('../../../../contexts/ConfigContext', () => ({ useConfig: () => [{}, { refreshConfigs: state.refreshConfigs }] }))
vi.mock('../../../../contexts/LanguageContext', () => ({ useLanguage: () => [null, (key, fallback) => fallback] }))
vi.mock('../../contexts/ProjectContext', () => ({ useProjectState: () => [state.project] }))

const ROOT = 'https://test/v400/en/sampletenant'
const KEY = draftKey(ROOT, 1)
const user = { id: 1, email: 'owner@example.invalid' }
const fixture = name => createFixtureOnboardingSessionSource(name).get({})

// An api-core in memory: the real draft goes through `publish`, which checkpoints like the real publisher does.
const BUILDER = '/dashboard/builder/products'
const BUILDER_URL = 'https://sample-site-market.sites.example.test'
// The Builder API in memory: list, create, update, theme, status and domain of the One store website.
const builderRequest = world => async (path, { method = 'GET', body } = {}) => {
  const route = `${method} ${path.split('?')[0]}`
  world.builderCalls.push({ route, body })
  if (world.builderGate) await world.builderGate
  if (world.builderError) throw world.builderError
  const site = world.builderProducts.find(product => route.includes(`${BUILDER}/${product.id}`))
  if (route === `GET ${BUILDER}`) return { result: world.builderProducts, pagination: { current_page: 1, total_pages: 1 } }
  if (route === `POST ${BUILDER}`) { world.builderProducts.push({ id: 40, product_type: 'marketplace_website', name: body.name, business_id: null, product_status: 'draft', temporal_domain: 'sample-site-market.sites.example.test' }); return world.builderProducts.at(-1) }
  if (route.endsWith('/themes')) return [{ id: 6, active: true }]
  if (route.endsWith('/domain')) return { domain: { temporal_domain: 'sample-site-market.sites.example.test', own: null } }
  if (route.endsWith('/status')) return Object.assign(site, body)
  if (method === 'PUT' && site && route === `PUT ${BUILDER}/${site.id}`) return Object.assign(site, { business_id: body.business_id })
  return {}
}

// api-core's store_preview in memory: GET, PUT { private?, password? } and POST /revoke answer { private, token, has_password }.
const storePreviewRequest = world => async (path, { method = 'GET', body } = {}) => {
  world.previewCalls.push({ route: `${method} ${path}`, body })
  if (world.previewGate && method === 'GET') await world.previewGate
  const queued = world.previewErrors.shift()
  if (queued) throw queued
  if (world.previewError) throw world.previewError
  if (!world.storePreview) throw Object.assign(new Error('request_failed'), { status: 404 })
  const preview = world.storePreview
  if (method === 'PUT') {
    if ('private' in body) preview.private = body.private
    if ('password' in body) preview.has_password = body.password !== null
  }
  if (path === '/store_preview/revoke') preview.token = `${preview.token}-new`
  return { ...preview }
}

// `foreign`: the store already has categories that are not the late import's own; `lookupErrors` fail the category lookup.
const makeWorld = ({ businesses = [], publishErrors = [], websiteSites = [], menuErrors = [], builderProducts = [], builderError = null, foreign = false, lookupErrors = [], storePreview = null, previewError = null, previewErrors = [], previewGate = null, builderGate = null } = {}) => {
  const world = { storePreview, previewError, previewErrors, previewGate, builderGate, previewCalls: [], builderProducts, builderError, builderCalls: [], businesses, publishCalls: [], publishErrors, listCalls: 0, appearance: { siteId: 3, themeId: 9 }, websiteSites, menuErrors, menuCalls: [], menuCreated: [], foreign, lookupErrors }
  const publish = async (draft, ownerId, save) => {
    world.publishCalls.push({ draft: structuredClone(draft), ownerId })
    const j = draft.journal
    const failure = world.publishErrors.shift()
    if (failure) throw failure
    j.started = true; await save(draft)
    const payload = businessPayload(draft, ownerId)
    j.businessId = 11; j.slug = payload.slug; await save(draft)
    if (draft.form.orderTypes.includes(1)) { j.zoneId = 77; await save(draft) }
    const row = { id: 11, name: payload.name, slug: payload.slug, enabled: false, external_id: payload.external_id }
    // Same order as the real publisher: zone, payments, then the menu.
    draft.form.payments.forEach((gateway, index) => { j.payments[index + 1] = 50 + index })
    await save(draft)
    for (const category of draft.form.categories) {
      j.categories[category.key] = 100 + Object.keys(j.categories).length; await save(draft)
      for (const product of category.products) { j.products[product.key] = 1000 + Object.keys(j.products).length; await save(draft) }
    }
    j.published = true; draft.step = 6; await save(draft)
    world.businesses = [{ ...row, enabled: true }]
    return { ...row, enabled: true }
  }
  // Like the real applyMenu: what the journal knows is not created again, and every resource is checkpointed.
  const applyMenu = async ({ businessId, categories, journal, checkpoint }) => {
    world.menuCalls.push({ businessId, categories: structuredClone(categories), journal: structuredClone(journal) })
    const failure = world.menuErrors.shift()
    if (failure) throw failure
    for (const category of categories) {
      if (!journal.categories[category.key]) { journal.categories[category.key] = 500 + world.menuCreated.length; world.menuCreated.push(category.key) }
      checkpoint(journal)
      for (const product of category.products) {
        if (!journal.products[product.key]) { journal.products[product.key] = 500 + world.menuCreated.length; world.menuCreated.push(product.key) }
        checkpoint(journal)
      }
    }
  }
  const api = {
    list: vi.fn(async () => { world.listCalls++; return world.businesses }),
    applyMenu: vi.fn(applyMenu),
    foreignMenu: vi.fn(async () => { const failure = world.lookupErrors.shift(); if (failure) throw failure; return world.foreign }),
    request: vi.fn(async (path, options) => { if (path.startsWith('/store_preview')) return storePreviewRequest(world)(path, options); if (path.startsWith('/dashboard/builder')) return builderRequest(world)(path, options); const id = Number(path.match(/business\/(\d+)/)[1]); return world.businesses.find(b => b.id === id) }),
    publish: vi.fn(publish),
    getWebsiteAppearance: vi.fn(async () => { if (!world.appearance) throw new Error('ambiguous_website'); return world.appearance }),
    getWebsiteSites: vi.fn(async () => world.websiteSites)
  }
  world.api = api
  return world
}

const makeSource = ({ session = null, error } = {}) => {
  const source = {
    get: vi.fn(async () => { if (error) throw error; return session }),
    markApplied: vi.fn(async () => ({ ok: true })),
    markMenuApplied: vi.fn(async () => ({ ok: true }))
  }
  return source
}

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
  // `websiteUrl` is derived from the site url and the privacy, as the entry does
  const final = patches.reduce(mergeArrivalState, {})
  return { patches, final }
}

beforeEach(() => { localStorage.clear(); resetOnboardingArrivalCache() })
afterEach(cleanup)

describe('arrival decision', () => {
  it('stays out of the way when the project has several stores or one that is not from the onboarding', async () => {
    for (const businesses of [[{ id: 1, external_id: 'onboarding-a:x' }, { id: 2, external_id: null }], [{ id: 1, external_id: null }], [{ id: 1, external_id: 'onboarding:nonce' }], [{ id: 1 }]]) {
      const source = makeSource({ session: await fixture('imported') })
      const { final, patches } = await run(makeWorld({ businesses }), source)
      expect(final.status).toBe('none')
      expect(patches).toHaveLength(1)
      expect(source.get).not.toHaveBeenCalled()
      expect(source.markApplied).not.toHaveBeenCalled()
    }
  })

  it('is none when Convex has no session, or the session was already applied', async () => {
    for (const session of [null, { ...(await fixture('imported')), appliedAt: 1700000000000, businessId: 4 }]) {
      const world = makeWorld()
      const { final } = await run(world, makeSource({ session }))
      expect(final.status).toBe('none')
      expect(world.api.publish).not.toHaveBeenCalled()
    }
  })

  it('applies a valid session with the owner as owner, saves the journal, tells Convex and clears the draft', async () => {
    const world = makeWorld({ websiteSites: [{ type: 'franchiseweb', temporal_domain: 'demo.example.invalid' }] })
    const source = makeSource({ session: await fixture('imported') })
    const afterPublish = vi.fn()
    const { patches, final } = await run(world, source, { afterPublish })
    expect(patches.map(patch => patch.status).filter(Boolean)).toEqual(['loading', 'applying', 'ready'])
    expect(world.publishCalls).toHaveLength(1)
    const { draft, ownerId } = world.publishCalls[0]
    expect(ownerId).toBe(1)
    expect(draft).toMatchObject({ source: 'onboarding-a', sessionId: 'fixture-session' })
    expect(draft.form.websiteAppearanceTarget).toEqual({ siteId: 3, themeId: 9 })
    expect(final).toMatchObject({ status: 'ready', business: { id: 11, enabled: true, external_id: 'onboarding-a:fixture-session' }, progress: null, error: null })
    expect(final.session.id).toBe('fixture-session')
    expect(source.markApplied).toHaveBeenCalledWith(expect.objectContaining({ project: 'sampletenant', sessionId: 'fixture-session', businessId: 11, token: 'secret-token' }))
    expect(afterPublish).toHaveBeenCalledOnce()
    expect(localStorage.getItem(KEY)).toBe(null)
  })

  it('reports progress from the publish journal', async () => {
    const world = makeWorld()
    const { patches } = await run(world, makeSource({ session: await fixture('imported') }))
    const progress = patches.map(patch => patch.progress).filter(Boolean)
    expect(progress[0]).toMatchObject({ done: 0, total: 2 + 1 + 1 + 3 + 9, stage: 'store' })
    expect(progress.at(-1)).toMatchObject({ done: 16, total: 16, stage: 'finishing' })
    expect(progress.some(entry => entry.stage === 'menu')).toBe(true)
    for (const entry of progress) expect(entry.done).toBeLessThanOrEqual(entry.total)
  })

  it('applies a pending menu with an empty menu', async () => {
    const world = makeWorld()
    const { final } = await run(world, makeSource({ session: await fixture('pending') }))
    expect(final.status).toBe('ready')
    expect(world.publishCalls[0].draft.form).toMatchObject({ menuPending: true, categories: [], orderTypes: [2] })
  })

  it('keeps the store when Convex cannot be told: the failure is not fatal', async () => {
    const source = makeSource({ session: await fixture('imported') })
    source.markApplied.mockRejectedValue(new OnboardingSessionError('unavailable', { retryable: true }))
    const { final } = await run(makeWorld(), source)
    expect(final.status).toBe('ready')
    expect(source.markApplied).toHaveBeenCalledOnce()
  })

  it('hands an incomplete session to the walkthrough with the draft seeded at the first invalid step', async () => {
    const world = makeWorld()
    const { final, patches } = await run(world, makeSource({ session: await fixture('invalid') }))
    expect(final.status).toBe('needs-review')
    expect(patches.some(patch => patch.status === 'applying')).toBe(false)
    expect(world.api.publish).not.toHaveBeenCalled()
    const seeded = readDraft(localStorage, KEY)
    expect(seeded).toMatchObject({ source: 'onboarding-a', sessionId: 'fixture-invalid', step: 0 })
    expect(seeded.form.name).toBe('Sample Kitchen Example')
    expect(seeded.form.categories).toHaveLength(3)
  })

  it('does not overwrite the draft the owner is already reviewing', async () => {
    const session = await fixture('invalid')
    const own = draftFromOnboardingSession(session, user)
    own.form.phone = '5125550100'
    own.step = 1
    localStorage.setItem(KEY, JSON.stringify(own))
    const world = makeWorld()
    const { final } = await run(world, makeSource({ session }))
    expect(final.status).toBe('needs-review')
    expect(world.api.publish).not.toHaveBeenCalled()
    expect(readDraft(localStorage, KEY)).toMatchObject({ step: 1, nonce: own.nonce, form: { phone: '5125550100' } })
  })

  describe('a new menu while the store is not published (contract v1.4)', () => {
    const newMenu = { categories: [{ external_id: 'cat-new', name: 'Specials', description: null, image: null, rank: 1, enabled: true }], products: [{ external_id: 'prod-new', category_external_id: 'cat-new', name: 'Banh mi', description: null, image: null, price: 9, rank: 1, enabled: true, is_hidden: false }] }
    const withNewMenu = async (patch = {}) => { const session = await fixture('invalid'); return { ...session, menu: { ...session.menu, data: newMenu, currentImportId: 'fixture-import-2', ...patch } } }
    // The owner's draft from the first session, edited in the walkthrough.
    const reviewing = async () => {
      const own = draftFromOnboardingSession(await fixture('invalid'), user)
      Object.assign(own.form, { phone: '5125550100' })
      own.step = 1
      return own
    }
    const save = draft => localStorage.setItem(KEY, JSON.stringify(draft))

    it('records the import the menu came from when it seeds the draft', async () => {
      await run(makeWorld(), makeSource({ session: await fixture('invalid') }))
      expect(readDraft(localStorage, KEY).menuImportId).toBe('fixture-import-0')
    })

    it('replaces only the menu of the draft when the session has a newer import, under the walkthrough lock name', async () => {
      const own = await reviewing()
      save(own)
      const locks = { request: vi.fn((name, options, callback) => callback()) }
      const { final } = await run(makeWorld(), makeSource({ session: await withNewMenu() }), { locks })
      expect(final.status).toBe('needs-review')
      expect(locks.request).toHaveBeenCalledWith(KEY, expect.anything(), expect.any(Function))
      const stored = readDraft(localStorage, KEY)
      expect(stored).toMatchObject({ nonce: own.nonce, step: 1, menuImportId: 'fixture-import-2', form: { phone: '5125550100', name: 'Sample Kitchen Example', menuMode: 'manual' } })
      expect(stored.form.categories).toEqual(menuFromData(newMenu))
      expect(stored.form.categories.map(category => category.name)).toEqual(['Specials'])
    })

    it('does not touch the draft when the import is the same, or the session has no usable menu', async () => {
      const own = await reviewing()
      own.form.categories[0].name = 'Edited by the owner'
      save(own)
      await run(makeWorld(), makeSource({ session: await fixture('invalid') }))
      for (const patch of [{ currentImportId: null }, { data: null }]) await run(makeWorld(), makeSource({ session: await withNewMenu(patch) }))
      expect(JSON.parse(localStorage.getItem(KEY))).toEqual(own)
    })

    it('leaves a draft saved before v1.4 exactly as it is, id included: the owner may have edited its menu', async () => {
      const own = await reviewing()
      delete own.menuImportId
      save(own)
      const before = localStorage.getItem(KEY)
      await run(makeWorld(), makeSource({ session: await withNewMenu() }))
      expect(localStorage.getItem(KEY)).toBe(before)
    })

    it('patches only the menu fields of the stored draft', async () => {
      const own = await reviewing()
      own.extra = { kept: true }
      own.step = 4
      save(own)
      await run(makeWorld(), makeSource({ session: await withNewMenu() }))
      const stored = JSON.parse(localStorage.getItem(KEY))
      expect(stored).toEqual({ ...own, menuImportId: 'fixture-import-2', form: { ...own.form, categories: menuFromData(newMenu), menuMode: 'manual' } })
    })

    it('takes the first import when the draft was seeded with the menu still pending and the owner has no menu of their own', async () => {
      const pending = { ...(await fixture('pending')), business: (await fixture('invalid')).business }
      await run(makeWorld(), makeSource({ session: pending }))
      expect(readDraft(localStorage, KEY)).toMatchObject({ menuImportId: null, form: { menuPending: true, categories: [] } })
      await run(makeWorld(), makeSource({ session: { ...(await withNewMenu()), id: 'fixture-pending' } }))
      const stored = readDraft(localStorage, KEY)
      expect(stored.menuImportId).toBe('fixture-import-2')
      expect(stored.form.categories.map(category => category.name)).toEqual(['Specials'])
      expect(stored.form.menuPending).toBeUndefined()
    })

    it('keeps the menu the owner built while the emailed one was pending, and does not consume the new import', async () => {
      const pending = { ...(await fixture('pending')), business: (await fixture('invalid')).business }
      await run(makeWorld(), makeSource({ session: pending }))
      const own = JSON.parse(localStorage.getItem(KEY))
      own.form.categories = menuFromData((await fixture('imported')).menu.data)
      save(own)
      await run(makeWorld(), makeSource({ session: { ...(await withNewMenu()), id: 'fixture-pending' } }))
      expect(JSON.parse(localStorage.getItem(KEY))).toEqual(own)
    })

    it('a draft whose menu may be edited does not consume the new import: it is published without an import and the new menu is still offered', async () => {
      const own = await reviewing()
      delete own.menuImportId
      own.form.categories[0].name = 'Edited by the owner'
      save(own)
      const session = await withNewMenu()
      await run(makeWorld(), makeSource({ session }))
      // the walkthrough publishes the store and removes its draft; the arrival then finds the store
      localStorage.removeItem(KEY)
      const world = makeWorld({ businesses: [{ id: 11, name: 'Sample Kitchen Example', slug: 'sample-kitchen_ab', enabled: true, external_id: 'onboarding-a:fixture-invalid' }], foreign: true })
      const source = makeSource({ session })
      await run(world, source)
      expect(source.markApplied).toHaveBeenCalledWith(expect.objectContaining({ importId: null, businessId: 11 }))
      expect(localStorage.getItem(`${KEY}:menu-import`)).toBe(null)
      // Convex now reports the new import as late and the store has its own menu
      const late = { ...session, appliedAt: Date.now(), businessId: 11, menu: { ...session.menu, lateArrival: true, importId: 'fixture-import-2' } }
      const again = await run(world, makeSource({ session: late }))
      expect(again.final.menuUpdate).toMatchObject({ status: 'pending', importId: 'fixture-import-2' })
    })

    it('is a storage error, and still no publish, when the draft cannot be saved', async () => {
      save(await reviewing())
      const storage = { getItem: key => localStorage.getItem(key), setItem: () => { throw new Error('quota') }, removeItem: key => localStorage.removeItem(key) }
      const world = makeWorld()
      const { final } = await run(world, makeSource({ session: await withNewMenu() }), { storage })
      expect(final).toMatchObject({ status: 'error', error: 'storage_unavailable' })
      expect(world.api.publish).not.toHaveBeenCalled()
    })
  })

  describe('the import told to Convex when the store is applied (contract v1.4)', () => {
    const toldImport = source => source.markApplied.mock.calls[0][0].importId
    it('sends the import of the draft that was published, not the session current one', async () => {
      const own = draftFromOnboardingSession(await fixture('imported'), user)
      own.journal.started = true
      own.menuImportId = 'fixture-import-A'
      localStorage.setItem(KEY, JSON.stringify(own))
      const source = makeSource({ session: { ...(await fixture('imported')), menu: { ...(await fixture('imported')).menu, currentImportId: 'fixture-import-B' } } })
      await run(makeWorld(), source)
      expect(toldImport(source)).toBe('fixture-import-A')
    })

    it('sends the session current import when the draft is built from the session', async () => {
      const source = makeSource({ session: await fixture('imported') })
      await run(makeWorld(), source)
      expect(toldImport(source)).toBe('fixture-import-0')
    })

    it('sends none for a legacy draft, a pending menu or a sample menu', async () => {
      const own = draftFromOnboardingSession(await fixture('imported'), user)
      own.journal.started = true
      delete own.menuImportId
      const sample = structuredClone(own)
      sample.menuImportId = 'fixture-import-0'
      sample.form.menuMode = 'sample'
      for (const [draft, session] of [[own, await fixture('imported')], [sample, await fixture('imported')], [null, await fixture('pending')]]) {
        localStorage.clear()
        if (draft) localStorage.setItem(KEY, JSON.stringify(draft))
        const source = makeSource({ session })
        await run(makeWorld(), source)
        expect(source.markApplied).toHaveBeenCalledOnce()
        expect(toldImport(source)).toBe(null)
      }
    })

    it('keeps the import until Convex has been told, across loads', async () => {
      const source = makeSource({ session: await fixture('imported') })
      source.markApplied.mockRejectedValueOnce(new OnboardingSessionError('unavailable', { retryable: true }))
      const world = makeWorld()
      await run(world, source)
      expect(localStorage.getItem(`${KEY}:menu-import`)).not.toBe(null)
      await run(world, source)
      expect(source.markApplied.mock.calls.map(([args]) => args.importId)).toEqual(['fixture-import-0', 'fixture-import-0'])
      expect(localStorage.getItem(`${KEY}:menu-import`)).toBe(null)
    })

    it('ignores the import remembered for another session', async () => {
      localStorage.setItem(`${KEY}:menu-import`, JSON.stringify({ sessionId: 'someone-else', importId: 'fixture-import-9' }))
      const world = makeWorld({ businesses: [{ id: 11, name: 'Sample Kitchen Example', slug: 'sample-kitchen_ab', enabled: true, external_id: 'onboarding-a:fixture-session' }] })
      const source = makeSource({ session: await fixture('imported') })
      await run(world, source)
      expect(toldImport(source)).toBe(null)
    })
  })

  it('leaves a half-published walkthrough of another source alone', async () => {
    const draft = draftFromOnboardingSession(await fixture('imported'), user)
    delete draft.source
    delete draft.sessionId
    draft.journal.started = true
    localStorage.setItem(KEY, JSON.stringify(draft))
    const world = makeWorld()
    const { final } = await run(world, makeSource({ session: await fixture('imported') }))
    expect(final.status).toBe('none')
    expect(world.api.publish).not.toHaveBeenCalled()
    expect(readDraft(localStorage, KEY).nonce).toBe(draft.nonce)
  })
})

const seedOwnDraft = async () => localStorage.setItem(KEY, JSON.stringify(draftFromOnboardingSession(await fixture('imported'), user)))

describe('Convex failures', () => {
  it.each([['unauthorized', false], ['forbidden', false], ['unavailable', true]])('shows %s as an error when this browser has a draft of the onboarding, and never creates a store', async (code, retryable) => {
    await seedOwnDraft()
    const world = makeWorld()
    const { final } = await run(world, makeSource({ error: new OnboardingSessionError(code, { retryable }) }))
    expect(final).toMatchObject({ status: 'error', error: code })
    expect(world.api.publish).not.toHaveBeenCalled()
  })

  it.each(['unauthorized', 'forbidden', 'unavailable', 'bad_response'])('stays silent on %s for a project with no store and no draft of its own', async code => {
    const world = makeWorld()
    const { final, patches } = await run(world, makeSource({ error: new OnboardingSessionError(code) }))
    expect(final).toMatchObject({ status: 'none', error: null })
    expect(patches.some(patch => patch.status === 'loading' || patch.status === 'error')).toBe(false)
    expect(world.api.publish).not.toHaveBeenCalled()
  })

  it('is not loading until Convex answers with a session that can be applied', async () => {
    for (const session of [null, { ...(await fixture('imported')), appliedAt: 1700000000000, businessId: 4 }]) {
      const { patches } = await run(makeWorld(), makeSource({ session }))
      expect(patches.some(patch => patch.status === 'loading')).toBe(false)
    }
    const { patches } = await run(makeWorld(), makeSource({ session: await fixture('imported') }))
    expect(patches[0]).toMatchObject({ status: 'loading' })
  })

  it('treats an unusable session as none with its error code', async () => {
    const { final } = await run(makeWorld(), makeSource({ error: new OnboardingSessionError('invalid_session') }))
    expect(final).toMatchObject({ status: 'none', error: 'invalid_session' })
  })

  it('reports an error when the stores cannot be listed', async () => {
    const world = makeWorld()
    world.api.list.mockRejectedValue(new Error('request_failed'))
    const source = makeSource({ session: await fixture('imported') })
    const patches = []
    await expect(runOnboardingArrival({ api: () => world.api, source, signal: new AbortController().signal, emit: p => patches.push(p), storage: localStorage, storageKey: KEY })).rejects.toThrow('request_failed')
    expect(source.get).not.toHaveBeenCalled()
  })
})

describe('an existing onboarding store', () => {
  const row = (extra = {}) => ({ id: 11, name: 'Sample Kitchen Example', slug: 'sample-kitchen_ab', enabled: true, external_id: 'onboarding-a:fixture-session', ...extra })

  it('is ready, and tells Convex only when it has not been told', async () => {
    const world = makeWorld({ businesses: [row()] })
    const unmarked = makeSource({ session: await fixture('imported') })
    const { final } = await run(world, unmarked)
    expect(final).toMatchObject({ status: 'ready', business: { id: 11, slug: 'sample-kitchen_ab' } })
    expect(unmarked.markApplied).toHaveBeenCalledWith(expect.objectContaining({ sessionId: 'fixture-session', businessId: 11 }))
    const marked = makeSource({ session: { ...(await fixture('imported')), appliedAt: 1700000000000, businessId: 11 } })
    await run(world, marked)
    expect(marked.markApplied).not.toHaveBeenCalled()
    expect(world.api.publish).not.toHaveBeenCalled()
  })

  it('is ready when Convex no longer has or cannot read the session', async () => {
    for (const source of [makeSource({ session: null }), makeSource({ error: new OnboardingSessionError('unavailable') })]) {
      const { final } = await run(makeWorld({ businesses: [row()] }), source)
      expect(final).toMatchObject({ status: 'ready', session: null })
      expect(source.markApplied).not.toHaveBeenCalled()
    }
  })

  it('does not mark a store that is still disabled, and never shows it as ready', async () => {
    const source = makeSource({ session: await fixture('imported') })
    const { final } = await run(makeWorld({ businesses: [row({ enabled: false })] }), source)
    expect(final).toMatchObject({ status: 'error', error: 'store_inactive' })
    expect(source.markApplied).not.toHaveBeenCalled()
  })

  it('goes back to the normal Home when the demo was applied more than 30 days ago, and keeps it within 30 days', async () => {
    const day = 24 * 60 * 60 * 1000
    const imported = await fixture('imported')
    for (const [appliedAt, status] of [[Date.now() - 31 * day, 'none'], [new Date(Date.now() - 31 * day).toISOString(), 'none'], [Date.now() - 29 * day, 'ready'], ['not a date', 'ready']]) {
      const { final } = await run(makeWorld({ businesses: [row()] }), makeSource({ session: { ...imported, appliedAt, businessId: 11 } }))
      expect(final.status).toBe(status)
    }
  })

  it('stays out of the way once the owner dismissed the arrival: no skeleton, one quiet read of the session, no store call', async () => {
    localStorage.setItem(`${KEY}:arrival-dismissed`, '1')
    const source = makeSource({ session: await fixture('imported') })
    const world = makeWorld({ businesses: [row()] })
    const { final, patches } = await run(world, source)
    expect(final.status).toBe('none')
    expect(patches.some(patch => patch.status === 'loading' || patch.status === 'ready')).toBe(false)
    expect(source.get).toHaveBeenCalledOnce()
    expect(source.markApplied).not.toHaveBeenCalled()
    expect(world.api.applyMenu).not.toHaveBeenCalled()
    expect(localStorage.getItem(`${KEY}:arrival-dismissed`)).toBe('1')
  })

  it('links "Your demo" to the Builder website made for the store, with its real data, and never to the v26 /store link', async () => {
    const world = makeWorld({ businesses: [row()], websiteSites: [{ type: 'franchiseweb', temporal_domain: 'demo.example.invalid' }] })
    const { patches, final } = await run(world, makeSource({ session: await fixture('imported') }))
    expect(final).toMatchObject({ status: 'ready', websiteUrl: BUILDER_URL })
    expect(patches.every(patch => !patch.siteUrl || (patch.siteUrl === BUILDER_URL && !patch.siteUrl.includes('/store/')))).toBe(true)
    expect(world.api.getWebsiteSites).not.toHaveBeenCalled()
    const update = world.builderCalls.find(call => call.route === `PUT ${BUILDER}/40`).body
    expect(update).toEqual({ name: 'Sample Kitchen Example', business_id: 11, settings: { name: 'Sample Kitchen Example', description: 'Sample Kitchen Example · 123 Example Street, Sample City' } })
    expect(world.builderCalls.find(call => call.route.endsWith('/draft')).body).toEqual({ values: { tokens: { color: { primary: '#C2410C' } } } })
    expect(JSON.parse(localStorage.getItem(`${KEY}:builder-site`))).toEqual({ businessId: 11, productId: 40, done: true })
  })

  it('links the website with the preview token of the private store, and with the plain url when the token cannot be read', async () => {
    const withToken = await run(makeWorld({ businesses: [row()], storePreview: { private: true, token: 'tok-1', has_password: false } }), makeSource({ session: await fixture('imported') }))
    expect(withToken.final.websiteUrl).toBe(`${BUILDER_URL}/?preview=tok-1`)

    localStorage.clear() // the journal of the first run says its site was made
    const withoutToken = await run(makeWorld({ businesses: [row()] }), makeSource({ session: await fixture('imported') }))
    expect(withoutToken.final).toMatchObject({ status: 'ready', websiteUrl: BUILDER_URL })
  })

  it('reads the privacy of the store with the website: private keeps the token and the plain url apart, public leaves the url as it is', async () => {
    const source = async () => makeSource({ session: await fixture('imported') })
    const open = await run(makeWorld({ businesses: [row()], storePreview: { private: true, token: 'tok-1', has_password: true } }), await source())
    expect(open.final).toMatchObject({ privacy: { private: true, token: 'tok-1', hasPassword: true }, siteUrl: BUILDER_URL, websiteUrl: `${BUILDER_URL}/?preview=tok-1` })

    localStorage.clear()
    const published = await run(makeWorld({ businesses: [row()], storePreview: { private: false, token: 'tok-1', has_password: false } }), await source())
    expect(published.final).toMatchObject({ privacy: { private: false, hasPassword: false }, websiteUrl: BUILDER_URL })
  })

  it('only a 404 of store_preview means public (api-core without the endpoint yet); it is not retried', async () => {
    const world = makeWorld({ businesses: [row()] })
    const { final } = await run(world, makeSource({ session: await fixture('imported') }))
    expect(final).toMatchObject({ status: 'ready', privacy: { private: false, token: '', hasPassword: false }, websiteUrl: BUILDER_URL })
    expect(world.previewCalls).toHaveLength(1)
  })

  it('retries a failed read once: a 500 and then a 200 is the real answer', async () => {
    const world = makeWorld({ businesses: [row()], storePreview: { private: true, token: 'tok-1', has_password: false }, previewErrors: [Object.assign(new Error('request_failed'), { status: 500 })] })
    const { final } = await run(world, makeSource({ session: await fixture('imported') }))
    expect(world.previewCalls).toHaveLength(2)
    expect(final).toMatchObject({ privacy: { private: true, token: 'tok-1' }, websiteUrl: `${BUILDER_URL}/?preview=tok-1` })
  })

  it('a read that fails twice (5xx, network) is unknown, not public: no controls, no token, and the arrival is still ready', async () => {
    for (const failure of [Object.assign(new Error('request_failed'), { status: 500 }), new Error('network')]) {
      localStorage.clear()
      const world = makeWorld({ businesses: [row()], storePreview: { private: true, token: 'tok-1', has_password: false }, previewError: failure })
      const { final } = await run(world, makeSource({ session: await fixture('imported') }))
      expect(world.previewCalls).toHaveLength(2)
      expect(final).toMatchObject({ status: 'ready', privacy: { unknown: true }, websiteUrl: BUILDER_URL })
    }
    localStorage.clear() // a malformed answer is unknown too
    const malformed = await run(makeWorld({ businesses: [row()], storePreview: { private: 'yes' } }), makeSource({ session: await fixture('imported') }))
    expect(malformed.final).toMatchObject({ privacy: { unknown: true }, websiteUrl: BUILDER_URL })
  })

  it('gives the Builder website the saved business logo next to the session color', async () => {
    const world = makeWorld({ businesses: [row({ logo: 'https://cdn.example.invalid/saved.png' })], websiteSites: [{ type: 'franchiseweb', temporal_domain: 'demo.example.invalid' }] })
    const session = await fixture('imported')
    await run(world, makeSource({ session: { ...session, business: { ...session.business, logoUrl: 'https://cdn.example.invalid/logo.png' } } }))
    expect(world.builderCalls.filter(call => call.route.endsWith('/draft')).map(call => call.body)).toEqual([{ values: { tokens: { color: { primary: '#C2410C' } } } }, { values: { images: { logotype: 'https://cdn.example.invalid/saved.png' } } }])
  })

  it.each([
    ['https://img.cdn4dd.com/logo.png', null],
    ['https://foreign.example.test/logo.png', 'ubereats']
  ])('does not send a marketplace original to Builder with project images enabled: %s', async (logo, logoSource) => {
    vi.stubEnv('VITE_MENU_IMPORT_PROJECT_IMAGES_ENABLED', 'true')
    try {
      const world = makeWorld({ businesses: [row({ logo })] })
      const session = await fixture('imported')
      await run(world, makeSource({ session: { ...session, business: { ...session.business, logoUrl: logo, logoSource } } }))
      expect(world.builderCalls.filter(call => call.route.endsWith('/draft')).map(call => call.body)).toEqual([
        { values: { tokens: { color: { primary: '#C2410C' } } } }
      ])
    } finally { vi.unstubAllEnvs() }
  })

  it('creates the Builder website once across loads', async () => {
    const world = makeWorld({ businesses: [row()] })
    await run(world, makeSource())
    const again = await run(world, makeSource())
    expect(again.final.websiteUrl).toBe(BUILDER_URL)
    expect(world.builderCalls.filter(call => call.route === `POST ${BUILDER}`)).toHaveLength(1)
    // The second load only reads: update and status were written once (no session, so no color).
    expect(world.builderCalls.filter(call => call.route.startsWith('PUT'))).toHaveLength(2)
  })

  it('ignores a Builder journal of another store', async () => {
    localStorage.setItem(`${KEY}:builder-site`, JSON.stringify({ businessId: 99, productId: 40, done: true }))
    const world = makeWorld({ businesses: [row()] })
    expect((await run(world, makeSource())).final.websiteUrl).toBe(BUILDER_URL)
  })

  it('keeps the link empty when the Builder fails, and the arrival is still ready', async () => {
    const world = makeWorld({ businesses: [row()], builderError: new Error('request_failed') })
    const { final } = await run(world, makeSource({ session: await fixture('imported') }))
    expect(final).toMatchObject({ status: 'ready', websiteUrl: null })
    expect(world.api.getWebsiteSites).not.toHaveBeenCalled()
  })

  it('keeps the link empty when the lock is cancelled', async () => {
    const locks = { request: vi.fn(async (name) => { if (name.endsWith(':builder-site')) throw new DOMException('aborted', 'AbortError'); return {} }) }
    const { final } = await run(makeWorld({ businesses: [row()] }), makeSource(), { locks })
    expect(final).toMatchObject({ status: 'ready', websiteUrl: null })
  })

  it('resumes a publish that stopped after creating the store, from the stored journal', async () => {
    const draft = draftFromOnboardingSession(await fixture('imported'), user)
    Object.assign(draft.journal, { started: true, businessId: 11, slug: 'sample-kitchen_ab' })
    localStorage.setItem(KEY, JSON.stringify(draft))
    const world = makeWorld({ businesses: [row({ enabled: false })] })
    const { final } = await run(world, makeSource({ session: await fixture('imported') }))
    expect(world.publishCalls).toHaveLength(1)
    expect(world.publishCalls[0].draft.nonce).toBe(draft.nonce)
    expect(final.status).toBe('ready')
    expect(localStorage.getItem(KEY)).toBe(null)
  })
})

describe('apply failures', () => {
  it('stops with an error, and a retry builds the store when nothing was saved yet', async () => {
    const world = makeWorld({ publishErrors: [new Error('request_failed')] })
    // The first attempt dies before the first checkpoint: nothing is stored.
    const first = await run(world, makeSource({ session: await fixture('imported') }))
    expect(first.final).toMatchObject({ status: 'error', error: 'apply_failed', progress: null })
    expect(localStorage.getItem(KEY)).toBe(null)
    const second = await run(world, makeSource({ session: await fixture('imported') }))
    expect(second.final.status).toBe('ready')
  })

  it('resumes the stored draft when a publish stopped after its first checkpoint', async () => {
    const world = makeWorld()
    world.api.publish.mockImplementationOnce(async (draft, ownerId, save) => { draft.journal.started = true; await save(draft); throw new Error('request_failed') })
    const source = makeSource({ session: await fixture('imported') })
    const first = await run(world, source)
    expect(first.final).toMatchObject({ status: 'error', error: 'apply_failed' })
    const stored = readDraft(localStorage, KEY)
    expect(stored.journal.started).toBe(true)
    const again = await run(world, source)
    expect(again.final.status).toBe('ready')
    expect(world.publishCalls.at(-1).draft.nonce).toBe(stored.nonce)
  })

  it('publishes without the website color when the color is what fails', async () => {
    const world = makeWorld({ publishErrors: [Object.assign(new Error('website_target_changed'), {})] })
    const { final } = await run(world, makeSource({ session: await fixture('imported') }))
    expect(final.status).toBe('ready')
    expect(world.publishCalls).toHaveLength(2)
    expect(world.publishCalls[0].draft.form.websiteColor).toBe('#C2410C')
    expect(world.publishCalls[1].draft.form.websiteColor).toBe('')
    expect(world.publishCalls[1].draft.form.websiteAppearanceTarget).toBeUndefined()
  })

  it('applies the store without the color when the website cannot be read', async () => {
    const world = makeWorld()
    world.appearance = null
    const { final } = await run(world, makeSource({ session: await fixture('imported') }))
    expect(final.status).toBe('ready')
    expect(world.publishCalls[0].draft.form.websiteColor).toBe('')
  })

  it('sends the owner to the walkthrough when api-core refuses the store before creating it', async () => {
    const world = makeWorld({ publishErrors: [Object.assign(new Error('request_failed'), { rejected: true })] })
    const { final } = await run(world, makeSource({ session: await fixture('imported') }))
    expect(final.status).toBe('needs-review')
    expect(readDraft(localStorage, KEY)).toMatchObject({ source: 'onboarding-a', step: 5 })
  })

  it('does not run when it cannot store the draft for the walkthrough', async () => {
    const storage = { getItem: () => null, setItem: () => { throw new Error('quota') }, removeItem: () => {} }
    const world = makeWorld()
    const { final } = await run(world, makeSource({ session: await fixture('invalid') }), { storage })
    expect(final).toMatchObject({ status: 'error', error: 'storage_unavailable' })
  })
})

describe('a late menu (contract v1.1)', () => {
  const DAY = 24 * 60 * 60 * 1000
  const row = (extra = {}) => ({ id: 11, name: 'Sample Kitchen Example', slug: 'sample-kitchen_ab', enabled: true, external_id: 'onboarding-a:fixture-pending', ...extra })
  const late = async (patch = {}) => ({ ...(await fixture('late')), ...patch })
  const withMenu = async menu => { const session = await late(); return { ...session, menu: { ...session.menu, ...menu } } }
  const TOTAL = 3 + 9
  afterEach(() => sessionStorage.clear())

  it('adds only categories and products to the existing store, with the disabled ones disabled, then tells Convex and shows the count', async () => {
    const world = makeWorld({ businesses: [row()] })
    const source = makeSource({ session: await late() })
    const { patches, final } = await run(world, source)
    expect(world.api.publish).not.toHaveBeenCalled()
    expect(source.markApplied).not.toHaveBeenCalled()
    expect(world.api.applyMenu).toHaveBeenCalledOnce()
    const [{ businessId, categories }] = world.menuCalls
    expect(businessId).toBe(11)
    expect(categories.map(category => category.name)).toEqual(['Starters', 'Noodle soups', 'Drinks'])
    expect(categories.flatMap(category => category.products).filter(product => product.enabled === false).map(product => product.name).sort()).toEqual(['Bun bo hue', 'Retired soda'])
    expect(world.menuCreated).toHaveLength(TOTAL)
    expect(source.markMenuApplied).toHaveBeenCalledWith(expect.objectContaining({ project: 'sampletenant', token: 'secret-token', sessionId: 'fixture-pending', importId: 'fixture-import-1', businessId: 11 }))
    // the screen never leaves ready: applying 0 -> n -> total, then done
    expect(patches.map(patch => patch.status).filter(Boolean)).toEqual(['loading', 'ready'])
    const steps = patches.map(patch => patch.menuUpdate).filter(Boolean)
    expect(steps[0]).toEqual({ status: 'applying', done: 0, total: TOTAL, importId: 'fixture-import-1' })
    expect(steps.filter(step => step.status === 'applying').map(step => step.done)).toEqual(expect.arrayContaining([0, 1, TOTAL]))
    expect(steps.at(-1)).toEqual({ status: 'done', importId: 'fixture-import-1', reviewCount: 2 })
    expect(final).toMatchObject({ status: 'ready', menuUpdate: { status: 'done', reviewCount: 2 } })
    // the session reads as imported, with nothing left to add
    expect(final.session.menu).toMatchObject({ status: 'imported', lateArrival: false, data: null })
    // acknowledged: the journal is gone, the notice is remembered
    expect(localStorage.getItem(`${KEY}:menu-journal:fixture-import-1`)).toBe(null)
    expect(JSON.parse(localStorage.getItem(`${KEY}:menu-done`))).toEqual({ importId: 'fixture-import-1', reviewCount: 2 })
  })

  it('never adds the late menu of another session to this store, nor tells Convex about it', async () => {
    const world = makeWorld({ businesses: [row({ external_id: 'onboarding-a:another-session' })] })
    const source = makeSource({ session: await late() })
    const { final } = await run(world, source)
    expect(final.status).toBe('ready')
    expect(final.session).toBe(null)
    expect(world.api.applyMenu).not.toHaveBeenCalled()
    expect(source.markMenuApplied).not.toHaveBeenCalled()
    expect(source.markApplied).not.toHaveBeenCalled()
  })

  it('applies a late menu under the walkthrough lock name', async () => {
    const names = []
    const locks = { request: vi.fn(async (name, options, callback) => { names.push(name); return callback() }) }
    await run(makeWorld({ businesses: [row()] }), makeSource({ session: await late() }), { locks })
    // The Builder link has its own lock name, so it never waits behind the menu.
    expect(names.sort()).toEqual([KEY, `${KEY}:builder-site`])
  })

  it('does not apply anything when the menu is not late, has no import id, or has no data', async () => {
    for (const menu of [{ lateArrival: false }, { importId: null }, { data: null }, { status: 'pending', data: null, lateArrival: false }]) {
      const world = makeWorld({ businesses: [row()] })
      const source = makeSource({ session: await withMenu(menu) })
      const { final } = await run(world, source)
      expect(final.status).toBe('ready')
      expect(final.menuUpdate).toBe(null)
      expect(world.api.applyMenu).not.toHaveBeenCalled()
      expect(source.markMenuApplied).not.toHaveBeenCalled()
    }
  })

  it('does not add a late menu to an arrival applied more than 30 days ago, and does not need a store of its own', async () => {
    const world = makeWorld({ businesses: [row()] })
    const source = makeSource({ session: await late({ appliedAt: Date.now() - 31 * DAY }) })
    expect((await run(world, source)).final.status).toBe('none')
    expect(world.api.applyMenu).not.toHaveBeenCalled()
    expect(source.markMenuApplied).not.toHaveBeenCalled()
  })

  it('marks an empty late menu as applied without calling the store', async () => {
    const world = makeWorld({ businesses: [row()] })
    const source = makeSource({ session: await withMenu({ data: { categories: [], products: [] } }) })
    const { final } = await run(world, source)
    expect(world.api.applyMenu).not.toHaveBeenCalled()
    expect(world.api.foreignMenu).not.toHaveBeenCalled()
    expect(source.markMenuApplied).toHaveBeenCalledOnce()
    expect(final.menuUpdate).toEqual({ status: 'done', importId: 'fixture-import-1', reviewCount: 2 })
  })

  describe('· the owner already has a menu (dedup)', () => {
    // The menu waits for the owner (`pending`); `onMenuRetry` hands over the one function the hook uses for retry, add and dismiss.
    const decide = async (world, source, action) => {
      let act
      const result = await run(world, source, { onMenuRetry: fn => { act = fn } })
      await act(action)
      return { ...result, last: result.patches.at(-1).menuUpdate }
    }

    it('does not add the emailed menu to a store with categories of its own: it waits for the owner, and Convex is not told yet', async () => {
      const world = makeWorld({ businesses: [row()], foreign: true })
      const source = makeSource({ session: await late() })
      const { patches, final } = await run(world, source)
      expect(world.api.foreignMenu).toHaveBeenCalledWith(expect.objectContaining({ businessId: 11 }))
      expect(world.api.foreignMenu.mock.calls[0][0].categories.map(category => category.name)).toEqual(['Starters', 'Noodle soups', 'Drinks'])
      expect(world.api.applyMenu).not.toHaveBeenCalled()
      expect(world.menuCreated).toHaveLength(0)
      expect(source.markMenuApplied).not.toHaveBeenCalled()
      expect(patches.map(patch => patch.menuUpdate).filter(Boolean).at(-1)).toEqual({ status: 'pending', importId: 'fixture-import-1', categories: 3, products: 9, reviewCount: 2 })
      expect(final.session.menu).toMatchObject({ status: 'imported', lateArrival: true })
      expect(localStorage.getItem(`${KEY}:menu-done`)).toBe(null)
    })

    it('keeps the pending menu across a reload, while Convex keeps reporting it as late', async () => {
      const world = makeWorld({ businesses: [row()], foreign: true })
      await run(world, makeSource({ session: await late() }))
      const reload = await run(world, makeSource({ session: await late() }))
      expect(reload.final.menuUpdate).toEqual({ status: 'pending', importId: 'fixture-import-1', categories: 3, products: 9, reviewCount: 2 })
      expect(world.api.applyMenu).not.toHaveBeenCalled()
    })

    it('adds the pending menu on request: it creates every category and product, then tells Convex', async () => {
      const world = makeWorld({ businesses: [row()], foreign: true })
      const source = makeSource({ session: await late() })
      const { last, patches } = await decide(world, source, 'add')
      expect(world.api.applyMenu).toHaveBeenCalledOnce()
      expect(world.menuCreated).toHaveLength(TOTAL)
      expect(world.api.foreignMenu).toHaveBeenCalledOnce()
      expect(source.markMenuApplied).toHaveBeenCalledWith(expect.objectContaining({ sessionId: 'fixture-pending', importId: 'fixture-import-1', businessId: 11 }))
      expect(last).toEqual({ status: 'done', importId: 'fixture-import-1', reviewCount: 2 })
      expect(patches.at(-2).menuUpdate).toMatchObject({ status: 'applying', done: TOTAL, total: TOTAL })
      expect(JSON.parse(localStorage.getItem(`${KEY}:menu-done`))).toEqual({ importId: 'fixture-import-1', reviewCount: 2 })
    })

    it('a failed add keeps the choice: the retry adds without asking again', async () => {
      const world = makeWorld({ businesses: [row()], foreign: true, menuErrors: [new Error('request_failed')] })
      const source = makeSource({ session: await late() })
      let act
      const { patches } = await run(world, source, { onMenuRetry: fn => { act = fn } })
      await act('add')
      expect(patches.at(-1).menuUpdate).toEqual({ status: 'error', importId: 'fixture-import-1' })
      await act()
      expect(world.api.foreignMenu).toHaveBeenCalledOnce()
      expect(world.menuCreated).toHaveLength(TOTAL)
      expect(patches.at(-1).menuUpdate).toMatchObject({ status: 'done' })
    })

    it('add and dismiss do nothing unless the menu is pending, and a retry does nothing unless it failed', async () => {
      const world = makeWorld({ businesses: [row()], foreign: false })
      let act
      await run(world, makeSource({ session: await late() }), { onMenuRetry: fn => { act = fn } })
      const calls = world.api.applyMenu.mock.calls.length
      await act('add'); await act('dismiss'); await act()
      expect(world.api.applyMenu).toHaveBeenCalledTimes(calls)
    })

    it('dismisses the pending menu on request: nothing is added, Convex is told and the notice reads as skipped', async () => {
      const world = makeWorld({ businesses: [row()], foreign: true })
      const source = makeSource({ session: await late() })
      const { last, patches } = await decide(world, source, 'dismiss')
      expect(world.api.applyMenu).not.toHaveBeenCalled()
      expect(world.menuCreated).toHaveLength(0)
      expect(source.markMenuApplied).toHaveBeenCalledWith(expect.objectContaining({ sessionId: 'fixture-pending', importId: 'fixture-import-1', businessId: 11 }))
      expect(last).toEqual({ status: 'skipped', importId: 'fixture-import-1' })
      expect(patches.at(-1).session.menu).toMatchObject({ status: 'imported', lateArrival: false, data: null })
      expect(JSON.parse(localStorage.getItem(`${KEY}:menu-done`))).toEqual({ importId: 'fixture-import-1', reviewCount: 2, skipped: true })
      expect(localStorage.getItem(`${KEY}:menu-journal:fixture-import-1`)).toBe(null)
    })

    it('keeps the skipped notice across a reload, when Convex no longer reports the late menu', async () => {
      const world = makeWorld({ businesses: [row()], foreign: true })
      await decide(world, makeSource({ session: await late() }), 'dismiss')
      const reload = await run(world, makeSource({ session: await withMenu({ lateArrival: false }) }))
      expect(reload.final.menuUpdate).toEqual({ status: 'skipped', importId: 'fixture-import-1' })
      expect(world.api.applyMenu).not.toHaveBeenCalled()
    })

    it('stays skipped when Convex cannot be told, and tells it again on the next load without adding anything', async () => {
      const world = makeWorld({ businesses: [row()], foreign: true })
      const source = makeSource({ session: await late() })
      source.markMenuApplied.mockRejectedValueOnce(new OnboardingSessionError('unavailable', { retryable: true }))
      expect((await decide(world, source, 'dismiss')).last).toEqual({ status: 'skipped', importId: 'fixture-import-1' })
      expect((await run(world, source)).final.menuUpdate.status).toBe('skipped')
      expect(source.markMenuApplied).toHaveBeenCalledTimes(2)
      expect(world.api.applyMenu).not.toHaveBeenCalled()
    })

    it('adds the menu when the store has no categories other than its own (an empty journal after a crash resumes it)', async () => {
      const world = makeWorld({ businesses: [row()], foreign: false })
      const source = makeSource({ session: await late() })
      const { final } = await run(world, source)
      expect(world.api.foreignMenu).toHaveBeenCalledOnce()
      expect(world.api.applyMenu).toHaveBeenCalledOnce()
      expect(world.menuCreated).toHaveLength(TOTAL)
      expect(final.menuUpdate).toEqual({ status: 'done', importId: 'fixture-import-1', reviewCount: 2 })
      expect(JSON.parse(localStorage.getItem(`${KEY}:menu-done`))).toEqual({ importId: 'fixture-import-1', reviewCount: 2 })
    })

    it('does not look at the store when this import already created something: its own categories are never foreign', async () => {
      localStorage.setItem(`${KEY}:menu-journal:fixture-import-1`, JSON.stringify({ categories: { c1: 900 }, products: {} }))
      const world = makeWorld({ businesses: [row()], foreign: true })
      const { final } = await run(world, makeSource({ session: await late() }))
      expect(world.api.foreignMenu).not.toHaveBeenCalled()
      expect(world.api.applyMenu).toHaveBeenCalledOnce()
      expect(final.menuUpdate.status).toBe('done')
    })

    it('shows an error and applies nothing when the category lookup fails, and a retry looks again before adding', async () => {
      const world = makeWorld({ businesses: [row()], lookupErrors: [new Error('request_failed')] })
      const source = makeSource({ session: await late() })
      let retry
      const { patches, final } = await run(world, source, { onMenuRetry: fn => { retry = fn } })
      expect(final.menuUpdate).toEqual({ status: 'error', importId: 'fixture-import-1' })
      expect(world.api.applyMenu).not.toHaveBeenCalled()
      expect(source.markMenuApplied).not.toHaveBeenCalled()
      expect(localStorage.getItem(`${KEY}:menu-done`)).toBe(null)
      await retry()
      expect(world.api.foreignMenu).toHaveBeenCalledTimes(2)
      expect(world.api.applyMenu).toHaveBeenCalledOnce()
      expect(patches.at(-1).menuUpdate).toMatchObject({ status: 'done' })
    })

    it('a retry after a failed lookup that now finds a menu of the owner waits for the owner instead of adding', async () => {
      const world = makeWorld({ businesses: [row()], lookupErrors: [new Error('request_failed')] })
      const source = makeSource({ session: await late() })
      let retry
      const { patches } = await run(world, source, { onMenuRetry: fn => { retry = fn } })
      world.foreign = true
      await retry()
      expect(world.api.applyMenu).not.toHaveBeenCalled()
      expect(source.markMenuApplied).not.toHaveBeenCalled()
      expect(patches.at(-1).menuUpdate).toEqual({ status: 'pending', importId: 'fixture-import-1', categories: 3, products: 9, reviewCount: 2 })
    })

    it('a skipped import that Convex still reports (it could not be told) is never applied: the next load skips it again without a lookup, even if the owner emptied the store', async () => {
      const world = makeWorld({ businesses: [row()], foreign: true })
      const source = makeSource({ session: await late() })
      source.markMenuApplied.mockRejectedValueOnce(new OnboardingSessionError('unavailable', { retryable: true }))
      await decide(world, source, 'dismiss')
      world.foreign = false
      world.api.foreignMenu.mockClear()
      const again = await run(world, source)
      expect(again.final.menuUpdate).toEqual({ status: 'skipped', importId: 'fixture-import-1' })
      expect(world.api.foreignMenu).not.toHaveBeenCalled()
      expect(world.api.applyMenu).not.toHaveBeenCalled()
      expect(source.markMenuApplied).toHaveBeenCalledTimes(2)
      expect(localStorage.getItem(`${KEY}:menu-journal:fixture-import-1`)).toBe(null)
    })

    it('a dismissed arrival IS reopened the first time a late menu is pending: the owner must decide', async () => {
      localStorage.setItem(`${KEY}:arrival-dismissed`, '1')
      const world = makeWorld({ businesses: [row()], foreign: true })
      const source = makeSource({ session: await late() })
      const { patches, final } = await run(world, source)
      expect(localStorage.getItem(`${KEY}:arrival-dismissed`)).toBe(null)
      expect(patches[0].status).toBe('ready')
      expect(final).toMatchObject({ status: 'ready', menuUpdate: { status: 'pending', importId: 'fixture-import-1', categories: 3, products: 9, reviewCount: 2 } })
      expect(world.api.applyMenu).not.toHaveBeenCalled()
      expect(source.markMenuApplied).not.toHaveBeenCalled()
    })

    it('a dismissed arrival does not come back for a skipped import Convex still reports: no apply, no notice, Convex is told again', async () => {
      const world = makeWorld({ businesses: [row()], foreign: true })
      const source = makeSource({ session: await late() })
      source.markMenuApplied.mockRejectedValueOnce(new OnboardingSessionError('unavailable', { retryable: true }))
      await decide(world, source, 'dismiss')
      localStorage.setItem(`${KEY}:arrival-dismissed`, '1')
      const { final } = await run(world, source)
      expect(final.status).toBe('none')
      expect(localStorage.getItem(`${KEY}:arrival-dismissed`)).toBe('1')
      expect(world.api.applyMenu).not.toHaveBeenCalled()
      expect(world.api.foreignMenu).toHaveBeenCalledOnce()
      expect(source.markMenuApplied).toHaveBeenCalledTimes(2)
      expect(source.markMenuApplied).toHaveBeenLastCalledWith(expect.objectContaining({ importId: 'fixture-import-1', businessId: 11 }))
    })

    it('after a skip a later load where Convex no longer reports the late menu restores the skipped notice and applies nothing', async () => {
      const world = makeWorld({ businesses: [row()], foreign: true })
      await decide(world, makeSource({ session: await late() }), 'dismiss')
      const { final } = await run(world, makeSource({ session: await withMenu({ lateArrival: false }) }))
      expect(final.menuUpdate).toEqual({ status: 'skipped', importId: 'fixture-import-1' })
      localStorage.setItem(`${KEY}:arrival-dismissed`, '1')
      expect((await run(world, makeSource({ session: await withMenu({ lateArrival: false }) }))).final.status).toBe('none')
      expect(world.api.applyMenu).not.toHaveBeenCalled()
    })

    it('a skipped record needs no review count, but a done record still does', async () => {
      const world = makeWorld({ businesses: [row()] })
      localStorage.setItem(`${KEY}:menu-done`, JSON.stringify({ importId: 'fixture-import-1', skipped: true }))
      expect((await run(world, makeSource({ session: await withMenu({ lateArrival: false }) }))).final.menuUpdate).toEqual({ status: 'skipped', importId: 'fixture-import-1' })
      localStorage.setItem(`${KEY}:menu-done`, JSON.stringify({ importId: 'fixture-import-1' }))
      expect((await run(world, makeSource({ session: await withMenu({ lateArrival: false }) }))).final.menuUpdate).toBe(null)
    })

    it('reads the skipped record as skipped, and a skipped flag that is not true as done', async () => {
      const world = makeWorld({ businesses: [row()] })
      localStorage.setItem(`${KEY}:menu-done`, JSON.stringify({ importId: 'fixture-import-1', reviewCount: 2, skipped: 'yes' }))
      expect((await run(world, makeSource({ session: await withMenu({ lateArrival: false }) }))).final.menuUpdate).toEqual({ status: 'done', importId: 'fixture-import-1', reviewCount: 2 })
    })
  })

  it('keeps the store, the menu and the notice when Convex cannot be told, and the next load creates nothing and tells it again', async () => {
    const world = makeWorld({ businesses: [row()] })
    const source = makeSource({ session: await late() })
    source.markMenuApplied.mockRejectedValueOnce(new OnboardingSessionError('unavailable', { retryable: true }))
    const first = await run(world, source)
    expect(first.final).toMatchObject({ status: 'ready', menuUpdate: { status: 'done' } })
    expect(world.menuCreated).toHaveLength(TOTAL)
    const journal = JSON.parse(localStorage.getItem(`${KEY}:menu-journal:fixture-import-1`))
    expect(Object.keys(journal.categories)).toHaveLength(3)
    expect(Object.keys(journal.products)).toHaveLength(9)
    // next load: the session is still late; the journal is complete, so the fake creates nothing
    const second = await run(world, source)
    expect(second.final.menuUpdate.status).toBe('done')
    expect(world.menuCalls[1].journal.products).toEqual(journal.products)
    expect(world.menuCreated).toHaveLength(TOTAL)
    expect(source.markMenuApplied).toHaveBeenCalledTimes(2)
    expect(localStorage.getItem(`${KEY}:menu-journal:fixture-import-1`)).toBe(null)
  })

  it('shows an error when the store refuses the menu, does not tell Convex, and a retry finishes it without duplicates', async () => {
    const world = makeWorld({ businesses: [row()], menuErrors: [new Error('request_failed')] })
    const source = makeSource({ session: await late() })
    let retry
    const { patches, final } = await run(world, source, { onMenuRetry: fn => { retry = fn } })
    expect(final).toMatchObject({ status: 'ready', menuUpdate: { status: 'error', importId: 'fixture-import-1' } })
    expect(source.markMenuApplied).not.toHaveBeenCalled()
    expect(localStorage.getItem(`${KEY}:menu-done`)).toBe(null)
    expect(patches.some(patch => patch.menuUpdate?.status === 'done')).toBe(false)
    await retry()
    expect(source.markMenuApplied).toHaveBeenCalledOnce()
    expect(world.menuCreated).toHaveLength(TOTAL)
    expect(new Set(world.menuCreated).size).toBe(TOTAL)
    expect(patches.at(-1).menuUpdate).toMatchObject({ status: 'done', reviewCount: 2 })
  })

  it('resumes a crashed apply from its journal and creates nothing twice', async () => {
    const world = makeWorld({ businesses: [row()] })
    const source = makeSource({ session: await late() })
    world.api.applyMenu.mockImplementationOnce(async ({ journal, checkpoint }) => {
      for (const [index, category] of (await lateMenuCategories()).entries()) {
        journal.categories[category.key] = 900 + index
        world.menuCreated.push(category.key)
        checkpoint(journal)
      }
      throw new Error('tab closed')
    })
    const lateMenuCategories = async () => (await import('../../../../utils/onboardingSessionDraft')).menuFromData((await late()).menu.data, { includeDisabled: true })
    const first = await run(world, source)
    expect(first.final.menuUpdate.status).toBe('error')
    const stored = JSON.parse(localStorage.getItem(`${KEY}:menu-journal:fixture-import-1`))
    expect(Object.keys(stored.categories)).toHaveLength(3)
    const second = await run(world, source)
    // the second run read the journal the first one stored, and the progress started from it
    expect(world.menuCalls.at(-1).journal.categories).toEqual(stored.categories)
    expect(second.patches.find(patch => patch.menuUpdate?.status === 'applying' && patch.menuUpdate.done > 0).menuUpdate.done).toBe(3)
    expect(second.final.menuUpdate.status).toBe('done')
    expect(new Set(world.menuCreated).size).toBe(world.menuCreated.length)
    expect(world.menuCreated).toHaveLength(TOTAL)
  })

  it('ignores a corrupt journal and a corrupt or foreign done record', async () => {
    localStorage.setItem(`${KEY}:menu-journal:fixture-import-1`, '{"categories":{"x":"nope","y":-1,"z":4},"products":[1]}')
    localStorage.setItem(`${KEY}:menu-done`, '{"importId":"bad id","reviewCount":"x"}')
    const world = makeWorld({ businesses: [row()] })
    const { final } = await run(world, makeSource({ session: await withMenu({ lateArrival: false }) }))
    expect(final.menuUpdate).toBe(null)
    const again = await run(world, makeSource({ session: await late() }))
    expect(again.final.menuUpdate.status).toBe('done')
    expect(world.menuCalls[0].journal).toEqual({ categories: { z: 4 }, products: {} })
  })

  it('remembers a done notice across loads until the owner closes it (the UI keeps the close per import)', async () => {
    localStorage.setItem(`${KEY}:menu-done`, JSON.stringify({ importId: 'fixture-import-1', reviewCount: 2 }))
    const world = makeWorld({ businesses: [row()] })
    const { final } = await run(world, makeSource({ session: await withMenu({ lateArrival: false }) }))
    expect(final.menuUpdate).toEqual({ status: 'done', importId: 'fixture-import-1', reviewCount: 2 })
    expect(world.api.applyMenu).not.toHaveBeenCalled()
  })

  it('does not hold the store link back while a long menu is added', async () => {
    const world = makeWorld({ businesses: [row()] })
    let release
    world.api.applyMenu.mockImplementationOnce(() => new Promise(resolve => { release = resolve }))
    const patches = []
    const finished = run(world, makeSource({ session: await late() }), { emit: patch => patches.push(patch) })
    await vi.waitFor(() => expect(patches.some(patch => patch.siteUrl)).toBe(true))
    expect(patches.some(patch => patch.menuUpdate?.status === 'done')).toBe(false)
    release()
    await finished
  })

  describe('while the arrival is dismissed', () => {
    const dismiss = () => localStorage.setItem(`${KEY}:arrival-dismissed`, '1')

    it('reads the session once per load, adds the late menu, and brings the arrival back', async () => {
      dismiss()
      const world = makeWorld({ businesses: [row()] })
      const source = makeSource({ session: await late() })
      const { patches, final } = await run(world, source)
      expect(source.get).toHaveBeenCalledOnce()
      expect(localStorage.getItem(`${KEY}:arrival-dismissed`)).toBe(null)
      expect(final).toMatchObject({ status: 'ready', business: { id: 11 }, menuUpdate: { status: 'done', reviewCount: 2 } })
      expect(patches[0].status).toBe('ready')
      expect(world.menuCreated).toHaveLength(TOTAL)
      expect(source.markMenuApplied).toHaveBeenCalledOnce()
    })

    it('stays dismissed when there is no late menu', async () => {
      dismiss()
      for (const session of [await withMenu({ lateArrival: false }), await fixture('imported'), null]) {
        const world = makeWorld({ businesses: [row()] })
        const source = makeSource({ session })
        const { final, patches } = await run(world, source)
        expect(final.status).toBe('none')
        expect(source.get).toHaveBeenCalledOnce()
        expect(patches.some(patch => patch.status === 'ready' || patch.status === 'loading')).toBe(false)
        expect(world.api.applyMenu).not.toHaveBeenCalled()
      }
      expect(localStorage.getItem(`${KEY}:arrival-dismissed`)).toBe('1')
    })

    it('stays dismissed when Convex fails, when the late arrival is more than 30 days old, or when the store is not live', async () => {
      dismiss()
      const old = await late({ appliedAt: Date.now() - 31 * DAY })
      for (const [source, rows] of [[makeSource({ error: new OnboardingSessionError('unavailable') }), [row()]], [makeSource({ session: old }), [row()]], [makeSource({ session: await late() }), [row({ enabled: false })]]]) {
        const world = makeWorld({ businesses: rows })
        const { final } = await run(world, source)
        expect(final.status).toBe('none')
        expect(world.api.applyMenu).not.toHaveBeenCalled()
        expect(source.markMenuApplied).not.toHaveBeenCalled()
      }
      expect(localStorage.getItem(`${KEY}:arrival-dismissed`)).toBe('1')
    })

    it('makes no Convex call once the apply recorded with the dismissal is more than 30 days old, and keeps asking within 30 days', async () => {
      dismiss()
      localStorage.setItem(`${KEY}:arrival-applied-at`, String(Date.now() - 31 * DAY))
      const old = makeSource({ session: await late() })
      expect((await run(makeWorld({ businesses: [row()] }), old)).final.status).toBe('none')
      expect(old.get).not.toHaveBeenCalled()
      localStorage.setItem(`${KEY}:arrival-applied-at`, String(Date.now() - 29 * DAY))
      const recent = makeSource({ session: await late() })
      expect((await run(makeWorld({ businesses: [row()] }), recent)).final.status).toBe('ready')
      expect(recent.get).toHaveBeenCalledOnce()
    })
  })

  describe('through the hook', () => {
    const owner = { ...user, level: 0 }
    beforeEach(() => {
      state.session = { auth: true, token: 'secret-token', user: owner, loading: false }
      state.project = { loading: false, websiteProduct: 'web_marketplace_26' }
    })

    it('goes ready while it adds the menu, ends with done, and a reload with the same session adds nothing', async () => {
      const world = makeWorld({ businesses: [row()] })
      state.api = vi.fn(() => world.api)
      state.source = makeSource({ session: await late() })
      const { result } = renderHook(() => useOnboardingArrival())
      await waitFor(() => expect(result.current.status).toBe('ready'))
      await waitFor(() => expect(result.current.menuUpdate?.status).toBe('done'))
      expect(result.current.session.menu).toMatchObject({ status: 'imported', lateArrival: false })
      expect(result.current.menuUpdate).toEqual({ status: 'done', importId: 'fixture-import-1', reviewCount: 2 })
      expect(world.menuCreated).toHaveLength(TOTAL)
      // Convex acknowledged it: a new load reads a session that is no longer late
      state.source.get.mockResolvedValue(await withMenu({ lateArrival: false }))
      resetOnboardingArrivalCache()
      const reloaded = renderHook(() => useOnboardingArrival())
      await waitFor(() => expect(reloaded.result.current.status).toBe('ready'))
      expect(reloaded.result.current.menuUpdate).toMatchObject({ status: 'done', reviewCount: 2 })
      expect(world.menuCreated).toHaveLength(TOTAL)
      expect(world.api.applyMenu).toHaveBeenCalledOnce()
    })

    it('retryMenu() repeats a failed menu without leaving the screen, and is a no-op while nothing failed', async () => {
      const world = makeWorld({ businesses: [row()], menuErrors: [new Error('request_failed')] })
      state.api = vi.fn(() => world.api)
      state.source = makeSource({ session: await late() })
      const { result } = renderHook(() => useOnboardingArrival())
      await waitFor(() => expect(result.current.menuUpdate?.status).toBe('error'))
      const statuses = []
      const watcher = renderHook(() => { const value = useOnboardingArrival(); statuses.push(value.status); return value })
      act(() => result.current.retryMenu())
      await waitFor(() => expect(result.current.menuUpdate?.status).toBe('done'))
      expect(new Set(statuses)).toEqual(new Set(['ready']))
      expect(world.menuCreated).toHaveLength(TOTAL)
      expect(state.source.markMenuApplied).toHaveBeenCalledOnce()
      watcher.unmount()
      act(() => result.current.retryMenu())
      await new Promise(resolve => setTimeout(resolve, 20))
      expect(world.api.applyMenu).toHaveBeenCalledTimes(2)
    })

    it('addMenu() and dismissMenu() answer a pending menu through the hook', async () => {
      for (const [action, status] of [['addMenu', 'done'], ['dismissMenu', 'skipped']]) {
        localStorage.clear()
        resetOnboardingArrivalCache()
        const world = makeWorld({ businesses: [row()], foreign: true })
        state.api = vi.fn(() => world.api)
        state.source = makeSource({ session: await late() })
        const { result, unmount } = renderHook(() => useOnboardingArrival())
        await waitFor(() => expect(result.current.menuUpdate?.status).toBe('pending'))
        expect(result.current.menuUpdate).toEqual({ status: 'pending', importId: 'fixture-import-1', categories: 3, products: 9, reviewCount: 2 })
        act(() => result.current[action]())
        await waitFor(() => expect(result.current.menuUpdate?.status).toBe(status))
        expect(world.menuCreated).toHaveLength(status === 'done' ? TOTAL : 0)
        expect(state.source.markMenuApplied).toHaveBeenCalledOnce()
        unmount()
      }
    })

    it('shows the latest count of a quick burst of checkpoints even when the next request is slow', async () => {
      const world = makeWorld({ businesses: [row()] })
      world.api.applyMenu.mockImplementationOnce(({ journal, checkpoint }) => {
        for (let index = 0; index < 4; index++) { journal.categories[`c${index}`] = index + 1; checkpoint(journal) }
        return new Promise(() => {})
      })
      state.api = vi.fn(() => world.api)
      state.source = makeSource({ session: await late() })
      const { result } = renderHook(() => useOnboardingArrival())
      await waitFor(() => expect(result.current.menuUpdate).toMatchObject({ status: 'applying', done: 4, total: TOTAL }))
    })

    it('un-dismisses on a late menu: the dismissed arrival comes back with its notice', async () => {
      localStorage.setItem(`${KEY}:arrival-dismissed`, '1')
      const world = makeWorld({ businesses: [row()] })
      state.api = vi.fn(() => world.api)
      state.source = makeSource({ session: await late() })
      const { result } = renderHook(() => useOnboardingArrival())
      await waitFor(() => expect(result.current.status).toBe('ready'))
      await waitFor(() => expect(result.current.menuUpdate?.status).toBe('done'))
      expect(localStorage.getItem(`${KEY}:arrival-dismissed`)).toBe(null)
    })

    it('dismissing while the menu is added stops the apply, and the next load resumes it from the journal', async () => {
      const world = makeWorld({ businesses: [row()] })
      let release
      world.api.applyMenu.mockImplementationOnce(({ journal, checkpoint }) => new Promise((resolve, reject) => {
        journal.categories.cat = 1
        checkpoint(journal)
        release = () => reject(new Error('cancelled'))
      }))
      state.api = vi.fn(() => world.api)
      state.source = makeSource({ session: await late() })
      const { result } = renderHook(() => useOnboardingArrival())
      await waitFor(() => expect(result.current.menuUpdate?.status).toBe('applying'))
      act(() => result.current.dismiss())
      act(() => release())
      expect(result.current.status).toBe('none')
      expect(localStorage.getItem(`${KEY}:arrival-dismissed`)).toBe('1')
      expect(state.source.markMenuApplied).not.toHaveBeenCalled()
      resetOnboardingArrivalCache()
      const reloaded = renderHook(() => useOnboardingArrival())
      await waitFor(() => expect(reloaded.result.current.menuUpdate?.status).toBe('done'))
      expect(world.menuCalls.at(-1).journal.categories).toEqual({ cat: 1 })
    })
  })
})

describe('concurrency', () => {
  it('publishes under the walkthrough lock name', async () => {
    const names = []
    const locks = { request: vi.fn(async (name, options, callback) => { names.push(name); return callback() }) }
    await run(makeWorld(), makeSource({ session: await fixture('imported') }), { locks })
    expect(names).toEqual([KEY, `${KEY}:builder-site`])
  })

  it('does not create a second store when another tab finished while this one waited for the lock', async () => {
    const world = makeWorld()
    const locks = { request: vi.fn(async (name, options, callback) => { world.businesses = [{ id: 11, name: 'x', slug: 's', enabled: true, external_id: 'onboarding-a:fixture-session' }]; return callback() }) }
    const source = makeSource({ session: await fixture('imported') })
    const { final } = await run(world, source, { locks })
    expect(world.api.publish).not.toHaveBeenCalled()
    expect(final).toMatchObject({ status: 'ready', business: { id: 11 } })
  })

  it('gives up cleanly when another store appears that is not from the onboarding', async () => {
    const world = makeWorld()
    const locks = { request: vi.fn(async (name, options, callback) => { world.businesses = [{ id: 5, enabled: true, external_id: null }]; return callback() }) }
    const { final } = await run(world, makeSource({ session: await fixture('imported') }), { locks })
    expect(world.api.publish).not.toHaveBeenCalled()
    expect(final.status).toBe('none')
  })
})

describe('progressOf', () => {
  it('counts one unit per resource and never exceeds the total', () => {
    const draft = createDraft('a@example.invalid')
    draft.form.orderTypes = [2]
    draft.form.categories = [{ key: 'a', name: 'A', products: [{ key: 'p', name: 'P', price: '1' }, { key: 'q', name: 'Q', price: '1' }] }]
    expect(progressOf(draft)).toEqual({ stage: 'store', done: 0, total: 2 + 0 + 1 + 1 + 2 })
    Object.assign(draft.journal, { businessId: 3, payments: { 1: 9 }, categories: { a: 4 } })
    expect(progressOf(draft)).toMatchObject({ stage: 'menu', done: 3 })
    Object.assign(draft.journal, { products: { p: 1, q: 2 }, published: true })
    expect(progressOf(draft)).toEqual({ stage: 'finishing', done: 6, total: 6 })
    draft.journal.zoneId = 5
    expect(progressOf(draft).done).toBe(6)
  })
})

describe('useOnboardingArrival', () => {
  const owner = { ...user, level: 0 }
  const session = { auth: true, token: 'secret-token', user: owner, loading: false }
  const createApi = world => vi.fn(() => world.api)
  beforeEach(() => {
    state.session = { ...session }
    state.project = { loading: false, websiteProduct: 'web_marketplace_26' }
    state.refreshConfigs.mockReset()
  })

  it('is none and does nothing when the feature is off, for a non-admin, before login and without a user id', async () => {
    const world = makeWorld(); state.api = createApi(world)
    state.source = null
    expect(renderHook(() => useOnboardingArrival()).result.current).toMatchObject({ status: 'none', session: null, business: null, progress: null, websiteUrl: null, error: null })
    state.source = makeSource({ session: await fixture('imported') })
    for (const change of [{ user: { ...owner, level: 2 } }, { auth: false }, { loading: true }, { user: { level: 0 } }]) {
      state.session = { ...session, ...change }
      expect(renderHook(() => useOnboardingArrival()).result.current.status).toBe('none')
    }
    expect(world.api.list).not.toHaveBeenCalled()
    expect(state.source.get).not.toHaveBeenCalled()
  })

  it('shows loading from the first render and shares one run between every caller', async () => {
    const world = makeWorld({ websiteSites: [{ type: 'web_marketplace_26', temporal_domain: 'demo.example.invalid' }] })
    state.api = createApi(world)
    state.session = { ...session }
    state.source = makeSource({ session: await fixture('imported') })
    const gate = renderHook(() => useOnboardingArrival())
    expect(gate.result.current.status).toBe('checking')
    const home = renderHook(() => useOnboardingArrival())
    expect(home.result.current.status).toBe('checking')
    await waitFor(() => expect(gate.result.current.status).toBe('ready'))
    await waitFor(() => expect(home.result.current.status).toBe('ready'))
    expect(home.result.current.business).toMatchObject({ id: 11, enabled: true })
    expect(world.publishCalls).toHaveLength(1)
    expect(state.source.get).toHaveBeenCalledOnce()
    expect(state.source.markApplied).toHaveBeenCalledOnce()
    // A later mount reads the cache: no new request.
    const calls = world.listCalls
    const later = renderHook(() => useOnboardingArrival())
    expect(later.result.current.status).toBe('ready')
    expect(world.listCalls).toBe(calls)
    expect(state.refreshConfigs).toHaveBeenCalledOnce()
  })

  it('exposes progress with a translated label while applying', async () => {
    const world = makeWorld()
    let release
    world.api.publish.mockImplementationOnce(async (draft, ownerId, save) => {
      draft.journal.started = true; await save(draft)
      await new Promise(resolve => { release = resolve })
      draft.journal.businessId = 11
      return { id: 11 }
    })
    state.api = createApi(world)
    state.session = { ...session }
    state.source = makeSource({ session: await fixture('pending') })
    const { result } = renderHook(() => useOnboardingArrival())
    await waitFor(() => expect(result.current.status).toBe('applying'))
    expect(result.current.progress).toMatchObject({ label: 'Creating your store…', stage: 'store' })
    world.businesses = [{ id: 11, name: 'x', slug: 's', enabled: true, external_id: 'onboarding-a:fixture-pending' }]
    await act(async () => { release() })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.progress).toBe(null)
  })

  it('reports needs-review and then ready after retry once the walkthrough created the store', async () => {
    const world = makeWorld()
    state.api = createApi(world)
    state.session = { ...session }
    state.source = makeSource({ session: await fixture('invalid') })
    const { result } = renderHook(() => useOnboardingArrival())
    await waitFor(() => expect(result.current.status).toBe('needs-review'))
    expect(result.current.session.id).toBe('fixture-invalid')
    world.businesses = [{ id: 21, name: 'Sample Kitchen Example', slug: 's', enabled: true, external_id: 'onboarding-a:fixture-invalid' }]
    localStorage.clear()
    act(() => result.current.retry())
    expect(result.current.status).toBe('checking')
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(state.source.markApplied).toHaveBeenCalledWith(expect.objectContaining({ businessId: 21, sessionId: 'fixture-invalid' }))
  })

  it('shows a Convex error and recovers on retry', async () => {
    const world = makeWorld()
    state.api = createApi(world)
    state.session = { ...session }
    await seedOwnDraft()
    state.source = makeSource({ error: new OnboardingSessionError('unavailable', { retryable: true }) })
    const { result } = renderHook(() => useOnboardingArrival())
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('unavailable')
    state.source.get.mockResolvedValue(null)
    act(() => result.current.retry())
    await waitFor(() => expect(result.current.status).toBe('none'))
    expect(result.current.error).toBe(null)
  })

  describe('the private preview', () => {
    const arrive = async preview => {
      const world = makeWorld({ businesses: [{ id: 11, name: 'Sample Kitchen Example', slug: 's', enabled: true, external_id: 'onboarding-a:fixture-session' }], storePreview: preview })
      state.api = createApi(world)
      state.session = { ...session }
      state.source = makeSource({ session: await fixture('imported') })
      const hook = renderHook(() => useOnboardingArrival())
      await waitFor(() => expect(hook.result.current.status).toBe('ready'))
      await waitFor(() => expect(hook.result.current.websiteUrl).toBeTruthy())
      return { world, hook }
    }

    it('says nothing about the privacy until the GET answers, and publishes it before the website link is ready', async () => {
      let release
      let releaseSite
      const world = makeWorld({ businesses: [{ id: 11, name: 'Sample Kitchen Example', slug: 's', enabled: true, external_id: 'onboarding-a:fixture-session' }], storePreview: { private: true, token: 'tok-1', has_password: false }, previewGate: new Promise(resolve => { release = resolve }), builderGate: new Promise(resolve => { releaseSite = resolve }) })
      state.api = createApi(world)
      state.session = { ...session }
      state.source = makeSource({ session: await fixture('imported') })
      const hook = renderHook(() => useOnboardingArrival())
      await waitFor(() => expect(hook.result.current.status).toBe('ready'))
      await waitFor(() => expect(world.previewCalls).toHaveLength(1))
      expect(hook.result.current).toMatchObject({ privacy: null, websiteUrl: null })
      await act(async () => { release() })
      await waitFor(() => expect(hook.result.current.privacy).toMatchObject({ private: true, token: 'tok-1' }))
      expect(hook.result.current.websiteUrl, 'the site is still being made').toBeNull()
      await act(async () => { releaseSite() })
      await waitFor(() => expect(hook.result.current.websiteUrl).toBe(`${BUILDER_URL}/?preview=tok-1`))
    })

    it('makes the store public: PUT private:false, and every caller gets the plain url and the new privacy', async () => {
      const { world, hook } = await arrive({ private: true, token: 'tok-1', has_password: false })
      const other = renderHook(() => useOnboardingArrival())
      expect(hook.result.current.websiteUrl).toBe(`${BUILDER_URL}/?preview=tok-1`)
      await act(() => hook.result.current.updatePreview({ private: false }))
      expect(world.previewCalls.at(-1)).toEqual({ route: 'PUT /store_preview', body: { private: false } })
      expect(hook.result.current.privacy).toEqual({ private: false, token: 'tok-1', hasPassword: false })
      expect(hook.result.current.websiteUrl).toBe(BUILDER_URL)
      expect(other.result.current.websiteUrl).toBe(BUILDER_URL)
    })

    it('revoking the link replaces the token in the website url', async () => {
      const { world, hook } = await arrive({ private: true, token: 'tok-1', has_password: false })
      await act(() => hook.result.current.revokePreview())
      expect(world.previewCalls.at(-1).route).toBe('POST /store_preview/revoke')
      expect(hook.result.current.privacy).toMatchObject({ private: true, token: 'tok-1-new' })
      expect(hook.result.current.websiteUrl).toBe(`${BUILDER_URL}/?preview=tok-1-new`)
    })

    it('sets and removes the password: the body is the password or null, and hasPassword follows', async () => {
      const { world, hook } = await arrive({ private: true, token: 'tok-1', has_password: false })
      await act(() => hook.result.current.updatePreview({ password: 'correct horse' }))
      expect(world.previewCalls.at(-1)).toEqual({ route: 'PUT /store_preview', body: { password: 'correct horse' } })
      expect(hook.result.current.privacy.hasPassword).toBe(true)
      await act(() => hook.result.current.updatePreview({ password: null }))
      expect(world.previewCalls.at(-1).body).toEqual({ password: null })
      expect(hook.result.current.privacy.hasPassword).toBe(false)
      expect(hook.result.current.websiteUrl).toBe(`${BUILDER_URL}/?preview=tok-1`)
    })

    it('a Revoke or a Make public that happens while the site is still being found is not undone by the first reading', async () => {
      for (const [change, expected] of [
        [hook => hook.result.current.revokePreview(), `${BUILDER_URL}/?preview=tok-1-new`],
        [hook => hook.result.current.updatePreview({ private: false }), BUILDER_URL]
      ]) {
        localStorage.clear(); resetOnboardingArrivalCache()
        let releaseSite
        const world = makeWorld({ businesses: [{ id: 11, name: 'Sample Kitchen Example', slug: 's', enabled: true, external_id: 'onboarding-a:fixture-session' }], storePreview: { private: true, token: 'tok-1', has_password: false }, builderGate: new Promise(resolve => { releaseSite = resolve }) })
        state.api = createApi(world)
        state.session = { ...session }
        state.source = makeSource({ session: await fixture('imported') })
        const hook = renderHook(() => useOnboardingArrival())
        await waitFor(() => expect(hook.result.current.privacy).toMatchObject({ private: true, token: 'tok-1' }))
        expect(hook.result.current.websiteUrl).toBeNull()
        await act(() => change(hook))
        expect(hook.result.current.websiteUrl, 'no link until the site is found').toBeNull()
        await act(async () => { releaseSite() })
        await waitFor(() => expect(hook.result.current.websiteUrl).toBe(expected))
        hook.unmount()
      }
    })

    it('a change made in Settings reaches the arrival that is mounted, and the next mount reads the privacy again', async () => {
      const { hook } = await arrive({ private: true, token: 'tok-1', has_password: false })
      const settings = renderHook(() => useStorePreview())
      await waitFor(() => expect(settings.result.current.status).toBe('private'))
      await act(() => settings.result.current.update({ private: false }))
      // mounted: the bus
      expect(hook.result.current).toMatchObject({ privacy: { private: false }, websiteUrl: BUILDER_URL })
      // not mounted: Settings revokes and makes it private again while Home is away; coming back reads it
      hook.unmount()
      await act(() => settings.result.current.update({ private: true }))
      await act(() => settings.result.current.revoke())
      const back = renderHook(() => useOnboardingArrival())
      expect(back.result.current.status).toBe('ready')
      await waitFor(() => expect(back.result.current.websiteUrl).toBe(`${BUILDER_URL}/?preview=tok-1-new`))
      expect(back.result.current.privacy).toMatchObject({ private: true, token: 'tok-1-new' })
    })

    it('a read that fails when Home is mounted again keeps the privacy it knew', async () => {
      const { world, hook } = await arrive({ private: true, token: 'tok-1', has_password: false })
      hook.unmount()
      world.previewError = Object.assign(new Error('request_failed'), { status: 500 })
      const back = renderHook(() => useOnboardingArrival())
      await waitFor(() => expect(world.previewCalls.filter(call => call.route === 'GET /store_preview').length).toBeGreaterThanOrEqual(3), { timeout: 3000 })
      await new Promise(resolve => setTimeout(resolve, 100))
      expect(back.result.current.privacy).toMatchObject({ private: true, token: 'tok-1' })
      expect(back.result.current.websiteUrl).toBe(`${BUILDER_URL}/?preview=tok-1`)
    })

    it('a refused change rejects and leaves the privacy and the url as they were', async () => {
      const { world, hook } = await arrive({ private: true, token: 'tok-1', has_password: false })
      world.previewError = Object.assign(new Error('request_failed'), { status: 400, codes: ['STORE_PREVIEW_X'] })
      await act(async () => { await expect(hook.result.current.updatePreview({ private: false })).rejects.toThrow() })
      expect(hook.result.current.privacy).toMatchObject({ private: true, token: 'tok-1' })
      expect(hook.result.current.websiteUrl).toBe(`${BUILDER_URL}/?preview=tok-1`)
    })

    it('a store whose store_preview answers 404 stays public, with no privacy to show', async () => {
      const { hook } = await arrive(null)
      expect(hook.result.current).toMatchObject({ status: 'ready', privacy: { private: false }, websiteUrl: BUILDER_URL })
    })
  })

  it('dismiss() switches every caller to the normal Home at once, remembers it per project and user, and survives a reload', async () => {
    const world = makeWorld({ businesses: [{ id: 11, name: 'Sample Kitchen Example', slug: 's', enabled: true, external_id: 'onboarding-a:fixture-session' }] })
    state.api = createApi(world)
    state.session = { ...session }
    state.source = makeSource({ session: await fixture('imported') })
    const first = renderHook(() => useOnboardingArrival())
    const second = renderHook(() => useOnboardingArrival())
    await waitFor(() => expect(first.result.current.status).toBe('ready'))
    act(() => first.result.current.dismiss())
    expect(first.result.current.status).toBe('none')
    expect(second.result.current.status).toBe('none')
    expect(localStorage.getItem(`${KEY}:arrival-dismissed`)).toBe('1')
    expect(localStorage.getItem(`${draftKey(ROOT, 2)}:arrival-dismissed`)).toBe(null)
    // The dismissal also keeps when the demo was applied, so its 30 days can be counted without asking Convex.
    expect(Number(localStorage.getItem(`${KEY}:arrival-applied-at`))).toBeGreaterThan(Date.now() - 60000)
    // A new page load (empty cache): the flag keeps Home normal, without a skeleton; Convex is asked once, only for a late menu.
    resetOnboardingArrivalCache()
    state.source.get.mockClear()
    const reloaded = renderHook(() => useOnboardingArrival())
    await waitFor(() => expect(reloaded.result.current.status).toBe('none'))
    expect(state.source.get).toHaveBeenCalledOnce()
    expect(reloaded.result.current.status).toBe('none')
  })

  it('keeps separate state per project and user', async () => {
    const world = makeWorld({ businesses: [{ id: 1, external_id: null }] })
    state.api = createApi(world)
    state.session = { ...session }
    state.source = makeSource({ session: await fixture('imported') })
    const first = renderHook(() => useOnboardingArrival())
    await waitFor(() => expect(first.result.current.status).toBe('none'))
    state.session = { ...session, user: { ...owner, id: 2 } }
    const second = renderHook(() => useOnboardingArrival())
    expect(second.result.current.status).toBe('checking')
    await waitFor(() => expect(second.result.current.status).toBe('none'))
    expect(world.listCalls).toBe(2)
    expect(state.source.get).not.toHaveBeenCalled()
  })

  it('waits for the project status before it needs the website', async () => {
    const world = makeWorld()
    state.api = createApi(world)
    state.session = { ...session }
    state.project = { loading: true, websiteProduct: null }
    state.source = makeSource({ session: await fixture('imported') })
    const { rerender, result } = renderHook(() => useOnboardingArrival())
    await waitFor(() => expect(state.source.get).toHaveBeenCalled())
    await new Promise(resolve => setTimeout(resolve, 250))
    expect(world.api.publish).not.toHaveBeenCalled()
    state.project = { loading: false, websiteProduct: 'web_marketplace_26' }
    rerender()
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(world.publishCalls[0].draft.form.websiteColor).toBe('#C2410C')
  })
})

describe('runOnboardingArrival checking phase', () => {
  it('stays out of loading for a project with other stores, and never asks Convex', async () => {
    const emitted = []
    const source = { get: vi.fn(), markApplied: vi.fn() }
    await runOnboardingArrival({
      api: () => ({ list: async () => [{ id: 1, name: 'A', slug: 'a', enabled: true, external_id: null }] }),
      emit: patch => emitted.push(patch),
      source
    })
    expect(emitted.some(p => p.status === 'loading')).toBe(false)
    expect(emitted.at(-1).status).toBe('none')
    expect(source.get).not.toHaveBeenCalled()
  })
})
