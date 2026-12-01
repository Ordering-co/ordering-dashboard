import { describe, expect, it } from 'vitest'
import { draftFromOnboardingSession, menuFromData, menuKey } from '../onboardingSessionDraft'
import { createFixtureOnboardingSessionSource } from '../onboardingSessionFixtures'
import { sanitizeOnboardingSession } from '../onboardingSession'
import { businessPayload, readDraft, validateForm, validateStep } from '../storeOnboarding'

const fixture = name => createFixtureOnboardingSessionSource(name).get({})
const owner = { email: 'owner-account@example.invalid', timezone: 'UTC' }
const target = { siteId: 3, themeId: 9 }
const store = draft => ({ getItem: () => JSON.stringify(draft) })
const steps = draft => validateForm(draft.form).map(result => result.step)

describe('draftFromOnboardingSession', () => {
  it('turns the imported fixture into a draft that is valid, readable and ready to publish', async () => {
    const draft = draftFromOnboardingSession(await fixture('imported'), { ...owner, websiteTarget: target })
    expect(validateForm(draft.form)).toEqual([])
    expect(readDraft(store(draft), 'key')).not.toBe(null)
    expect(draft).toMatchObject({ source: 'onboarding-a', sessionId: 'fixture-session', step: 0 })
    expect(draft.form).toMatchObject({
      name: 'Sample Kitchen Example',
      phone: '+1 512 555 0100',
      email: 'owner@example.invalid',
      address: '123 Example Street, Sample City',
      addressNotes: 'Synthetic delivery instructions.',
      location: { lat: 30.27, lng: -97.74 },
      timezone: 'America/Chicago',
      websiteColor: '#C2410C',
      websiteAppearanceTarget: target,
      orderTypes: [1, 2],
      zone: { type: 4, minimum: '0', price: '0' },
      payments: ['cash'],
      menuMode: 'manual'
    })
    expect(draft.form.schedule).toHaveLength(7)
    expect(draft.defaultsPending).toBe(false)
  })

  it('applies categories and products in rank order, keeps the image and prices, and carries a disabled one switched off', async () => {
    const { form } = draftFromOnboardingSession(await fixture('imported'), owner)
    expect(form.categories.map(category => category.name)).toEqual(['Starters', 'Noodle soups', 'Drinks'])
    expect(form.categories.map(category => category.products.map(product => product.name))).toEqual([
      ['Spring rolls', 'Summer rolls', 'Lemongrass wings'],
      ['Pho bo', 'Pho ga', 'Bun bo hue'],
      ['Iced tea', 'Vietnamese iced coffee', 'Retired soda'] // the disabled soda is created switched off, not dropped
    ])
    expect(form.categories[2].products.map(product => product.enabled)).toEqual([undefined, undefined, false])
    expect(form.categories[0].description).toBe('Starters from the fixture menu')
    expect(form.categories[0].products[0]).toMatchObject({ price: '7.5', images: 'https://images.example.test/placeholder.png', description: 'Crispy rolls with herbs and dipping sauce.' })
    expect(form.categories[0].products[1]).not.toHaveProperty('description')
    expect(form.categories[0].products[1]).not.toHaveProperty('images')
  })

  it('records the import the menu came from, and null while the menu is pending', async () => {
    expect(draftFromOnboardingSession(await fixture('imported'), {}).menuImportId).toBe('fixture-import-0')
    expect(draftFromOnboardingSession(await fixture('pending'), {}).menuImportId).toBe(null)
  })

  it('publishes the session identity instead of a nonce', async () => {
    const draft = draftFromOnboardingSession(await fixture('imported'), owner)
    expect(businessPayload(draft, 5).external_id).toBe('onboarding-a:fixture-session')
    expect(businessPayload({ ...draft, source: undefined }, 5).external_id).toBe(`onboarding:${draft.nonce}`)
  })

  it('carries the pending fixture with an empty menu and pickup only', async () => {
    const draft = draftFromOnboardingSession(await fixture('pending'), owner)
    expect(draft.form).toMatchObject({ menuPending: true, categories: [], orderTypes: [2], menuMode: '' })
    expect(validateForm(draft.form)).toEqual([])
    expect(readDraft(store(draft), 'key')).not.toBe(null)
  })

  it('leaves the invalid fixture for the walkthrough: phone and location missing', async () => {
    const draft = draftFromOnboardingSession(await fixture('invalid'), owner)
    expect(steps(draft)).toEqual([0, 1])
    expect(readDraft(store(draft), 'key')).not.toBe(null)
    expect(draft.form.hours).toHaveLength(7) // no schedule: default hours, Monday to Saturday
    expect(draft.form.hours[6].enabled).toBe(false)
    expect(draft.form.hours[0]).toMatchObject({ enabled: true, open: '09:00', close: '22:00' })
  })

  it('uses the owner email and timezone when the session has none', () => {
    const session = sanitizeOnboardingSession({ id: 'abc', business: { name: 'Cafe', phone: '5125550100', address: 'Main', location: { lat: 1, lng: 2 } }, menu: { status: 'pending' } })
    const draft = draftFromOnboardingSession(session, owner)
    expect(draft.form.email).toBe('owner-account@example.invalid')
    expect(draft.form.timezone).toBe('UTC')
    expect(draft.defaultsPending).toBe(true)
    expect(draft.form.orderTypes).toEqual([2]) // no answer: pickup
    expect(validateForm(draft.form)).toEqual([])
  })

  it('maps the fulfillment answers to order types, and only delivery adds the delivery type', () => {
    const base = { id: 'abc', business: { name: 'Cafe' }, menu: { status: 'pending' } }
    const types = fulfill => draftFromOnboardingSession(sanitizeOnboardingSession({ ...base, answers: { fulfill } }), owner).form.orderTypes
    expect(types(['pickup'])).toEqual([2])
    expect(types(['dine_in_qr', 'delivery'])).toEqual([1, 3])
    expect(types(['delivery', 'pickup', 'dine_in_qr'])).toEqual([1, 2, 3])
    expect(types([])).toEqual([2])
  })

  it('carries the logo and the cover from the session, and leaves them empty when it has none', async () => {
    const session = await fixture('imported')
    const withImages = { ...session, business: { ...session.business, logoUrl: 'https://cdn.example.invalid/logo.png', coverUrl: 'https://cdn.example.invalid/cover.jpg' } }
    const draft = draftFromOnboardingSession(withImages, owner)
    expect(draft.form).toMatchObject({ logo: 'https://cdn.example.invalid/logo.png', header: 'https://cdn.example.invalid/cover.jpg' })
    expect(validateForm(draft.form)).toEqual([])
    expect(readDraft(store(draft), 'key')).not.toBe(null)
    expect(draftFromOnboardingSession(session, owner).form).toMatchObject({ logo: '', header: '' })
    const payload = businessPayload(draft, 9)
    expect(payload).toMatchObject({ logo: 'https://cdn.example.invalid/logo.png', header: 'https://cdn.example.invalid/cover.jpg' })
  })

  it('only carries the color when a website target is given and the color is valid', async () => {
    const session = await fixture('imported')
    expect(draftFromOnboardingSession(session, owner).form.websiteColor).toBe('')
    expect(draftFromOnboardingSession(session, { ...owner, websiteTarget: { siteId: 'x', themeId: 1 } }).form.websiteColor).toBe('')
    expect(draftFromOnboardingSession({ ...session, branding: { color: null } }, { ...owner, websiteTarget: target }).form.websiteColor).toBe('')
    expect(validateForm(draftFromOnboardingSession(session, { ...owner, websiteTarget: target }).form)).toEqual([])
  })

  it('drops categories without products and products without a category, hidden or duplicated; a disabled category with products is kept switched off', () => {
    const menu = {
      status: 'imported',
      data: {
        categories: [{ external_id: 'a', name: 'A' }, { external_id: 'empty', name: 'Empty' }, { external_id: 'off', name: 'Off', enabled: false }, { external_id: 'a', name: 'A again' }],
        products: [
          { external_id: 'p1', category_external_id: 'a', name: 'One', price: 0 },
          { external_id: 'p1', category_external_id: 'a', name: 'One twice', price: 5 },
          { external_id: 'p2', category_external_id: 'off', name: 'Two', price: 1 },
          { external_id: 'p3', category_external_id: 'missing', name: 'Three', price: 1 },
          { external_id: 'p4', category_external_id: 'a', name: 'Hidden', price: 1, is_hidden: true }
        ]
      }
    }
    const draft = draftFromOnboardingSession(sanitizeOnboardingSession({ id: 'abc', business: { name: 'Cafe', phone: '5125550100', address: 'Main', location: { lat: 1, lng: 2 } }, menu }), owner)
    expect(draft.form.categories.map(category => [category.name, category.products.map(product => product.name)])).toEqual([['A', ['One']], ['Off', ['Two']]])
    expect(draft.form.categories.map(category => category.enabled)).toEqual([undefined, false])
    expect(draft.form.categories[0].products[0].price).toBe('0')
    expect(validateForm(draft.form)).toEqual([])
  })

  it('sends an imported menu with nothing usable to the walkthrough instead of publishing it empty', () => {
    const session = sanitizeOnboardingSession({ id: 'abc', business: { name: 'Cafe', phone: '5125550100', address: 'Main', location: { lat: 1, lng: 2 } }, menu: { status: 'imported', data: { categories: [], products: [] } } })
    const draft = draftFromOnboardingSession(session, owner)
    expect(draft.form.menuMode).toBe('')
    expect(steps(draft)).toEqual([5])
  })
})

