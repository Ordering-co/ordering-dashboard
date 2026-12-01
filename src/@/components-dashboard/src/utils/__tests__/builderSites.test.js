import { afterEach, describe, expect, it, vi } from 'vitest'
import { BUILDER_APP_TYPES } from '../../components/Builder/builderApi'
import { getStoreBuilderDestinations, readBuilderApps, readBuilderSites, readOwnerBuilderSites } from '../builderSites'

const ordering = { root: 'https://api.example.test' }
const product = { id: 1, name: 'Site', product_type: 'marketplace_website', product_status: 'active', domain: 'shop.example', temporal_domain: 'temporary.example' }
const response = (data, status = 200) => new Response(JSON.stringify(data), { status })

afterEach(() => vi.unstubAllGlobals())

describe('Builder storefront catalog', () => {
  it('reads beyond the first page and resolves custom and draft URLs', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(response({ result: Array.from({ length: 50 }, (_, index) => ({ ...product, id: index + 1 })), pagination: { total_pages: 2 } }))
      .mockResolvedValueOnce(response({
        result: [
          { ...product, id: 51, product_status: 'draft' },
          { ...product, id: 52, domain: null, product_type: 'franchise_website' },
          { ...product, id: 53, product_type: 'dashboard' },
          { ...product, id: 54, product_status: 'archived' }
        ],
        pagination: { total_pages: 2 }
      }))
    vi.stubGlobal('fetch', fetch)
    const { status, sites } = await readBuilderSites(ordering, 'token')
    expect(status).toBe('ready')
    expect(sites).toHaveLength(52)
    expect(sites[0]).toMatchObject({ published: true, url: 'https://shop.example/' })
    expect(sites[50]).toMatchObject({ published: false, url: 'https://temporary.example/' })
    expect(sites[51]).toMatchObject({ published: true, url: 'https://temporary.example/' })
    expect(new URL(fetch.mock.calls[1][0]).searchParams.get('page')).toBe('2')
  })

  it.each([
    ['active', 'temporary.example', 'https://shop.example/', false],
    ['pending', 'temporary.example', 'https://temporary.example/', false],
    ['error', 'temporary.example', 'https://temporary.example/', false],
    ['none', 'temporary.example', 'https://temporary.example/', false],
    ['pending', null, null, true],
    [undefined, 'temporary.example', 'https://shop.example/', false]
  ])('resolves a product with domain status %s and temporary domain %s', async (domainStatus, temporary, url, previewUnavailable) => {
    vi.stubGlobal('fetch', vi.fn(async () => response({ result: [{ ...product, domain_status: domainStatus, temporal_domain: temporary }] })))
    await expect(readBuilderSites(ordering, 'token')).resolves.toMatchObject({
      status: 'ready', sites: [{ url, previewUnavailable }]
    })
  })

  it.each([401, 403])('treats a first-page HTTP %s as unavailable', async status => {
    vi.stubGlobal('fetch', vi.fn(async () => response({ error: true }, status)))
    await expect(readBuilderSites(ordering, 'token')).resolves.toEqual({ status: 'unavailable', sites: [] })
  })

  it('keeps a second-page permission failure as a catalog error', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(response({ result: [product], pagination: { total_pages: 2 } }))
      .mockResolvedValueOnce(response({ error: true }, 403)))
    await expect(readBuilderSites(ordering, 'token')).resolves.toEqual({ status: 'error', sites: [] })
  })

  it('distinguishes an empty project, a disabled module and an unexpected failure', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(response({ result: [] }))
      .mockResolvedValueOnce(response({ error: true, error_codes: ['builder.disabled'] }, 403))
      .mockResolvedValueOnce(response({ error: true }, 500))
    vi.stubGlobal('fetch', fetch)
    await expect(readBuilderSites(ordering, 'token')).resolves.toEqual({ status: 'ready', sites: [] })
    await expect(readBuilderSites(ordering, 'token')).resolves.toEqual({ status: 'unavailable', sites: [] })
    await expect(readBuilderSites(ordering, 'token')).resolves.toEqual({ status: 'error', sites: [] })
  })
})

