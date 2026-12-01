import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, waitFor } from '@testing-library/react'

const api = vi.hoisted(() => ({
  getBuilderProduct: vi.fn(),
  listBuilderProducts: vi.fn(),
  updateBuilderProduct: vi.fn()
}))

vi.mock('../../../contexts/ApiContext', () => ({ useApi: () => [{ root: 'http://api/v400/en/development', appInternalName: 'dashboard' }] }))
vi.mock('../../../contexts/SessionContext', () => ({ useSession: () => [{ token: 'tok' }] }))
vi.mock('../builderApi', async () => {
  const actual = await vi.importActual('../builderApi')
  return {
    ...actual,
    getBuilderProduct: (...args) => api.getBuilderProduct(...args),
    listBuilderProducts: (...args) => api.listBuilderProducts(...args),
    updateBuilderProduct: (...args) => api.updateBuilderProduct(...args)
  }
})

import { BuilderProductDetail } from '../BuilderProductDetail'

const ok = (result, extra = {}) => ({ error: false, status: 200, result, errorCodes: [], ...extra })
const fail = (status, errorCodes) => ({ error: true, status, result: ['x'], errorCodes })
const product = { id: 41, name: 'Marketplace App', product_status: 'archived', web_site_id: null, apps: [{ id: 310 }] }

const renderController = async () => {
  const ui = { current: null }
  const UIComponent = (props) => { ui.current = props; return null }
  render(<BuilderProductDetail UIComponent={UIComponent} productId='41' />)
  await waitFor(() => expect(ui.current.productState.loading).toBe(false))
  return ui
}

describe('updateBuilderProduct · web_site_id', () => {
  let fetchMock
  beforeEach(() => {
    fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ error: false, result: {} }) }))
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => vi.unstubAllGlobals())

  const body = () => JSON.parse(fetchMock.mock.calls[0][1].body)
  const ordering = { root: 'http://api', appInternalName: 'dashboard' }
  const realUpdateBuilderProduct = async (...args) => {
    const actual = await vi.importActual('../builderApi')
    return actual.updateBuilderProduct(...args)
  }

  it('omits web_site_id when it is not given', async () => {
    await realUpdateBuilderProduct(ordering, 'tok', 41, { name: 'A', businessId: 3 })
    expect(body()).toEqual({ name: 'A', business_id: 3 })
  })

  it('sends a number', async () => {
    await realUpdateBuilderProduct(ordering, 'tok', 41, { name: 'A', webSiteId: 12 })
    expect(fetchMock.mock.calls[0][0]).toBe('http://api/dashboard/builder/products/41')
    expect(fetchMock.mock.calls[0][1].method).toBe('PUT')
    expect(body()).toEqual({ name: 'A', web_site_id: 12 })
  })

  it('sends null to unlink', async () => {
    await realUpdateBuilderProduct(ordering, 'tok', 41, { name: 'A', webSiteId: null })
    expect(body()).toEqual({ name: 'A', web_site_id: null })
  })
})

describe('BuilderProductDetail controller · linked website', () => {
  beforeEach(() => {
    api.getBuilderProduct.mockReset().mockResolvedValue(ok(product))
    api.listBuilderProducts.mockReset()
    api.updateBuilderProduct.mockReset()
  })

  it('loads the storefront websites of the project, page after page, only when asked', async () => {
    api.listBuilderProducts
      .mockResolvedValueOnce(ok([{ id: 1, name: 'Shop', product_type: 'marketplace_website' }], { pagination: { total_pages: 2 } }))
      .mockResolvedValueOnce(ok([{ id: 2, name: 'Franchise', product_type: 'franchise_website' }, { id: 3, name: 'Panel', product_type: 'dashboard' }], { pagination: { total_pages: 2 } }))
    const ui = await renderController()
    expect(api.listBuilderProducts).not.toHaveBeenCalled()
    await act(async () => { await ui.current.loadWebsites() })
    expect(api.listBuilderProducts).toHaveBeenCalledTimes(2)
    expect(api.listBuilderProducts.mock.calls[0][2]).toEqual({
      page: 1,
      pageSize: 50,
      productTypes: ['marketplace_website', 'franchise_website']
    })
    expect(ui.current.websitesState.sites.map(site => site.id)).toEqual([1, 2])
    expect(ui.current.websitesState.loaded).toBe(true)
  })

  it('reports a failed load without breaking the page', async () => {
    api.listBuilderProducts.mockResolvedValueOnce(fail(500, []))
    const ui = await renderController()
    await act(async () => { await ui.current.loadWebsites() })
    expect(ui.current.websitesState.error).toBe(true)
    expect(ui.current.productState.product).toEqual(product)
  })

  it('saving the link sends the name and web_site_id and updates the product', async () => {
    api.updateBuilderProduct.mockResolvedValueOnce(ok({ id: 41, name: 'Marketplace App', web_site_id: 12 }))
    const ui = await renderController()
    let result
    await act(async () => { result = await ui.current.linkWebsite(12) })
    expect(api.updateBuilderProduct).toHaveBeenCalledWith(expect.anything(), 'tok', '41', { name: 'Marketplace App', webSiteId: 12 })
    expect(result).toEqual({ ok: true, errorCodes: [] })
    expect(ui.current.productState.product.web_site_id).toBe(12)
    expect(ui.current.productState.product.apps).toEqual(product.apps)
  })

  it('unlinking stores null even when the answer leaves the field out', async () => {
    api.getBuilderProduct.mockResolvedValue(ok({ ...product, web_site_id: 12 }))
    api.updateBuilderProduct.mockResolvedValueOnce(ok({ id: 41, name: 'Marketplace App' }))
    const ui = await renderController()
    await act(async () => { await ui.current.linkWebsite(null) })
    expect(api.updateBuilderProduct.mock.calls[0][3]).toEqual({ name: 'Marketplace App', webSiteId: null })
    expect(ui.current.productState.product.web_site_id).toBeNull()
  })

  it('returns the refusal codes and keeps the product', async () => {
    api.updateBuilderProduct.mockResolvedValueOnce(fail(400, ['web_site.not_web']))
    const ui = await renderController()
    let result
    await act(async () => { result = await ui.current.linkWebsite(5) })
    expect(result).toEqual({ ok: false, errorCodes: ['web_site.not_web'] })
    expect(ui.current.productState.product.web_site_id).toBeNull()
  })
})
