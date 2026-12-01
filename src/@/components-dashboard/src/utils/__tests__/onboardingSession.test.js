import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  MAX_ONBOARDING_CATEGORIES,
  MAX_ONBOARDING_PRODUCTS,
  ONBOARDING_FIXTURE_STORAGE_KEY,
  OnboardingSessionError,
  createOnboardingSessionSource,
  resolveOnboardingSessionSource,
  sanitizeOnboardingSession,
  validOnboardingImportId
} from '../onboardingSession'
import { createFixtureOnboardingSessionSource, onboardingSessionFixtures } from '../onboardingSessionFixtures'

const TOKEN = 'secret-owner-token'
const raw = (patch = {}) => ({
  id: 'abc123',
  projectCode: 'sampletenant',
  vertical: 'restaurant',
  business: { name: 'Sample Kitchen', phone: '+1 512 555 0100', email: 'owner@example.invalid', address: '123 Example Street', addressNotes: '', location: { lat: 30.27, lng: -97.74 }, timezone: 'America/Chicago', schedule: null, logoUrl: null, placeId: 'ChIJ' },
  branding: { color: '#C2410C' },
  answers: { fulfill: ['delivery', 'pickup'], drivers: ['own_drivers'], volume: '50_200', pos: 'square' },
  menu: { status: 'imported', provider: 'ubereats', sourceUrl: 'https://menu.example.test/store/sample', data: { categories: [], products: [] } },
  appliedAt: null,
  businessId: null,
  ...patch
})
const openDay = { enabled: true, lapses: [{ open: { hour: 9, minute: 0 }, close: { hour: 17, minute: 30 } }] }
const response = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => { if (body === undefined) throw new Error('no body'); return body } })