describe('Builder app catalog', () => {
  const app = { ...product, product_type: 'store_app' }

  it('reads all five app types, paginates at 50 and excludes archives and websites', async () => {
    const rows = Array.from({ length: 50 }, (_, index) => ({
      ...app, id: index + 1, product_type: BUILDER_APP_TYPES[index % BUILDER_APP_TYPES.length]
    }))
    const active = { ...app, id: 51 }
    const draft = { ...app, id: 52, product_status: 'draft' }
    const fetch = vi.fn()
      .mockResolvedValueOnce(response({ result: rows, pagination: { total_pages: 2 } }))
      .mockResolvedValueOnce(response({ result: [active, draft, product, { ...app, id: 53, product_status: 'archived' }], pagination: { total_pages: 2 } }))
    vi.stubGlobal('fetch', fetch)

    await expect(readBuilderApps(ordering, 'token')).resolves.toEqual({ status: 'ready', apps: [...rows, active, draft] })
    expect(fetch).toHaveBeenCalledTimes(2)
    const params = new URL(fetch.mock.calls[0][0]).searchParams
    expect(params.get('page_size')).toBe('50')
    expect(JSON.parse(params.get('where'))).toEqual([
      { attribute: 'product_type', value: BUILDER_APP_TYPES },
      { attribute: 'product_status', value: ['active', 'draft'] }
    ])
    expect(new URL(fetch.mock.calls[1][0]).searchParams.get('page')).toBe('2')
  })

  it('reports a failed apps read without discarding a successful sites read', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(response({ error: true }, 500))
      .mockResolvedValueOnce(response({ result: [product] })))
    await expect(readBuilderApps(ordering, 'token')).resolves.toEqual({ status: 'error', apps: [] })
    await expect(readBuilderSites(ordering, 'token')).resolves.toMatchObject({ status: 'ready', sites: [{ id: 1 }] })
  })
})

describe('Store preview destinations', () => {
  const business = { id: 12, slug: 'north-kitchen', franchise_id: 8 }
  const site = { id: 1, name: 'Marketplace', product_type: 'marketplace_website', published: true, url: 'https://market.example/' }

  it('uses the marketplace store route, single-store root, and matching franchise template', () => {
    const sites = [
      site,
      { ...site, id: 2, business_id: '12', published: false, url: 'https://draft.example/' },
      { ...site, id: 3, franchise_id: 8, product_type: 'franchise_website', url: 'https://franchise.example/', business_url_template: 'locations/:business_slug?from=directory' },
      { ...site, id: 4, business_id: 13 },
      { ...site, id: 5, franchise_id: 19 },
      { ...site, id: 6, url: null },
      { ...site, id: 7, settings: { tracking_only: true } },
      { ...site, id: 8, product_type: 'franchise_website' }
    ]
    expect(getStoreBuilderDestinations(sites, business).map(({ id, url, published }) => ({ id, url, published }))).toEqual([
      { id: 1, url: 'https://market.example/store/north-kitchen', published: true },
      { id: 2, url: 'https://draft.example/', published: false },
      { id: 3, url: 'https://franchise.example/locations/north-kitchen?from=directory', published: true }
    ])
    expect(getStoreBuilderDestinations([sites[3]], business)).toEqual([])
    expect(getStoreBuilderDestinations([sites[0]], business)).toHaveLength(1)
  })

  it('keeps templates on the selected host and encodes the slug', () => {
    const sites = [{ ...site, business_url_template: '//another.example/:business_slug' }]
    expect(getStoreBuilderDestinations(sites, { ...business, slug: 'a/b' })[0].url).toBe('https://market.example/store/a%2Fb')
    expect(getStoreBuilderDestinations(sites, { ...business, slug: null })).toEqual([])
  })

  it('uses the saved template by site ID and falls back when a template collides with a website route', () => {
    const metadata = [{ id: '1', business_url_template: '/locations/:business_slug' }]
    expect(getStoreBuilderDestinations([site], business, metadata)[0].url).toBe('https://market.example/locations/north-kitchen')
    expect(getStoreBuilderDestinations([{ ...site, business_url_template: '/:business_slug' }], { ...business, slug: 'order' })[0].url).toBe('https://market.example/store/order')
  })

  it('uses the owner contract for published destinations only and falls back when it is empty or fails', async () => {
    const request = vi.fn()
      .mockResolvedValueOnce([
        { ...site, scope: 'single_store', url: 'https://owner.example/', temporal_url: 'https://ignored.example/' },
        { ...site, id: 2, scope: 'marketplace', published: false },
        { ...site, id: 3, scope: 'marketplace', product_type: 'dashboard' },
        { ...site, id: 4, scope: 'single_store', url: null, temporal_url: 'https://ignored.example/' }
      ])
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new Error('404'))
      .mockRejectedValueOnce(new Error('500'))
      .mockResolvedValueOnce({ unexpected: [] })
    const catalog = await readOwnerBuilderSites(request, business.id)
    expect(request).toHaveBeenCalledWith('/business/12/builder_sites')
    expect(catalog.status).toBe('ready')
    expect(getStoreBuilderDestinations(catalog.sites, business)).toMatchObject([
      { id: 1, url: 'https://owner.example/', temporal_url: 'https://ignored.example/' },
      { id: 4, url: null, previewUnavailable: true, temporal_url: 'https://ignored.example/' }
    ])
    await expect(readOwnerBuilderSites(request, business.id)).resolves.toEqual({ status: 'unavailable', sites: [] })
    for (let attempt = 0; attempt < 3; attempt++) {
      await expect(readOwnerBuilderSites(request, business.id)).resolves.toEqual({ status: 'unavailable', sites: [] })
    }
  })
})
