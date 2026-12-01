import { afterEach, describe, expect, it, vi } from 'vitest'
import { readBuilderSiteShareImage, readBuilderThumbnailTheme } from '../builderSiteShareImage'

const api = { root: 'https://api.example.test' }
const product = { id: 14, code: 'site-14', product_type: 'marketplace_website', published: true, url: 'https://site.test/' }
const image = name => `https://images.test/${name}.jpg`
const resultOf = (result, extra) => new Response(JSON.stringify({ result, error: false, ...extra }))
const setFetch = (...answers) => {
  const fetch = vi.fn()
  for (const answer of answers) fetch.mockResolvedValueOnce(resultOf(...answer))
  vi.stubGlobal('fetch', fetch)
  return fetch
}
const theme = (settings = {}, images = {}) => ({ values: { site: { experience: 'full_website', ...settings }, images } })
afterEach(() => vi.unstubAllGlobals())

describe('Builder site share images', () => {
  it('uses the public published values and metadata without sending a dashboard token', async () => {
    const values = { images: { home_hero: image('published') } }
    const metadata = { id: 14, social_share: image('shared') }
    const fetch = setFetch([{ site: metadata, theme: { values } }])
    await expect(readBuilderThumbnailTheme(api, 'secret', product)).resolves.toEqual({ values, metadata })
    const [url, options] = fetch.mock.calls[0]
    expect(new URL(url).pathname).toBe('/frontends/first_load')
    expect(options.headers).toEqual({ 'X-App-X': product.code })
  })

  it('uses the saved draft values when the website itself is a draft', async () => {
    const draft = { images: { home_hero: image('draft') } }
    const fetch = setFetch([[{ id: 5, active: true }]], [{ values: {}, resolved: {}, draft_values: draft }])
    await expect(readBuilderThumbnailTheme(api, 'token', { ...product, published: false })).resolves.toEqual({ values: draft })
    expect(fetch.mock.calls[0][0]).toContain('/dashboard/builder/products/14/themes')
  })

  it('uses saved published values when the public endpoint cannot identify the site and the editor has a draft', async () => {
    const saved = { images: { home_hero: image('published') } }
    setFetch([{ site: { id: 88 } }], [[{ id: 5, active: true }]], [{
      values: saved, resolved: { images: { home_hero: image('draft') } }, has_draft: true
    }])
    await expect(readBuilderThumbnailTheme(api, 'token', product)).resolves.toEqual({ values: saved })
  })

  it('prefers a site’s explicit share image over every other source', async () => {
    const fetch = setFetch()
    await expect(readBuilderSiteShareImage(api, { ...product, business_id: 7 }, {
      ...theme({ mode: 'single_store' }), metadata: { social_share: image('social'), header: image('header') }
    })).resolves.toBe(image('social'))
    expect(fetch).not.toHaveBeenCalled()
  })

  it('uses the storefront header for a full one-store website, without reading products', async () => {
    const fetch = setFetch([{ id: 7, header: image('store-header'), logo: image('store-logo') }])
    await expect(readBuilderSiteShareImage(api, { ...product, business_id: 7 }, theme({ mode: 'single_store' }))).resolves.toBe(image('store-header'))
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('skips placeholder headers and picks a lead dish from one public read of featured products', async () => {
    const fetch = setFetch(
      [{ id: 7, header: '/default-logo.png', logo: image('store-logo') }],
      [[
        { id: 1, featured: true, price: 1, images: image('side') },
        { id: 2, featured: true, price: 1, images: null },
        { id: 3, featured: true, price: 20, images: image('main') },
        { id: 4, featured: true, price: 30, images: image('dinner') },
        { id: 5, featured: false, price: 90, images: image('other') }
      ]])
    await expect(readBuilderSiteShareImage(api, { ...product, business_id: 7 }, theme({ mode: 'single_store' }))).resolves.toBe(image('main'))
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch.mock.calls[1][0]).toContain('/business/7/products?')
  })

  it('uses only the confirmed main franchise store, including when it is on a later page', async () => {
    const fetch = setFetch(
      [[{ id: 31, header: image('wrong-branch') }], { pagination: { total_pages: 2 } }],
      [[{ id: 32, header: image('main-branch') }], { pagination: { total_pages: 2 } }]
    )
    const site = { ...product, franchise_id: 7 }
    await expect(readBuilderSiteShareImage(api, site, theme({ mode: 'franchise', main_store: 32 }))).resolves.toBe(image('main-branch'))
    expect(fetch).toHaveBeenCalledTimes(2)
    setFetch([[{ id: 31, header: image('wrong-branch') }]])
    await expect(readBuilderSiteShareImage(api, site, theme({ mode: 'franchise', main_store: 32, header: '/site-header.jpg' }))).resolves.toBe('https://site.test/site-header.jpg')
  })

  it('uses the first franchise store when none is configured and starts at site images for online ordering only', async () => {
    const fetch = setFetch([[{ id: 31, header: image('first') }]])
    const site = { ...product, franchise_id: 7 }
    await expect(readBuilderSiteShareImage(api, site, theme({ mode: 'franchise' }))).resolves.toBe(image('first'))
    await expect(readBuilderSiteShareImage(api, site, theme({
      mode: 'franchise', experience: 'online_ordering', logo: image('site-logo')
    }))).resolves.toBe(image('site-logo'))
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('uses the marketplace hero, then site images, then a theme placeholder, or null for the brand fallback', async () => {
    await expect(readBuilderSiteShareImage(api, product, theme({ header: image('site') }, { home_hero: image('hero') }))).resolves.toBe(image('hero'))
    await expect(readBuilderSiteShareImage(api, product, theme({ header: image('site') }, { home_hero: 'data:ignored' }))).resolves.toBe(image('site'))
    await expect(readBuilderSiteShareImage(api, product, theme({}, { placeholder: { business_header: image('placeholder') } }))).resolves.toBe(image('placeholder'))
    await expect(readBuilderSiteShareImage(api, product, theme({ logo: '/og-default.png' }))).resolves.toBeNull()
  })
})