describe('sanitizeOnboardingSession', () => {
  it('keeps a good payload as the contract types', () => {
    const schedule = [openDay, openDay, openDay, openDay, openDay, openDay, { enabled: false, lapses: [] }]
    const session = sanitizeOnboardingSession(raw({ business: { ...raw().business, schedule, logoUrl: 'https://img.cdn4dd.com/logo.png', logoSource: 'doordash', coverUrl: 'https://tb-static.uber.com/cover.jpg', coverSource: 'ubereats' } }))
    expect(session).toMatchObject({
      id: 'abc123',
      projectCode: 'sampletenant',
      business: { name: 'Sample Kitchen', phone: '+1 512 555 0100', email: 'owner@example.invalid', location: { lat: 30.27, lng: -97.74 }, timezone: 'America/Chicago', logoUrl: 'https://img.cdn4dd.com/logo.png', logoSource: 'doordash', coverUrl: 'https://tb-static.uber.com/cover.jpg', coverSource: 'ubereats' },
      branding: { color: '#C2410C' },
      answers: { fulfill: ['delivery', 'pickup'], drivers: ['own_drivers'], volume: '50_200', pos: 'square' },
      menu: { status: 'imported', provider: 'ubereats', data: { categories: [], products: [] } },
      appliedAt: null,
      businessId: null
    })
    expect(session.business.schedule).toHaveLength(7)
    expect(session.business.addressNotes).toBe(null)
  })

  it('turns every invalid optional field into null instead of passing it on', () => {
    const session = sanitizeOnboardingSession(raw({
      projectCode: 'Bad Code!',
      business: { name: 'Sample Kitchen', phone: 'call me', email: 'not-an-email', address: 42, location: { lat: 200, lng: 0 }, timezone: 'Mars/Olympus', schedule: [openDay], logoUrl: 'http://insecure.example.invalid/x.png', coverUrl: 'http://insecure.example.invalid/c.png' },
      branding: { color: 'red' },
      answers: { fulfill: ['delivery', 'teleport', 'delivery'], drivers: 'robots', volume: 7, pos: 'abacus' }
    }))
    expect(session.projectCode).toBe(null)
    expect(session.business).toEqual({ name: 'Sample Kitchen', phone: null, email: null, address: null, addressNotes: null, location: null, timezone: null, schedule: null, logoUrl: null, coverUrl: null, placeId: null })
    expect(session.branding.color).toBe(null)
    expect(session.answers).toEqual({ fulfill: ['delivery'], drivers: [], volume: null, pos: null })
  })

  it('keeps drivers as a filtered unique list, accepting a legacy string and defaulting to []', () => {
    const drivers = answers => sanitizeOnboardingSession(raw({ answers })).answers.drivers
    expect(drivers({ drivers: ['own_drivers', 'robots', 'own_drivers'] })).toEqual(['own_drivers'])
    expect(drivers({ drivers: 'own_drivers' })).toEqual(['own_drivers'])
    expect(drivers({ drivers: 'robots' })).toEqual([])
    expect(drivers({})).toEqual([])
  })

  it('rejects unsafe URLs and locations outside the ranges', () => {
    for (const logoUrl of ['javascript:alert(1)', 'data:image/png;base64,AAAA', 'http://x.example.invalid/a.png', 'https://user:pass@x.example.invalid/a.png', '//x.example.invalid/a.png', 'https://' + 'a'.repeat(3000), 'https://exa\nmple.invalid/x.png']) {
      expect(sanitizeOnboardingSession(raw({ business: { ...raw().business, logoUrl } })).business.logoUrl).toBe(null)
      expect(sanitizeOnboardingSession(raw({ business: { ...raw().business, coverUrl: logoUrl } })).business.coverUrl).toBe(null)
    }
    for (const location of [{ lat: 91, lng: 0 }, { lat: 0, lng: -181 }, { lat: NaN, lng: 0 }, { lat: '1', lng: 2 }, [1, 2], 'x']) {
      expect(sanitizeOnboardingSession(raw({ business: { ...raw().business, location } })).business.location).toBe(null)
    }
    expect(sanitizeOnboardingSession(raw({ menu: { status: 'imported', sourceUrl: 'ftp://x', data: null } })).menu.sourceUrl).toBe(null)
  })

  it('trims, caps and strips control characters from strings', () => {
    const session = sanitizeOnboardingSession(raw({ business: { ...raw().business, name: `  ${'N'.repeat(500)}  `, address: 'Line\u0000 one\nline two', addressNotes: 'Gate\ncode\u0007 1234' } }))
    expect(session.business.name).toHaveLength(120)
    expect(session.business.address).toBe('Line  one line two')
    expect(session.business.addressNotes).toBe('Gate\ncode  1234')
  })

  it('treats an unusable payload as none', () => {
    for (const bad of [null, undefined, 'x', 7, [], {}, raw({ id: '' }), raw({ id: 'has space' }), raw({ id: 'x'.repeat(65) }), raw({ business: { name: '   ' } }), raw({ business: null }), raw({ business: { name: 5 } })]) {
      expect(sanitizeOnboardingSession(bad)).toBe(null)
    }
  })

  it('does not trust the shape of nested values', () => {
    const session = sanitizeOnboardingSession(raw({ answers: 'all', menu: 'none', branding: [], appliedAt: { $set: 1 }, businessId: '12', business: { ...raw().business, schedule: 'always' } }))
    expect(session.answers).toEqual({ fulfill: [], drivers: [], volume: null, pos: null })
    expect(session.menu).toMatchObject({ status: 'pending', data: null })
    expect(session.branding.color).toBe(null)
    expect(session.appliedAt).toBe(null)
    expect(session.businessId).toBe(null)
  })

  it('drops pending data and keeps only categories and products of an imported menu', () => {
    const pending = sanitizeOnboardingSession(raw({ menu: { status: 'pending', data: { categories: [{ external_id: 'c', name: 'C' }] } } }))
    expect(pending.menu.data).toBe(null)
    const data = {
      categories: [{ external_id: 'c1', name: 'Mains', image: 'https://img.example.invalid/c.png', rank: 2, enabled: true }, { external_id: '', name: 'No id' }, { external_id: 'c3', name: '' }, 'junk'],
      products: [
        { external_id: 'p1', category_external_id: 'c1', name: 'Soup', price: 9.5, rank: 1, enabled: true, description: 'Hot', image: 'javascript:alert(1)' },
        { external_id: 'p2', category_external_id: 'c1', name: 'Free?', price: -1 },
        { external_id: 'p3', category_external_id: 'c1', name: 'Nan', price: NaN },
        { external_id: 'p4', category_external_id: 'c1', name: 'String price', price: '9' },
        { external_id: 'p5', category_external_id: 'c1', name: 'Huge', price: 1e12 },
        { external_id: 'p6', name: 'No category', price: 1 }
      ],
      extras: [{ external_id: 'x' }],
      options: [],
      metafields: [{ key: 'k' }]
    }
    const { menu } = sanitizeOnboardingSession(raw({ menu: { status: 'imported', data } }))
    expect(Object.keys(menu.data)).toEqual(['categories', 'products'])
    expect(menu.data.categories).toEqual([{ external_id: 'c1', name: 'Mains', description: null, image: 'https://img.example.invalid/c.png', rank: 2, enabled: true }])
    expect(menu.data.products).toEqual([{ external_id: 'p1', category_external_id: 'c1', name: 'Soup', description: 'Hot', image: null, price: 9.5, rank: 1, enabled: true, is_hidden: false }])
  })

  it('caps the menu arrays before walking them', () => {
    const categories = Array.from({ length: 5000 }, (_, i) => ({ external_id: `c${i}`, name: `C${i}` }))
    const products = Array.from({ length: 50000 }, (_, i) => ({ external_id: `p${i}`, category_external_id: 'c0', name: `P${i}`, price: 1 }))
    const { menu } = sanitizeOnboardingSession(raw({ menu: { status: 'imported', data: { categories, products } } }))
    expect(menu.data.categories).toHaveLength(MAX_ONBOARDING_CATEGORIES)
    expect(menu.data.products).toHaveLength(MAX_ONBOARDING_PRODUCTS)
  })

  describe('contract v1.1 late menu', () => {
    const late = (menu = {}) => sanitizeOnboardingSession(raw({ appliedAt: 1700000000000, businessId: 4, menu: { status: 'imported', data: { categories: [], products: [] }, lateArrival: true, reviewCount: 2, importId: 'imp_1-A', ...menu } })).menu

    it('keeps lateArrival, reviewCount and importId, and still reads the menu data of an applied session', () => {
      expect(late()).toMatchObject({ status: 'imported', lateArrival: true, reviewCount: 2, importId: 'imp_1-A', data: { categories: [], products: [] } })
    })

    it('defaults to a menu that is not late, with no flagged products and no import id', () => {
      expect(sanitizeOnboardingSession(raw()).menu).toMatchObject({ lateArrival: false, reviewCount: 0, importId: null })
      expect(sanitizeOnboardingSession(raw({ menu: { status: 'pending' } })).menu).toMatchObject({ lateArrival: false, reviewCount: 0, importId: null, data: null })
    })

    it('reads menu.emailRequested only when it is true (absent or anything else is false)', () => {
      const flag = value => sanitizeOnboardingSession(raw({ menu: { status: 'pending', emailRequested: value } })).menu.emailRequested
      expect(flag(true)).toBe(true)
      expect([flag(false), flag(undefined), flag('true'), flag(1), flag(null)]).toEqual([false, false, false, false, false])
    })

    it.each([['yes'], [1], ['true'], [null], [undefined]])('treats lateArrival %j as not late', value => {
      expect(late({ lateArrival: value }).lateArrival).toBe(false)
    })

    it.each([[undefined], [''], [42], ['has space'], ['semi;colon'], ['a'.repeat(129)], ['../x'], ['id\n']])('treats an import id %j as invalid, and then the menu is not late', importId => {
      expect(late({ importId })).toMatchObject({ lateArrival: false, importId: null })
    })

    it('accepts an import id of up to 128 characters', () => {
      expect(late({ importId: 'a'.repeat(128) })).toMatchObject({ lateArrival: true, importId: 'a'.repeat(128) })
      expect(validOnboardingImportId('a'.repeat(129))).toBe(false)
    })

    it.each([[0, 0], [100000, 100000], [100001, 0], [-1, 0], [1.5, 0], ['3', 0], [null, 0], [Infinity, 0]])('reads reviewCount %j as %j', (reviewCount, expected) => {
      expect(late({ reviewCount }).reviewCount).toBe(expected)
    })

    it('is never late for a pending menu, even if the payload says so', () => {
      expect(sanitizeOnboardingSession(raw({ menu: { status: 'pending', lateArrival: true, importId: 'imp1', data: { categories: [], products: [] } } })).menu).toMatchObject({ lateArrival: false, data: null })
    })
  })

  describe('contract v1.4 current import', () => {
    const current = (menu = {}) => sanitizeOnboardingSession(raw({ menu: { status: 'imported', data: { categories: [], products: [] }, ...menu } })).menu.currentImportId

    it('keeps the id of the current imported menu, for a late menu or not', () => {
      expect(current({ currentImportId: 'imp_2-B' })).toBe('imp_2-B')
      expect(current({ currentImportId: 'imp_2-B', importId: 'imp_1', lateArrival: true })).toBe('imp_2-B')
      expect(current({ currentImportId: 'a'.repeat(128) })).toBe('a'.repeat(128))
    })

    it('is null when absent (older Convex), invalid or the menu is not imported', () => {
      expect(current()).toBe(null)
      for (const currentImportId of ['', 42, null, 'has space', 'semi;colon', 'a'.repeat(129), 'id\n']) expect(current({ currentImportId })).toBe(null)
      expect(sanitizeOnboardingSession(raw({ menu: { status: 'pending', currentImportId: 'imp1' } })).menu.currentImportId).toBe(null)
    })
  })

  it('does not let a hostile object pollute prototypes or leak extra keys', () => {
    const hostile = JSON.parse('{"id":"abc123","__proto__":{"polluted":true},"business":{"name":"X","__proto__":{"polluted":true},"extra":"secret"},"constructor":{"prototype":{"polluted":true}}}')
    const session = sanitizeOnboardingSession(hostile)
    expect({}.polluted).toBeUndefined()
    expect(session.business).not.toHaveProperty('extra')
    expect(session).not.toHaveProperty('constructor.prototype.polluted')
  })
})

