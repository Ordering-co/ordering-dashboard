import React from 'react'
import { act, renderHook, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BuilderSitesProvider, useBuilderSites } from '../BuilderSitesContext'

const session = vi.hoisted(() => ({ token: 'test-token', user: { level: 0 } }))
vi.mock('../../../../contexts/SessionContext', () => ({ useSession: () => [session] }))
vi.mock('../../../../contexts/ApiContext', () => ({
  useApi: () => [{ root: 'https://api.test', appInternalName: 'dashboard' }]
}))

const product = {
  id: 13,
  name: 'Corner Cafe',
  product_type: 'marketplace_website',
  product_status: 'active',
  domain: 'cafe.test',
  temporal_domain: 'temporary.test',
  domain_status: 'pending'
}
const response = (result, status = 200) => new Response(JSON.stringify({
  error: status >= 400,
  result
}), { status })

const fixture = (initial = product) => {
  const sites = vi.fn(() => response([initial]))
  const apps = vi.fn(() => response([]))
  vi.stubGlobal('fetch', vi.fn(async input => {
    const url = new URL(input)
    if (url.pathname === '/store_preview') return response({ private: false, token: '' })
    const types = JSON.parse(url.searchParams.get('where')).find(filter => filter.attribute === 'product_type').value
    return types.includes('store_app') ? apps() : sites()
  }))
  return { sites, apps }
}

const wrapper = ({ children }) => (
  <MemoryRouter initialEntries={['/home']}>
    <BuilderSitesProvider enabled>{children}</BuilderSitesProvider>
  </MemoryRouter>
)
const advance = ms => act(async () => vi.advanceTimersByTimeAsync(ms))

describe('BuilderSitesProvider domain refresh', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
    session.user = { level: 0 }
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('loads sites without requesting apps for a read-only admin', async () => {
    session.user = { level: 0, readOnlyAdmin: true }
    const { sites, apps } = fixture()
    const { result } = renderHook(useBuilderSites, { wrapper })
    await advance(0)

    expect(sites).toHaveBeenCalledOnce()
    expect(apps).not.toHaveBeenCalled()
    expect(result.current).toMatchObject({ status: 'ready', sites: [{ id: product.id }], appCatalog: { status: 'unavailable' } })
  })

  it('keeps the displayed catalog when a refresh fails and can still recover', async () => {
    const { sites } = fixture()
    const { result } = renderHook(useBuilderSites, { wrapper })
    await advance(0)
    const initial = result.current
    sites.mockImplementationOnce(() => response(null, 500))

    await advance(30_000)
    expect(sites).toHaveBeenCalledTimes(2)
    expect(result.current).toBe(initial)
    expect(result.current.sites[0].url).toBe('https://temporary.test/')

    sites.mockImplementationOnce(() => response([{ ...product, domain_status: 'active' }]))
    await advance(30_000)
    expect(result.current.sites[0].url).toBe('https://cafe.test/')
  })

  it.each([
    ['active', 'https://cafe.test/'],
    ['error', 'https://temporary.test/']
  ])('stops reading after the pending domain becomes %s', async (status, url) => {
    const { sites } = fixture()
    const { result } = renderHook(useBuilderSites, { wrapper })
    await advance(0)

    sites.mockImplementationOnce(() => response([{ ...product, domain_status: status }]))
    await advance(30_000)
    expect(result.current.sites[0].url).toBe(url)
    await advance(90_000)
    expect(sites).toHaveBeenCalledTimes(2)
  })

  it('does not poll a domain already in error', async () => {
    const { sites } = fixture({ ...product, domain_status: 'error' })
    const { result } = renderHook(useBuilderSites, { wrapper })
    await advance(0)
    expect(result.current.sites[0].url).toBe('https://temporary.test/')
    await advance(90_000)
    expect(sites).toHaveBeenCalledOnce()
  })

  it('preserves the context value when the refresh returns the same catalog', async () => {
    const { sites } = fixture()
    const { result } = renderHook(useBuilderSites, { wrapper })
    await advance(0)
    const initial = result.current

    await advance(30_000)
    expect(sites).toHaveBeenCalledTimes(2)
    expect(result.current).toBe(initial)
  })

  it('caps catalog reads when a domain stays pending', async () => {
    const { sites } = fixture()
    renderHook(useBuilderSites, { wrapper })
    await advance(30_000 * 10)
    expect(sites).toHaveBeenCalledTimes(11)

    await advance(30_000 * 4)
    expect(sites).toHaveBeenCalledTimes(11)
  })
})
