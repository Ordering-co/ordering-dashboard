/* eslint-disable import/first */
import React from 'react'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// the arrival screen of a marketplace project (sample stores). The hook that decides
// the status (useOnboardingArrival) and the API client (createTestOrderApi) belong to the logic half; here they are fakes.
const runtime = vi.hoisted(() => ({ api: null }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{ language: { code: 'en' }, dictionary: {} }, (key, fallback) => fallback || key],
  useUtils: () => [{ parsePrice: value => `$${Number(value).toFixed(2)}` }],
  useApi: () => [{ root: 'https://api.example.test/v400/en/fixture' }],
  useSession: () => [{ token: 'token' }]
}))
vi.mock('../../../../../../utils/onboardingTestOrder', async (importOriginal) => ({
  ...(await importOriginal()),
  createTestOrderApi: () => runtime.api
}))

import { ConfigFileContext } from '../../../../contexts/ConfigFileContext'
import { OnboardingArrival } from '../OnboardingArrival'

const SITE = 'https://market.example.test'
const PRODUCTS = [{ id: 1, name: 'Pho tai', price: 14.5 }, { id: 2, name: 'Spring rolls', price: 7 }]
const MARKETPLACE = {
  id: 'mk-1',
  projectCode: 'sampletenant',
  vertical: 'marketplace',
  business: { name: 'City Eats Market', email: null },
  branding: { color: null },
  answers: { fulfill: [], drivers: [], volume: null, pos: null },
  // the marketplace's own menu is pending for good: the arrival must not ask the owner for it
  menu: { status: 'pending', emailRequested: false, data: null }
}
const store = (key, id, name, hasMenu) => ({ key, id, name, slug: `s${id}`, enabled: true, hasMenu, url: `${SITE}/store/s${id}` })
const makeArrival = (stores, over = {}) => {
  const main = stores.find(item => item.hasMenu) || stores[0]
  return { status: 'ready', session: MARKETPLACE, business: { id: main.id, name: main.name, slug: main.slug, enabled: true, external_id: `onboarding-a:mk-1:${main.key}` }, marketplace: { stores }, websiteUrl: SITE, progress: null, error: null, retry: vi.fn(), ...over }
}
const makeApi = () => ({ listMenu: vi.fn(async () => ({ items: PRODUCTS, categories: [] })), place: vi.fn(), list: vi.fn(async () => []), advance: vi.fn() })

const renderArrival = (arrival, canOpen = () => true) => render(
  <ConfigFileContext.Provider value={[{ onboarding: { booking_url: 'https://booking.example.test/demo' } }, vi.fn()]}>
    <OnboardingArrival arrival={arrival} canOpen={canOpen} onNavigate={vi.fn()} />
  </ConfigFileContext.Provider>
)

beforeEach(() => { runtime.api = makeApi() })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

describe('· the arrival of a marketplace', () => {
  const stores = [store('0', 10, 'Corner Cafe', false), store('3', 11, 'Sample Kitchen', true), store('7', 12, 'Taco', true)]

  it('is titled with the marketplace, lists its stores, and does not ask for the marketplace menu', async () => {
    renderArrival(makeArrival(stores))
    expect(await screen.findByRole('heading', { level: 2, name: 'City Eats Market is ready to try' })).toBeInTheDocument()
    const card = within(screen.getByRole('region', { name: 'Your sample stores' }))
    expect(card.getAllByRole('listitem')).toHaveLength(3)
    expect(card.getAllByRole('link', { name: /^View store/ })).toHaveLength(3)
    expect(screen.queryByText('We have not received your menu yet.')).not.toBeInTheDocument()
    expect(screen.queryByText('Our agent is waiting for your menu.')).not.toBeInTheDocument()
    expect(document.querySelector('[data-slot="arrival-menu-pending"]')).toBeNull()
    expect(screen.getByText('You can create more stores from your dashboard.')).toBeInTheDocument()
  })

  it('words the pill and the note for a public marketplace and its sample stores, not for one store', async () => {
    renderArrival(makeArrival(stores, { privacy: { private: false, token: 't', hasPassword: false } }))
    expect(await screen.findByText('Trial · your marketplace is live')).toBeInTheDocument()
    expect(screen.getByText('Anyone with the link can see your marketplace and its sample stores. Only the demo order below is a test.')).toBeInTheDocument()
    expect(screen.queryByText('Trial · your store is live')).not.toBeInTheDocument()
    expect(screen.queryByText(/place real orders/)).not.toBeInTheDocument()
  })

  it('a private marketplace says so and offers Make public, without the public note', async () => {
    renderArrival(makeArrival(stores, { privacy: { private: true, token: 't', hasPassword: false }, updatePreview: vi.fn(), revokePreview: vi.fn() }))
    expect(await screen.findByText('Trial · private preview')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Make public' })).toBeInTheDocument()
    expect(screen.queryByText(/Anyone with the link can see your marketplace/)).not.toBeInTheDocument()
  })

  it('tries the demo order on the store with a menu, not on the marketplace', async () => {
    renderArrival(makeArrival(stores))
    expect(await screen.findByText('Pho tai')).toBeInTheDocument()
    expect(runtime.api.listMenu).toHaveBeenCalledWith(11)
  })

  it('without a menu in any store, waits for one instead of offering products for an order', async () => {
    // the store is still read, so products the owner added unlock it; this one has none.
    runtime.api.listMenu.mockResolvedValue({ items: [], categories: [] })
    renderArrival(makeArrival([store('0', 10, 'Corner Cafe', false)]))
    await screen.findByRole('region', { name: 'Your sample stores' })
    await waitFor(() => expect(runtime.api.listMenu).toHaveBeenCalledWith(10))
    expect(screen.queryByRole('button', { name: /^Add / })).not.toBeInTheDocument()
    expect(screen.getAllByText('No menu yet')).toHaveLength(1)
  })

  it('has no «create more stores» sentence when /stores/add is closed to the person', async () => {
    renderArrival(makeArrival(stores), path => path !== '/stores/add')
    await screen.findByRole('region', { name: 'Your sample stores' })
    expect(screen.queryByText(/create more stores/)).not.toBeInTheDocument()
  })
})
