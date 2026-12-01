import React from 'react'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// the visibility controls of a private store on Home when the onboarding arrival does not apply (a franchise with more
// than one store), and the link to them from «My sites» and the Builder. Only the network and the Builder catalog are faked.
const net = vi.hoisted(() => ({ request: null, list: null, siteUrl: null, builder: null, level: 0 }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  useApi: () => [{ root: 'https://api.example.test/v400/en/fixture' }],
  useSession: () => [{ token: 'token', user: { level: net.level } }]
}))
vi.mock('../../../../contexts/ApiContext', () => ({ useApi: () => [{ root: 'https://api.example.test/v400/en/fixture' }] }))
vi.mock('../../../../contexts/SessionContext', () => ({ useSession: () => [{ token: 'token' }] }))
vi.mock('../../../../contexts/BuilderSitesContext', () => ({ useBuilderSites: () => net.builder }))
vi.mock('react-router-dom', () => ({ Link: ({ to, ...props }) => <a href={to} {...props} /> }))
vi.mock('../../../../../../utils/storeOnboardingApi', () => ({
  createOnboardingApi: () => ({ request: (...args) => net.request(...args), list: (...args) => net.list(...args) })
}))
vi.mock('../../../../../../utils/storeOnboardingBuilderSite', () => ({ findOnboardingWebsiteUrl: (...args) => net.siteUrl(...args) }))

import { StoreVisibilityBlock } from '../StoreVisibilityBlock'
import { StoreVisibilityLink } from '../../../Settings/StoreVisibility'

// A franchise: the onboarding store plus the other location the owner added, and one franchise website.
const FRANCHISE_STORES = [{ id: 5, external_id: 'onboarding-a:session-1' }, { id: 6, external_id: null }]
const FRANCHISE_SITES = [
  { id: 1, published: false, url: 'https://draft.example.test/' },
  { id: 2, published: true, url: 'https://one-store.example.test/', business_id: 5 },
  { id: 3, published: true, url: 'https://franchise.example.test/', franchise_id: 9 }
]

const makeStore = initial => {
  const store = { private: true, token: 'tok-1', has_password: false, ...initial }
  const calls = []
  net.request = vi.fn(async (path, { method = 'GET', body } = {}) => {
    calls.push({ route: `${method} ${path}`, body })
    if (method === 'PUT' && 'private' in body) store.private = body.private
    return { ...store }
  })
  return calls
}

beforeEach(() => {
  net.level = 0
  net.list = vi.fn(async () => FRANCHISE_STORES)
  net.siteUrl = vi.fn()
  net.builder = { status: 'ready', sites: FRANCHISE_SITES, previewPrivacy: { private: true, token: 'tok-1' } }
})
afterEach(() => {
  cleanup()
  delete navigator.clipboard
})

describe('· visibility of a private store outside the arrival', () => {
  it('franchise: the password, the demo link of the franchise website and Make public, which publishes', async () => {
    const user = userEvent.setup()
    const calls = makeStore()
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    render(<StoreVisibilityBlock />)
    const block = within(await screen.findByRole('region', { name: 'Who can see your store' }))
    expect(await block.findByRole('button', { name: 'Add a password' })).toBeInTheDocument()
    await user.click(block.getByRole('button', { name: 'Copy link' }))
    expect(writeText).toHaveBeenCalledWith('https://franchise.example.test/?preview=tok-1')
    await user.click(block.getByRole('button', { name: 'Make public' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Make public' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(calls.filter(call => call.route === 'PUT /store_preview')).toEqual([{ route: 'PUT /store_preview', body: { private: false } }])
    // the block stays to say what happened instead of vanishing under the owner's cursor
    expect(await screen.findByText('Your store is public. Anyone can see it and place orders.')).toBeInTheDocument()
  })

  it('never shares a tracking-only website', async () => {
    const user = userEvent.setup()
    makeStore()
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    net.builder = { status: 'ready', sites: [{ id: 4, published: true, url: 'https://tracking.example.test/', settings: { tracking_only: true } }, ...FRANCHISE_SITES] }
    render(<StoreVisibilityBlock />)
    await user.click(await screen.findByRole('button', { name: 'Copy link' }))
    expect(writeText).toHaveBeenCalledWith('https://franchise.example.test/?preview=tok-1')
  })

  it('offers no other website while the onboarding one is still being looked up', async () => {
    makeStore()
    net.list = vi.fn(() => new Promise(() => {}))
    render(<StoreVisibilityBlock />)
    expect(await screen.findByRole('button', { name: 'Make public' })).toBeInTheDocument()
    await waitFor(() => expect(net.list).toHaveBeenCalled())
    expect(screen.queryByRole('button', { name: 'Copy link' })).toBeNull()
  })

  it('draws nothing for a public store', async () => {
    makeStore({ private: false })
    const { container } = render(<StoreVisibilityBlock />)
    await waitFor(() => expect(net.request).toHaveBeenCalled())
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(container).toBeEmptyDOMElement()
  })

  it('draws nothing while the privacy cannot be read', async () => {
    net.request = vi.fn(async () => { throw Object.assign(new Error('x'), { status: 500 }) })
    const { container } = render(<StoreVisibilityBlock />)
    await waitFor(() => expect(net.request).toHaveBeenCalledTimes(2))
    expect(container).toBeEmptyDOMElement()
  })

  it('the link goes to Settings › Who can see your store, only for the owner of a private store', () => {
    render(<StoreVisibilityLink />)
    expect(screen.getByRole('link', { name: 'Who can see your store' })).toHaveAttribute('href', '/settings?group=website&category=store_visibility')
    cleanup()
    net.level = 2
    expect(render(<StoreVisibilityLink />).container).toBeEmptyDOMElement()
    cleanup()
    net.level = 0
    net.builder = { status: 'ready', sites: [], previewPrivacy: { private: false } }
    expect(render(<StoreVisibilityLink />).container).toBeEmptyDOMElement()
  })
})