describe('HTTP onboarding session source', () => {
  const source = fetcher => createOnboardingSessionSource({ siteUrl: 'https://onboarding-service.example.test/', fetcher })

  it('reads the session with the bearer token and nothing else', async () => {
    const fetcher = vi.fn(async () => response(200, { version: 1, session: raw() }))
    const session = await source(fetcher).get({ project: 'sampletenant', token: TOKEN })
    expect(session.id).toBe('abc123')
    const [url, options] = fetcher.mock.calls[0]
    expect(url).toBe('https://onboarding-service.example.test/dashboard/onboarding/session?project=sampletenant')
    expect(options.method).toBe('GET')
    expect(options.credentials).toBe('omit')
    expect(options.headers).toEqual({ Authorization: `Bearer ${TOKEN}` })
  })

  it('answers null for a project that does not come from the onboarding', async () => {
    expect(await source(async () => response(404, { error: 'not_found' })).get({ project: 'sampletenant', token: TOKEN })).toBe(null)
  })

  it.each([[401, 'unauthorized', false], [403, 'forbidden', false], [503, 'unavailable', true], [429, 'unavailable', true], [500, 'unavailable', true], [400, 'bad_response', false]])('maps HTTP %i to %s', async (status, code, retryable) => {
    const error = await source(async () => response(status, { error: 'x' })).get({ project: 'sampletenant', token: TOKEN }).catch(e => e)
    expect(error).toBeInstanceOf(OnboardingSessionError)
    expect(error.code).toBe(code)
    expect(error.retryable).toBe(retryable)
  })

  it('maps a network failure to unavailable and keeps the token out of every error', async () => {
    const failures = [
      source(async () => { throw new Error(`connect ECONNRESET with ${TOKEN}`) }).get({ project: 'sampletenant', token: TOKEN }).catch(e => e),
      source(async () => response(401, { error: 'unauthorized', echo: TOKEN })).get({ project: 'sampletenant', token: TOKEN }).catch(e => e),
      source(async () => response(200, { version: 1, session: raw({ id: '' }) })).get({ project: 'sampletenant', token: TOKEN }).catch(e => e),
      source(async () => response(200, { version: 1, session: raw() })).markApplied({ project: 'sampletenant', token: TOKEN, sessionId: 'bad id', businessId: 1 }).catch(e => e)
    ]
    const errors = await Promise.all(failures)
    expect(errors[0]).toMatchObject({ code: 'unavailable', retryable: true })
    for (const error of errors) {
      expect(error).toBeInstanceOf(OnboardingSessionError)
      expect(JSON.stringify({ message: error.message, stack: error.stack?.split('\n')[0], code: error.code })).not.toContain(TOKEN)
    }
  })

  it('reports an unusable session, a wrong version and a session of another project', async () => {
    const run = body => source(async () => response(200, body)).get({ project: 'sampletenant', token: TOKEN }).catch(e => e.code)
    expect(await run({ version: 1, session: raw({ business: { name: '' } }) })).toBe('invalid_session')
    expect(await run({ version: 1, session: raw({ projectCode: 'other' }) })).toBe('invalid_session')
    expect(await run({ version: 2, session: raw() })).toBe('bad_response')
    expect(await run('not an object')).toBe('bad_response')
  })

  it('does not call out without a token or when cancelled', async () => {
    const fetcher = vi.fn()
    expect(await source(fetcher).get({ project: 'sampletenant', token: '' }).catch(e => e.code)).toBe('unauthorized')
    const abort = new AbortController(); abort.abort()
    expect(await source(fetcher).get({ project: 'sampletenant', token: TOKEN, signal: abort.signal }).catch(e => e.code)).toBe('cancelled')
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('marks the session applied with the exact body, and surfaces 409', async () => {
    const fetcher = vi.fn(async () => response(200, { ok: true }))
    await expect(source(fetcher).markApplied({ project: 'sampletenant', token: TOKEN, sessionId: 'abc123', businessId: 7 })).resolves.toEqual({ ok: true })
    const [url, options] = fetcher.mock.calls[0]
    expect(url).toBe('https://onboarding-service.example.test/dashboard/onboarding/session/applied')
    expect(options.method).toBe('POST')
    expect(options.headers).toEqual({ Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' })
    expect(JSON.parse(options.body)).toEqual({ project: 'sampletenant', sessionId: 'abc123', businessId: 7 })
    // v1.4: the import of the store's menu rides along when it is valid
    await source(fetcher).markApplied({ project: 'sampletenant', token: TOKEN, sessionId: 'abc123', businessId: 7, importId: 'imp_1' })
    expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({ project: 'sampletenant', sessionId: 'abc123', businessId: 7, importId: 'imp_1' })
    for (const importId of [null, undefined, '', 'bad id']) await source(fetcher).markApplied({ project: 'sampletenant', token: TOKEN, sessionId: 'abc123', businessId: 7, importId })
    for (const call of fetcher.mock.calls.slice(2)) expect(JSON.parse(call[1].body)).toEqual({ project: 'sampletenant', sessionId: 'abc123', businessId: 7 })
    expect(await source(async () => response(409, { error: 'conflict' })).markApplied({ project: 'sampletenant', token: TOKEN, sessionId: 'abc123', businessId: 8 }).catch(e => e.code)).toBe('conflict')
  })

  describe('markMenuApplied (contract v1.1)', () => {
    const args = { project: 'sampletenant', token: TOKEN, sessionId: 'abc123', importId: 'imp_1', businessId: 7 }
    const applied = response(200, { applied: { importId: 'imp_1', menuAppliedAt: 1700000000000 } })

    it('posts the exact body with the bearer token and nothing else', async () => {
      const fetcher = vi.fn(async () => applied)
      await expect(source(fetcher).markMenuApplied(args)).resolves.toEqual({ ok: true })
      expect(fetcher).toHaveBeenCalledOnce()
      const [url, options] = fetcher.mock.calls[0]
      expect(url).toBe('https://onboarding-service.example.test/dashboard/onboarding/menu/applied')
      expect(options.method).toBe('POST')
      expect(options.credentials).toBe('omit')
      expect(options.headers).toEqual({ Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' })
      expect(JSON.parse(options.body)).toEqual({ project: 'sampletenant', sessionId: 'abc123', importId: 'imp_1' })
    })

    it('rejects a bad session or import id before any request', async () => {
      const fetcher = vi.fn(async () => applied)
      for (const patch of [{ sessionId: 'bad id' }, { importId: 'bad id' }, { importId: undefined }, { importId: '' }]) {
        expect(await source(fetcher).markMenuApplied({ ...args, ...patch }).catch(e => e.code)).toBe('bad_response')
      }
      expect(fetcher).not.toHaveBeenCalled()
    })

    it('treats 409 not_late (not a late import, or already applied) as done', async () => {
      const fetcher = vi.fn(async () => response(409, { error: 'not_late' }))
      await expect(source(fetcher).markMenuApplied(args)).resolves.toEqual({ ok: true, alreadyApplied: true })
      expect(fetcher).toHaveBeenCalledOnce()
    })

    it('on 409 session_not_applied, sends session/applied with the business id and retries menu/applied once', async () => {
      const fetcher = vi.fn()
        .mockResolvedValueOnce(response(409, { error: 'session_not_applied' }))
        .mockResolvedValueOnce(response(200, { ok: true }))
        .mockResolvedValueOnce(applied)
      await expect(source(fetcher).markMenuApplied(args)).resolves.toEqual({ ok: true })
      expect(fetcher.mock.calls.map(([url]) => new URL(url).pathname)).toEqual(['/dashboard/onboarding/menu/applied', '/dashboard/onboarding/session/applied', '/dashboard/onboarding/menu/applied'])
      expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({ project: 'sampletenant', sessionId: 'abc123', businessId: 7 })
      expect(JSON.parse(fetcher.mock.calls[2][1].body)).toEqual({ project: 'sampletenant', sessionId: 'abc123', importId: 'imp_1' })
    })

    it('retries only once: a second session_not_applied is a conflict, and a failing session/applied stops there', async () => {
      const again = vi.fn(async url => new URL(url).pathname.endsWith('/session/applied') ? response(200, { ok: true }) : response(409, { error: 'session_not_applied' }))
      expect(await source(again).markMenuApplied(args).catch(e => e.code)).toBe('conflict')
      expect(again).toHaveBeenCalledTimes(3)
      const stopped = vi.fn(async url => new URL(url).pathname.endsWith('/session/applied') ? response(503, { error: 'unavailable' }) : response(409, { error: 'session_not_applied' }))
      const error = await source(stopped).markMenuApplied(args).catch(e => e)
      expect(error).toMatchObject({ code: 'unavailable', retryable: true })
      expect(stopped).toHaveBeenCalledTimes(2)
    })

    it('does not send session/applied without a business id', async () => {
      const fetcher = vi.fn(async () => response(409, { error: 'session_not_applied' }))
      expect(await source(fetcher).markMenuApplied({ ...args, businessId: undefined }).catch(e => e.code)).toBe('conflict')
      expect(fetcher).toHaveBeenCalledOnce()
    })

    it('does not mistake another 409 for success', async () => {
      for (const body of [{ error: 'something_else' }, { error: 'conflict' }, undefined, 'not_late']) {
        expect(await source(async () => response(409, body)).markMenuApplied(args).catch(e => e.code)).toBe('conflict')
      }
    })

    it.each([[400, 'bad_response', false], [404, 'bad_response', false], [401, 'unauthorized', false], [403, 'forbidden', false], [503, 'unavailable', true], [429, 'unavailable', true]])('maps HTTP %i to %s', async (status, code, retryable) => {
      const error = await source(async () => response(status, { error: 'x' })).markMenuApplied(args).catch(e => e)
      expect(error).toBeInstanceOf(OnboardingSessionError)
      expect(error).toMatchObject({ code, retryable })
    })

    it('never puts the token in an error', async () => {
      const error = await source(async () => { throw new Error(`reset ${TOKEN}`) }).markMenuApplied(args).catch(e => e)
      expect(error).toMatchObject({ code: 'unavailable', retryable: true })
      expect(JSON.stringify({ message: error.message, code: error.code })).not.toContain(TOKEN)
    })
  })
})

describe('resolveOnboardingSessionSource', () => {
  afterEach(() => sessionStorage.clear())
  const config = { onboarding: { convex_site_url: 'https://onboarding-service.example.test' } }

  it('is off without a Convex site, and rejects insecure or malformed URLs', () => {
    expect(resolveOnboardingSessionSource({ config: {}, development: false })).toBe(null)
    expect(resolveOnboardingSessionSource({ config: { onboarding: { convex_site_url: '' } }, development: false })).toBe(null)
    expect(resolveOnboardingSessionSource({ config: { onboarding: { convex_site_url: 'http://onboarding-service.example.test' } }, development: false })).toBe(null)
    expect(resolveOnboardingSessionSource({ config: { onboarding: { convex_site_url: 'not a url' } }, development: false })).toBe(null)
    expect(resolveOnboardingSessionSource({ config: { onboarding: { convex_site_url: 'https://user:pw@onboarding-service.example.test' } }, development: false })).toBe(null)
  })

  it('uses the HTTP source for a configured Convex site and allows http only on localhost in development', () => {
    expect(resolveOnboardingSessionSource({ config, development: false })).toEqual({ get: expect.any(Function), markApplied: expect.any(Function), markMenuApplied: expect.any(Function) })
    expect(resolveOnboardingSessionSource({ config: { onboarding: { convex_site_url: 'http://localhost:3211' } }, development: true })).not.toBe(null)
    expect(resolveOnboardingSessionSource({ config: { onboarding: { convex_site_url: 'http://localhost:3211' } }, development: false })).toBe(null)
  })

  it('ignores the fixture parameter outside development', () => {
    expect(resolveOnboardingSessionSource({ config: {}, development: false, search: '?onboarding_fixture=imported' })).toBe(null)
    expect(sessionStorage.getItem(ONBOARDING_FIXTURE_STORAGE_KEY)).toBe(null)
  })

  it('selects a fixture in development and remembers it for the tab', async () => {
    const source = resolveOnboardingSessionSource({ config: {}, development: true, search: '?onboarding_fixture=pending' })
    expect((await source.get({})).menu.status).toBe('pending')
    expect(sessionStorage.getItem(ONBOARDING_FIXTURE_STORAGE_KEY)).toBe('pending')
    const remembered = resolveOnboardingSessionSource({ config: {}, development: true, search: '' })
    expect((await remembered.get({})).id).toBe('fixture-pending')
  })

  it('refuses a malformed fixture name and falls back to the configured source', () => {
    const source = resolveOnboardingSessionSource({ config, development: true, search: '?onboarding_fixture=../../x' })
    expect(source.get).toBeInstanceOf(Function)
    expect(sessionStorage.getItem(ONBOARDING_FIXTURE_STORAGE_KEY)).toBe(null)
  })
})

describe('onboarding session fixtures', () => {
  it('pass through the real sanitizer', async () => {
    const source = createFixtureOnboardingSessionSource('imported')
    const session = await source.get({})
    expect(session.menu.data.categories).toHaveLength(3)
    expect(session.menu.data.products).toHaveLength(9)
    expect(session.branding.color).toBe('#C2410C')
    expect(session.answers).toMatchObject({ fulfill: ['delivery', 'pickup'], pos: 'square' })
    expect(session.business.email).toMatch(/\.invalid$/)
    expect(Object.keys(onboardingSessionFixtures)).toEqual(['imported', 'pending', 'late', 'marketplace', 'invalid'])
  })

  it('remembers markApplied and rejects an unknown fixture', async () => {
    const source = createFixtureOnboardingSessionSource('pending')
    expect((await source.get({})).appliedAt).toBe(null)
    await source.markApplied({ sessionId: 'fixture-pending', businessId: 9 })
    expect(await source.get({})).toMatchObject({ businessId: 9, appliedAt: expect.any(Number) })
    await expect(createFixtureOnboardingSessionSource('nope').get({})).rejects.toMatchObject({ code: 'invalid_session' })
  })

  describe('late', () => {
    afterEach(() => sessionStorage.clear())

    it('is a menu that arrived after the store was applied, with two disabled products', async () => {
      const session = await createFixtureOnboardingSessionSource('late').get({})
      expect(session).toMatchObject({ businessId: 5, appliedAt: expect.any(Number), menu: { status: 'imported', lateArrival: true, reviewCount: 2, importId: 'fixture-import-1' } })
      expect(session.menu.data.products.filter(product => !product.enabled).map(product => product.external_id).sort()).toEqual(['prod-bun-bo', 'prod-retired'])
    })

    it('stops being late after markMenuApplied, also for a new source of the same tab (a reload), and only for that import', async () => {
      const source = createFixtureOnboardingSessionSource('late')
      await expect(source.markMenuApplied({ importId: 'fixture-import-1' })).resolves.toEqual({ ok: true })
      for (const next of [source, createFixtureOnboardingSessionSource('late')]) {
        expect((await next.get({})).menu).toMatchObject({ lateArrival: false, data: null, status: 'imported' })
      }
      expect((await createFixtureOnboardingSessionSource('imported').get({})).menu.data).not.toBe(null)
    })
  })
})
