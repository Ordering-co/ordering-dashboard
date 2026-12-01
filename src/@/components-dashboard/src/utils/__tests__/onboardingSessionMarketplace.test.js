import { describe, expect, it, vi } from 'vitest'
import { createOnboardingSessionSource, sanitizeOnboardingSession } from '../onboardingSession'
import { createFixtureOnboardingSessionSource } from '../onboardingSessionFixtures'

// F2: contract v1.3, the marketplace part of the session and of `session/applied`.
const TOKEN = 'secret-owner-token'
const business = (name, extra = {}) => ({ name, phone: '+1 512 555 0100', email: '', address: '1 Main St', addressNotes: '', location: { lat: 30.27, lng: -97.74 }, timezone: 'America/Chicago', schedule: null, logoUrl: null, coverUrl: null, placeId: 'ChIJ', ...extra })
const menu = { categories: [{ external_id: 'c1', name: 'Soups' }], products: [{ external_id: 'p1', category_external_id: 'c1', name: 'Pho', price: 12 }] }
const store = (key, name, extra = {}) => ({ key, business: business(name), menu: { status: 'imported', provider: 'ubereats', sourceUrl: 'https://menu.example.test/store/sample', data: menu }, ...extra })
const raw = (patch = {}) => ({ id: 'mk_1', projectCode: 'sampletenant', vertical: 'marketplace', business: { name: 'City Eats' }, menu: { status: 'pending' }, marketplace: { done: true, stores: [store('0', 'Sample Kitchen'), store('3', 'Taco')] }, businessIds: null, ...patch })
const response = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body })

describe('sanitizeOnboardingSession: marketplace (contract v1.3)', () => {
  it('keeps done and the stores with their own business and menu', () => {
    const { marketplace, businessIds, vertical, business: parent } = sanitizeOnboardingSession(raw())
    expect(vertical).toBe('marketplace')
    expect(parent.name).toBe('City Eats')
    expect(businessIds).toBe(null)
    expect(marketplace.done).toBe(true)
    expect(marketplace.stores.map(item => [item.key, item.business.name, item.menu.status])).toEqual([['0', 'Sample Kitchen', 'imported'], ['3', 'Taco', 'imported']])
    expect(marketplace.stores[0].business).toMatchObject({ phone: '+1 512 555 0100', email: null, location: { lat: 30.27, lng: -97.74 }, timezone: 'America/Chicago' })
    expect(marketplace.stores[0].menu.data.products).toHaveLength(1)
  })

  it('cleans each store like the session business: bad values out, no store without a name', () => {
    const stores = [
      store('0', 'Ok', { business: business('Ok', { phone: 'call me', logoUrl: 'http://insecure.example', location: { lat: 99, lng: 0 }, email: 'not-an-email' }) }),
      store('1', ''),
      store('2', 'Pending', { menu: { status: 'pending', provider: 'x', sourceUrl: 'https://a.example', data: menu } }),
      { key: '3', business: null, menu: {} }
    ]
    const { marketplace } = sanitizeOnboardingSession(raw({ marketplace: { done: true, stores } }))
    expect(marketplace.stores.map(item => item.key)).toEqual(['0', '2'])
    expect(marketplace.stores[0].business).toMatchObject({ phone: null, logoUrl: null, location: null, email: null })
    // a pending menu never carries data
    expect(marketplace.stores[1].menu).toEqual({ status: 'pending', provider: 'x', sourceUrl: 'https://a.example/', data: null })
  })

  it('takes at most three stores, with unique digit keys', () => {
    const four = ['0', '1', '2', '3'].map(key => store(key, `S${key}`))
    expect(sanitizeOnboardingSession(raw({ marketplace: { done: true, stores: four } })).marketplace.stores.map(item => item.key)).toEqual(['0', '1', '2'])
    // the cap applies to the raw list, before the bad ones are dropped
    for (const [keys, expected] of [[['0', '0', 'a'], ['0']], [['1234', 5, '4'], ['4']]]) {
      expect(sanitizeOnboardingSession(raw({ marketplace: { done: true, stores: keys.map(key => store(key, `S${key}`)) } })).marketplace.stores.map(item => item.key)).toEqual(expected)
    }
  })

  it('reads done strictly and a missing or bad marketplace as null (Convex before v1.3)', () => {
    expect(sanitizeOnboardingSession(raw({ marketplace: { done: 'yes', stores: [] } })).marketplace).toEqual({ done: false, stores: [] })
    for (const marketplace of [undefined, null, 'x', []]) expect(sanitizeOnboardingSession(raw({ marketplace })).marketplace).toBe(null)
  })

  it('keeps the ids the dashboard sent as strings, drops anything else', () => {
    expect(sanitizeOnboardingSession(raw({ businessIds: ['11', 12, '0', 'x', '-3'] })).businessIds).toEqual(['11', '12'])
    expect(sanitizeOnboardingSession(raw({ businessIds: 'nope' })).businessIds).toBe(null)
  })

  it('leaves restaurant and franchise sessions exactly as they were', () => {
    for (const vertical of ['restaurant', 'franchise']) {
      const session = sanitizeOnboardingSession(raw({ vertical }))
      expect(Object.hasOwn(session, 'marketplace')).toBe(false)
      expect(Object.hasOwn(session, 'businessIds')).toBe(false)
    }
  })
})

describe('markApplied with businessIds (contract v1.3)', () => {
  const send = async args => {
    const fetcher = vi.fn(async () => response(200, { ok: true }))
    const result = await createOnboardingSessionSource({ siteUrl: 'https://onboarding-service.example.test', fetcher }).markApplied({ project: 'sampletenant', token: TOKEN, sessionId: 'mk_1', ...args }).catch(error => error)
    return { result, body: fetcher.mock.calls[0] && JSON.parse(fetcher.mock.calls[0][1].body) }
  }

  it('sends the ids as numbers and no businessId', async () => {
    const { result, body } = await send({ businessIds: ['11', 12, 13] })
    expect(result).toEqual({ ok: true })
    expect(body).toEqual({ project: 'sampletenant', sessionId: 'mk_1', businessIds: [11, 12, 13] })
  })

  it('refuses an empty, repeated, oversized or malformed list before any request', async () => {
    for (const businessIds of [[], [1, 1], [1, 2, 3, 4], ['x'], [0], 'nope', null]) {
      const { result, body } = await send({ businessIds })
      expect(result.code).toBe('bad_response')
      expect(body).toBeUndefined()
    }
  })

  it('still sends the single businessId for a restaurant', async () => {
    expect((await send({ businessId: 7 })).body).toEqual({ project: 'sampletenant', sessionId: 'mk_1', businessId: 7 })
  })
})

describe('the marketplace fixture', () => {
  it('has three stores, one without a menu, and is purged once applied', async () => {
    const source = createFixtureOnboardingSessionSource('marketplace')
    const session = await source.get({})
    expect(session.marketplace.done).toBe(true)
    expect(session.marketplace.stores.map(item => item.menu.status)).toEqual(['imported', 'imported', 'pending'])
    await source.markApplied({ sessionId: session.id, businessIds: [21, 22, 23] })
    const after = await source.get({})
    expect(after).toMatchObject({ businessId: 21, businessIds: ['21', '22', '23'], marketplace: { done: true, stores: [] } })
    expect(after.appliedAt).toEqual(expect.any(Number))
  })
})