describe('menu keys', () => {
  it('are deterministic and valid identities', () => {
    expect(menuKey('prod-1', 0)).toBe(menuKey('prod-1', 0))
    expect(menuKey('prod-1', 0)).not.toBe(menuKey('prod-1', 1))
    for (const id of ['prod-1', 'Ünï cödé / slash', '35853483061:10662548657:47886545134', 'x'.repeat(200)]) {
      expect(menuKey(id, 7)).toMatch(/^[a-z0-9-]+$/i)
    }
  })

  it('stay unique on the first 8 characters for 200 categories and 2000 products, even with equal or colliding ids', () => {
    const categories = Array.from({ length: 200 }, (_, i) => ({ external_id: `cat-${i}`, name: `Category ${i}` }))
    const products = Array.from({ length: 2000 }, (_, i) => ({ external_id: `prod-${i}`, category_external_id: `cat-${i % 200}`, name: `Product ${i}`, price: i % 20 }))
    const draft = draftFromOnboardingSession(sanitizeOnboardingSession({ id: 'big', business: { name: 'Big', phone: '5125550100', address: 'Main', location: { lat: 1, lng: 2 } }, menu: { status: 'imported', data: { categories, products } } }), owner)
    expect(draft.form.categories).toHaveLength(200)
    const productKeys = draft.form.categories.flatMap(category => category.products.map(product => product.key))
    expect(productKeys).toHaveLength(2000)
    expect(new Set(productKeys.map(key => key.slice(0, 8))).size).toBe(2000)
    expect(new Set(draft.form.categories.map(category => category.key.slice(0, 8))).size).toBe(200)
    expect(validateForm(draft.form)).toEqual([])
    expect(readDraft(store(draft), 'key')).not.toBe(null)
    // The same session builds the same keys every time (the publisher derives slugs from them).
    const again = draftFromOnboardingSession(sanitizeOnboardingSession({ id: 'big', business: { name: 'Big', phone: '5125550100', address: 'Main', location: { lat: 1, lng: 2 } }, menu: { status: 'imported', data: { categories, products } } }), owner)
    expect(again.form.categories.map(category => category.key)).toEqual(draft.form.categories.map(category => category.key))
  })
})

