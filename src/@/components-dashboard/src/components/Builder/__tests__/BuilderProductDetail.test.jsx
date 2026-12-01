import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, waitFor } from '@testing-library/react'

const api = vi.hoisted(() => ({
  getBuilderProduct: vi.fn(),
  getBuilderThemeSchema: vi.fn(),
  updateBuilderProductStatus: vi.fn()
}))

vi.mock('../../../contexts/ApiContext', () => ({ useApi: () => [{ root: 'http://api/v400/en/development' }] }))
vi.mock('../../../contexts/SessionContext', () => ({ useSession: () => [{ token: 'tok' }] }))
vi.mock('../builderApi', async () => {
  const actual = await vi.importActual('../builderApi')
  return {
    ...actual,
    getBuilderProduct: (...args) => api.getBuilderProduct(...args),
    getBuilderThemeSchema: (...args) => api.getBuilderThemeSchema(...args),
    updateBuilderProductStatus: (...args) => api.updateBuilderProductStatus(...args)
  }
})

import { BuilderProductDetail } from '../BuilderProductDetail'

const ok = (result) => ({ error: false, status: 200, result, errorCodes: [] })
const fail = (status, errorCodes) => ({ error: true, status, result: ['x'], errorCodes })
const product = { id: 41, name: 'Repartidores', product_status: 'draft', apps: [{ id: 310 }] }

const renderController = async () => {
  const ui = { current: null }
  const UIComponent = (props) => { ui.current = props; return null }
  render(<BuilderProductDetail UIComponent={UIComponent} productId='41' />)
  await waitFor(() => expect(ui.current.productState.loading).toBe(false))
  return ui
}

describe('BuilderProductDetail controller', () => {
  beforeEach(() => {
    api.getBuilderProduct.mockReset().mockResolvedValue(ok(product))
    api.getBuilderThemeSchema.mockReset().mockResolvedValue(ok({ schema: { site: {} } }))
    api.updateBuilderProductStatus.mockReset()
  })

  it('changes the status and keeps the app, without the activation checks', async () => {
    api.updateBuilderProductStatus.mockResolvedValueOnce(ok({ id: 41, name: 'Repartidores', product_status: 'active', checks: [{ app_id: 310, errors: 0, warnings: 2 }] }))
    const ui = await renderController()
    let result
    await act(async () => { result = await ui.current.changeStatus('active') })
    expect(api.updateBuilderProductStatus).toHaveBeenCalledWith(expect.anything(), 'tok', '41', 'active')
    expect(result).toEqual({ product: { ...product, product_status: 'active' }, errorKind: null, checks: null })
    expect(ui.current.productState.product).toEqual({ ...product, product_status: 'active' })
    expect(ui.current.statusState).toEqual({ loading: false, nextStatus: null })
  })

  it('reports a website with its own domain that can’t leave active, and reads its domain again', async () => {
    const web = { id: 41, name: 'Burger Town', kind: 'web', product_status: 'active', domain: null, apps: [] }
    api.getBuilderProduct.mockReset()
      .mockResolvedValueOnce(ok(web))
      .mockResolvedValueOnce(ok({ ...web, domain: 'shop.burgertown.com' }))
    api.updateBuilderProductStatus.mockResolvedValueOnce(fail(400, ['product.domain_configured']))
    const ui = await renderController()
    let result
    await act(async () => { result = await ui.current.changeStatus('draft') })
    expect(result).toEqual({ product: null, errorKind: 'domain_configured', checks: null })
    await waitFor(() => expect(ui.current.productState.product.domain).toBe('shop.burgertown.com'))
    expect(ui.current.productState.errorKind).toBeNull()
    expect(api.getBuilderProduct).toHaveBeenCalledTimes(2)
  })

  it('keeps the page and reports a plain failure', async () => {
    api.updateBuilderProductStatus.mockResolvedValueOnce(fail(400, ['product_status.in']))
    const ui = await renderController()
    let result
    await act(async () => { result = await ui.current.changeStatus('archived') })
    expect(result).toEqual({ product: null, errorKind: 'error', checks: null })
    expect(ui.current.productState.product).toEqual(product)
  })

  it.each([
    [404, ['product.not_found'], 'not_found'],
    [403, ['builder.disabled'], 'disabled']
  ])('replaces the page when the change answers %s', async (status, codes, kind) => {
    api.updateBuilderProductStatus.mockResolvedValueOnce(fail(status, codes))
    const ui = await renderController()
    await act(async () => { await ui.current.changeStatus('active') })
    expect(ui.current.productState).toEqual({ loading: false, product: null, errorKind: kind })
  })

  // the Modals tab shows only for a website whose schema has site.modals
  it('tells the UI a website’s schema has modals, and not when it has none, or can’t be read, or it is no website', async () => {
    const web = { id: 41, name: 'Burger Town', kind: 'web', product_type: 'marketplace_website', product_status: 'draft', apps: [] }
    api.getBuilderProduct.mockResolvedValue(ok(web))
    api.getBuilderThemeSchema.mockResolvedValueOnce(ok({ schema: { site: { modals: { m1: {} } } } }))
    let ui = await renderController()
    await waitFor(() => expect(ui.current.siteHasModals).toBe(true))
    expect(api.getBuilderThemeSchema).toHaveBeenCalledWith(expect.anything(), 'tok', 41)

    cleanup()
    ui = await renderController()
    await waitFor(() => expect(api.getBuilderThemeSchema).toHaveBeenCalledTimes(2))
    expect(ui.current.siteHasModals).toBe(false)

    cleanup()
    api.getBuilderThemeSchema.mockResolvedValueOnce(fail(500, []))
    ui = await renderController()
    await waitFor(() => expect(api.getBuilderThemeSchema).toHaveBeenCalledTimes(3))
    expect(ui.current.siteHasModals).toBe(false)

    cleanup()
    api.getBuilderThemeSchema.mockClear()
    api.getBuilderProduct.mockResolvedValue(ok({ ...web, kind: 'app', product_type: 'marketplace_app' }))
    ui = await renderController()
    expect(api.getBuilderThemeSchema).not.toHaveBeenCalled()
    expect(ui.current.siteHasModals).toBe(false)
  })
})
