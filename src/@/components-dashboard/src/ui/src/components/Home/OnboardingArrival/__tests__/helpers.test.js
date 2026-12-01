import { describe, expect, it } from 'vitest'

import { readBrand } from '../brand'
import { buildChecklist } from '../checklist'

describe('· readBrand', () => {
  it('accepts only #RRGGBB and picks the text that reads on it', () => {
    expect(readBrand('#C2410C')).toEqual({ color: '#C2410C', on: 'light' })
    expect(readBrand(' #FFD400 ')).toEqual({ color: '#FFD400', on: 'dark' })
    expect(readBrand('#000000').on).toBe('light')
    expect(readBrand('#FFFFFF').on).toBe('dark')
  })

  it.each([null, undefined, '', '#FFF', 'red', '#12345G', 'url(x)', '#C2410C; color: red', 12])('drops %s (it would reach a CSS custom property)', (value) => {
    expect(readBrand(value)).toBeNull()
  })
})

describe('· buildChecklist', () => {
  const business = { id: 12 }
  const ids = (items) => items.map(item => item.id)

  it('is the restaurant list, in order, for a delivery business with a POS', () => {
    const items = buildChecklist({
      session: { answers: { fulfill: ['delivery'], pos: 'toast' }, menu: { status: 'imported' } },
      business,
      canOpen: () => true,
      bookingUrl: 'https://booking.example.test/demo'
    })
    expect(ids(items)).toEqual(['built', 'menu', 'test_order', 'payments', 'zones', 'pos', 'team', 'live'])
    expect(items.find(item => item.id === 'pos')).toMatchObject({ posName: 'Toast', path: '/connect/pos-menu' })
    expect(items.find(item => item.id === 'live')).toMatchObject({ action: 'book' })
  })

  it('done are the demo, the imported menu and a test order; nothing else is remembered', () => {
    const done = (hasTestOrder, status = 'imported') => buildChecklist({ session: { menu: { status } }, business, hasTestOrder, canOpen: () => true })
      .filter(item => item.done).map(item => item.id)
    expect(done(false)).toEqual(['built', 'menu'])
    expect(done(true)).toEqual(['built', 'menu', 'test_order'])
    expect(done(false, 'pending')).toEqual(['built'])
  })

  it('a pending menu the agent was asked for by email waits, and locks the test order action', () => {
    const items = buildChecklist({ session: { menu: { status: 'pending', emailRequested: true } }, business, canOpen: () => true })
    expect(items.find(item => item.id === 'menu')).toMatchObject({ done: false, waiting: true })
    expect(items.find(item => item.id === 'test_order').action).toBeNull()
    expect(items.find(item => item.id === 'test_order')).toMatchObject({ done: false, waiting: true })
  })

  it('a pending menu nobody asked for by email does not wait: it leads to the importers, then the products page, and the test order stays locked', () => {
    for (const menu of [{ status: 'pending' }, { status: 'pending', emailRequested: false }]) {
      const row = canOpen => buildChecklist({ session: { menu }, business, canOpen }).find(item => item.id === 'menu')
      expect(row(() => true)).toMatchObject({ done: false, waiting: false, path: '/connect/importers' })
      expect(row(path => path === '/stores/products')).toMatchObject({ done: false, waiting: false, path: '/stores/products' })
      expect(row(() => false)).toMatchObject({ done: false, waiting: false, path: null })
    }
    expect(buildChecklist({ session: { menu: { status: 'pending' } }, business, canOpen: () => true }).find(item => item.id === 'test_order')).toMatchObject({ action: null, waiting: true })
  })

  it('a late menu being added (or failed) keeps the menu row waiting and the test order locked, even though the session says imported', () => {
    const items = buildChecklist({ session: { menu: { status: 'imported' } }, business, canOpen: () => true, menuBusy: true })
    expect(items.find(item => item.id === 'menu')).toMatchObject({ done: false, waiting: true })
    expect(items.find(item => item.id === 'test_order').action).toBeNull()
    expect(buildChecklist({ session: { menu: { status: 'imported' } }, business, canOpen: () => true }).find(item => item.id === 'menu')).toMatchObject({ done: true, waiting: false })
  })

  it('· products of the owner (hasMenu) clear a pending menu: the row is done and the test order is open, whoever was asked', () => {
    for (const menu of [{ status: 'pending', emailRequested: true }, { status: 'pending', emailRequested: false }, { status: 'pending' }]) {
      const items = buildChecklist({ session: { menu }, business, canOpen: () => true, hasMenu: true })
      expect(items.find(item => item.id === 'menu')).toMatchObject({ done: true, waiting: false })
      expect(items.find(item => item.id === 'menu').path).toBeUndefined()
      expect(items.find(item => item.id === 'test_order')).toMatchObject({ done: false, waiting: false, action: 'test-order' })
    }
    // a late menu still being added wins over it
    expect(buildChecklist({ session: { menu: { status: 'pending', emailRequested: true } }, business, canOpen: () => true, hasMenu: true, menuBusy: true }).find(item => item.id === 'menu')).toMatchObject({ done: false, waiting: true })
  })

  it('· with the email requested the menu row is only a waiting badge: the import link lives in the notice, not in the row', () => {
    expect(buildChecklist({ session: { menu: { status: 'pending', emailRequested: true } }, business, canOpen: () => true }).find(item => item.id === 'menu').path).toBeUndefined()
  })

  it('pickup only has no zones; «none» and no answer have no POS row; an unanswered fulfillment is delivery', () => {
    const idsFor = (answers) => ids(buildChecklist({ session: { answers }, business, canOpen: () => true }))
    expect(idsFor({ fulfill: ['pickup', 'dine_in_qr'], pos: 'none' })).not.toContain('zones')
    expect(idsFor({ fulfill: ['pickup'], pos: 'none' })).not.toContain('pos')
    expect(idsFor({ fulfill: [], pos: null })).toContain('zones')
    expect(idsFor({})).toContain('zones')
    expect(idsFor({ pos: 'other' })).toContain('pos')
  })

  it('a POS the dashboard does not name says «your POS» (no posName); with no Connect access it falls back to Settings', () => {
    const items = buildChecklist({ session: { answers: { pos: 'other' } }, business, canOpen: path => path === '/settings' })
    expect(items.find(item => item.id === 'pos')).toMatchObject({ posName: null, path: '/settings' })
  })

  it('a path is null when the person cannot open it, and the rows keep their place', () => {
    const items = buildChecklist({ session: null, business, canOpen: () => false })
    expect(items.map(item => item.path ?? null)).toEqual([null, null, null, null, null, null, null])
  })

  it('opens the store editor of the business at the section the row names, and the list without a business id', () => {
    const items = buildChecklist({ session: null, business, canOpen: () => true })
    expect(items.find(item => item.id === 'payments').path).toBe('/stores/list?id=12&section=payment_methods')
    expect(items.find(item => item.id === 'zones').path).toBe('/stores/list?id=12&section=delivery_pickup_more&tab=delivery')
    expect(buildChecklist({ session: null, business: null, canOpen: () => true }).find(item => item.id === 'payments').path).toBe('/stores/list')
  })

  it('has no «Plan launch» action without a booking page', () => {
    expect(buildChecklist({ session: null, business, canOpen: () => true }).find(item => item.id === 'live').action).toBeNull()
  })
})