describe('menuFromData carries disabled (sold out) items switched off', () => {
  const data = {
    categories: [
      { external_id: 'a', name: 'A', rank: 1, enabled: true },
      { external_id: 'b', name: 'B', rank: 2, enabled: false },
      { external_id: 'c', name: 'C', rank: 3, enabled: true },
      { external_id: 'd', name: 'D', rank: 4, enabled: true }
    ],
    products: [
      { external_id: 'p1', category_external_id: 'a', name: 'On', price: 1, rank: 1, enabled: true },
      { external_id: 'p2', category_external_id: 'a', name: 'Off', price: 2, rank: 2, enabled: false },
      { external_id: 'p3', category_external_id: 'b', name: 'In a disabled category', price: 3, rank: 1, enabled: true },
      { external_id: 'p4', category_external_id: 'c', name: 'Only disabled', price: 4, rank: 1, enabled: false },
      { external_id: 'p5', category_external_id: 'a', name: 'Hidden', price: 5, rank: 3, enabled: true, is_hidden: true },
      { external_id: 'p6', category_external_id: 'zzz', name: 'Orphan', price: 6, rank: 1, enabled: true },
      { external_id: 'p1', category_external_id: 'a', name: 'Duplicate', price: 7, rank: 9, enabled: true }
    ]
  }

  it('keeps disabled products with enabled false and a category with any product, even a disabled category', () => {
    const categories = menuFromData(data)
    expect(categories.map(category => category.name)).toEqual(['A', 'B', 'C'])
    expect(categories[0].products.map(product => [product.name, product.enabled])).toEqual([['On', undefined], ['Off', false]])
    expect(categories[1]).toMatchObject({ enabled: false, products: [{ name: 'In a disabled category' }] })
    expect(categories[2].products).toEqual([expect.objectContaining({ name: 'Only disabled', enabled: false })])
    expect(categories[0]).not.toHaveProperty('enabled')
    expect(validateStep({ categories }, 5)).toEqual([])
  })

  it('gives keys that do not change between loads', () => {
    const late = menuFromData(data)
    expect(menuFromData(data)).toEqual(late)
    expect(late[0].key).toBe(menuKey('a', 0))
    expect(late[0].products[0].key).toBe(menuKey('p1', 0))
  })

  it('builds the late fixture with its two disabled products', async () => {
    const categories = menuFromData((await fixture('late')).menu.data)
    const products = categories.flatMap(category => category.products)
    expect(products).toHaveLength(9)
    expect(products.filter(product => product.enabled === false).map(product => product.name).sort()).toEqual(['Bun bo hue', 'Retired soda'])
  })
})
