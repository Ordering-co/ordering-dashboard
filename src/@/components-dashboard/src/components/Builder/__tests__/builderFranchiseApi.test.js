import { afterEach, describe, expect, it, vi } from 'vitest'

import { getBuilderFranchiseMatching, getBuilderFranchiseStoreCount, uploadBuilderProductImage } from '../builderApi'

const ordering = { root: 'http://localhost:8080/v400/en/development', appInternalName: 'dashboard' }

const respond = (body, { ok = true, status = 200 } = {}) => {
  global.fetch = vi.fn(async () => ({ ok, status, json: async () => body }))
}

const lastCall = () => {
  const [url, options] = global.fetch.mock.calls.at(-1)
  return { url: new URL(url), options }
}

describe('builderApi franchise websites', () => {
  const originalFetch = global.fetch
  afterEach(() => { global.fetch = originalFetch })

  it('uploads the image of a website setting to the product, as multipart with the setting’s path', async () => {
    respond({ result: { url: 'https://cdn.test/logo.png' } })
    const file = new File(['x'], 'logo.png', { type: 'image/png' })
    const answer = await uploadBuilderProductImage(ordering, 'tok', 45, 'site.brand.logo', file)
    const { url, options } = lastCall()
    expect(options.method).toBe('POST')
    expect(url.pathname).toBe('/v400/en/development/dashboard/builder/products/45/images')
    expect(options.body).toBeInstanceOf(FormData)
    expect(options.body.get('key')).toBe('site.brand.logo')
    expect(options.body.get('file')).toBe(file)
    // the browser sets the content type with its boundary
    expect(options.headers).toEqual({ Authorization: 'Bearer tok' })
    expect(answer).toMatchObject({ error: false, status: 200, result: { url: 'https://cdn.test/logo.png' } })
  })

  it('keeps the limit a refused image broke, as the theme’s upload does', async () => {
    respond({ error: true, error_codes: ['file.invalid_type'], formats: ['jpg', 'png'], result: ['x'] }, { ok: false, status: 400 })
    expect(await uploadBuilderProductImage(ordering, 'tok', 45, 'site.brand.cover', new File(['x'], 'cover.gif'))).toMatchObject({ error: true, errorCodes: ['file.invalid_type'], formats: ['jpg', 'png'] })
    respond({ error: true, error_codes: ['file.too_large'], max_bytes: 600000, result: ['x'] }, { ok: false, status: 400 })
    expect(await uploadBuilderProductImage(ordering, 'tok', 45, 'site.brand.cover', new File(['x'], 'cover.png'))).toMatchObject({ maxBytes: 600000 })
  })

  it('counts a franchise’s enabled stores with a page of one, and reads the total of its pagination', async () => {
    respond({ error: false, result: [{ id: 7 }], pagination: { current_page: 1, page_size: 1, total_pages: 49, total: 49 } })
    expect(await getBuilderFranchiseStoreCount(ordering, 'tok', 3)).toEqual({ error: false, total: 49 })
    const { url } = lastCall()
    expect(url.pathname).toBe('/v400/en/development/dashboard/businesses')
    expect(url.searchParams.get('page')).toBe('1')
    expect(url.searchParams.get('page_size')).toBe('1')
    expect(JSON.parse(url.searchParams.get('where')).conditions).toContainEqual({ attribute: 'franchise_id', value: 3 })
    respond({ error: false, result: [], pagination: { current_page: 1, page_size: 1, total_pages: 0, total: 0 } })
    expect(await getBuilderFranchiseStoreCount(ordering, 'tok', 3)).toEqual({ error: false, total: 0 })
  })

  describe('getBuilderFranchiseMatching', () => {
    // The franchise by its path, the audit by `catalog-keys`
    const serve = (franchise, audit = { error: false, result: [], pagination: { total: 0 } }, { franchiseOk = true } = {}) => {
      global.fetch = vi.fn(async (url) => String(url).includes('/catalog-keys')
        ? { ok: true, status: 200, json: async () => audit }
        : { ok: franchiseOk, status: franchiseOk ? 200 : 500, json: async () => franchise })
    }
    const urls = () => global.fetch.mock.calls.map(([url]) => new URL(url))

    it('says a shared menu has nothing to audit, and asks only for the franchise', async () => {
      serve({ error: false, result: { id: 3, product_matching: 'shared_menu' } })
      expect(await getBuilderFranchiseMatching(ordering, 'tok', 3)).toEqual({ error: false, strategy: 'shared_menu', issues: null })
      expect(urls().map(url => url.pathname)).toEqual(['/v400/en/development/franchises/3'])
      expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer tok')
    })

    it('takes a franchise that names no strategy as a shared menu', async () => {
      serve({ error: false, result: { id: 3 } })
      expect(await getBuilderFranchiseMatching(ordering, 'tok', 3)).toMatchObject({ error: false, strategy: 'shared_menu' })
    })

    it('counts the items without a key or with a duplicate, with a page of one for the franchise’s strategy', async () => {
      serve({ error: false, result: { id: 3, product_matching: 'sku' } }, { error: false, result: [{ id: 1 }], pagination: { current_page: 1, page_size: 1, total: 38 } })
      expect(await getBuilderFranchiseMatching(ordering, 'tok', 3)).toEqual({ error: false, strategy: 'sku', issues: 38 })
      const audit = urls()[1]
      expect(audit.pathname).toBe('/v400/en/development/franchises/3/catalog-keys')
      expect(Object.fromEntries(audit.searchParams)).toEqual({ status: 'issues', strategy: 'sku', page: '1', page_size: '1' })
    })

    it('says it is unknown when the franchise or the audit can’t be read, or the strategy is not one the API has', async () => {
      serve({ error: true, result: ['x'] }, undefined, { franchiseOk: false })
      expect(await getBuilderFranchiseMatching(ordering, 'tok', 3)).toEqual({ error: true, strategy: null, issues: null })
      serve({ error: false, result: { product_matching: 'by_name' } })
      expect(await getBuilderFranchiseMatching(ordering, 'tok', 3)).toEqual({ error: true, strategy: null, issues: null })
      serve({ error: false, result: { product_matching: 'franchise_key' } }, { error: true, result: ['no'] })
      expect(await getBuilderFranchiseMatching(ordering, 'tok', 3)).toEqual({ error: true, strategy: null, issues: null })
      serve({ error: false, result: { product_matching: 'franchise_key' } }, { error: false, result: [] })
      expect(await getBuilderFranchiseMatching(ordering, 'tok', 3)).toEqual({ error: true, strategy: null, issues: null })
    })
  })

  it('says the count is unknown when the list fails or has no total', async () => {
    respond({ error: true, result: ['x'] }, { ok: false, status: 500 })
    expect(await getBuilderFranchiseStoreCount(ordering, 'tok', 3)).toEqual({ error: true, total: null })
    respond({ error: false, result: [{ id: 7 }] })
    expect(await getBuilderFranchiseStoreCount(ordering, 'tok', 3)).toEqual({ error: true, total: null })
  })
})
