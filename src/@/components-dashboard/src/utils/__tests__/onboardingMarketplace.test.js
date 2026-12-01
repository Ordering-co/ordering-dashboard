import { describe, expect, it } from 'vitest'
import { marketplaceSessionOf, marketplaceStoreDraft, parseMarketplaceExternalId } from '../onboardingMarketplace'
import { sanitizeOnboardingSession } from '../onboardingSession'
import { businessPayload } from '../storeOnboarding'

// F2: the pure half of the marketplace arrival.
const session = sanitizeOnboardingSession({ id: 'Mk_1-x', vertical: 'marketplace', business: { name: 'City Eats' }, branding: { color: '#C2410C' }, answers: { fulfill: ['delivery', 'pickup'] }, menu: { status: 'pending' }, marketplace: { done: true, stores: [] } })
const business = { name: 'Sample Kitchen', phone: '+1 512 555 0100', email: 'real@place.example', address: '1 Main St', addressNotes: null, location: { lat: 30.27, lng: -97.74 }, timezone: 'America/Chicago', schedule: null, logoUrl: 'https://cdn.example.invalid/logo.png', coverUrl: null, placeId: null }
const menu = { status: 'imported', provider: null, sourceUrl: null, data: { categories: [{ external_id: 'c1', name: 'Soups', description: null, image: null, rank: 1, enabled: true }], products: [{ external_id: 'p1', category_external_id: 'c1', name: 'Pho', description: null, image: null, price: 12, rank: 1, enabled: true, is_hidden: false }] } }

describe('parseMarketplaceExternalId and marketplaceSessionOf', () => {
  it('reads `onboarding-a:<sessionId>:<key>` and nothing else', () => {
    expect(parseMarketplaceExternalId('onboarding-a:Mk_1-x:3')).toEqual({ sessionId: 'Mk_1-x', key: '3' })
    for (const value of ['onboarding-a:Mk_1-x', 'onboarding-a:x:y', 'onboarding-a:x:1:2', 'onboarding:x:1', 'onboarding-a::1', null, 7]) expect(parseMarketplaceExternalId(value)).toBe(null)
  })

  it('answers the session id only when every row is a store of that session', () => {
    const row = (key, id = 'sess') => ({ external_id: `onboarding-a:${id}:${key}` })
    expect(marketplaceSessionOf([row('0'), row('3'), row('7')])).toBe('sess')
    expect(marketplaceSessionOf([row('0')])).toBe('sess')
    for (const rows of [[], [row('0'), row('0')], [row('0'), row('1', 'other')], [row('0'), { external_id: 'onboarding-a:sess' }], [row('0'), { external_id: null }], [row('0'), row('1'), row('2'), row('3')], null]) expect(marketplaceSessionOf(rows)).toBe(null)
  })
})

describe('marketplaceStoreDraft', () => {
  const draft = (extra = {}) => marketplaceStoreDraft(session, { key: '3', business, menu, ...extra }, { email: 'owner@example.com' })

  it('is a sample store of the session: external_id, deterministic nonce, owner email, no phone, no website color', () => {
    const one = draft()
    expect(one).toMatchObject({ source: 'onboarding-a', sessionId: 'Mk_1-x', storeKey: '3', form: { name: 'Sample Kitchen', phone: '', email: 'owner@example.com', sample: true, websiteColor: '', logo: 'https://cdn.example.invalid/logo.png', orderTypes: [1, 2] } })
    expect(one.form.categories).toHaveLength(1)
    expect(one.form).not.toHaveProperty('menuPending')
    expect(one.form).not.toHaveProperty('websiteAppearanceTarget')
    expect(one.nonce).toMatch(/^[a-z0-9-]{8,}$/)
    expect(draft().nonce).toBe(one.nonce)
    expect(draft({ key: '4' }).nonce).not.toBe(one.nonce)
    expect(businessPayload(one, 9).external_id).toBe('onboarding-a:Mk_1-x:3')
    expect(businessPayload(one, 9).slug).toMatch(/^sample-kitchen_[a-z0-9]{8}$|^sample_kitchen_[a-z0-9]{8}$/)
  })

  it('creates a store without a menu, or whose menu has no usable products, as menuPending', () => {
    expect(draft({ menu: { status: 'pending', provider: null, sourceUrl: null, data: null } }).form).toMatchObject({ menuPending: true, categories: [] })
    expect(draft({ menu: { ...menu, data: { categories: [], products: [] } } }).form).toMatchObject({ menuPending: true, categories: [] })
  })

  it('skips a store that does not validate (no location, no address), without throwing', () => {
    expect(draft({ business: { ...business, location: null } })).toBe(null)
    expect(draft({ business: { ...business, address: null } })).toBe(null)
  })
})
