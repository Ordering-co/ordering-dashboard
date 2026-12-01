import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, waitFor } from '@testing-library/react'

const api = vi.hoisted(() => ({
  listBuilderSitePages: vi.fn(),
  getBuilderSitePage: vi.fn(),
  createBuilderSitePage: vi.fn(),
  updateBuilderSitePage: vi.fn(),
  deleteBuilderSitePage: vi.fn(),
  getBuilderThemeSchema: vi.fn(),
  updateBuilderProduct: vi.fn()
}))

vi.mock('../../../contexts/ApiContext', () => ({
  useApi: () => [{ root: 'http://api/v400/en/development', appInternalName: 'dashboard' }]
}))
vi.mock('../../../contexts/SessionContext', () => ({ useSession: () => [{ token: 'tok' }] }))
vi.mock('../builderApi', async () => {
  const actual = await vi.importActual('../builderApi')
  const mocked = Object.fromEntries(Object.keys(api).map(name => [name, (...args) => api[name](...args)]))
  return { ...actual, ...mocked }
})

import { BuilderSitePages } from '../BuilderSitePages'
import { BuilderSiteNavigation } from '../BuilderSiteNavigation'

const ok = (result) => ({ error: false, status: 200, result, errorCodes: [] })
const refused = (errorCodes, extra = {}) => ({ error: true, status: 400, result: undefined, errorCodes, ...extra })

const renderController = (Controller, props) => {
  const ui = { current: null }
  const UIComponent = (uiProps) => { ui.current = uiProps; return null }
  render(<Controller UIComponent={UIComponent} {...props} />)
  return ui
}

describe('BuilderSitePages controller', () => {
  beforeEach(() => Object.values(api).forEach(fn => fn.mockReset()))

  it('loads the pages of the site and keeps the list in step with the writes', async () => {
    api.listBuilderSitePages.mockResolvedValue(ok([{ id: 1, slug: 'our-story' }]))
    const ui = renderController(BuilderSitePages, { siteId: 45 })
    await waitFor(() => expect(ui.current.pagesState.loading).toBe(false))
    expect(api.listBuilderSitePages).toHaveBeenCalledWith(expect.anything(), 'tok', 45)
    expect(ui.current.pagesState.pages).toEqual([{ id: 1, slug: 'our-story' }])

    api.createBuilderSitePage.mockResolvedValue(ok({ id: 2, slug: 'contact' }))
    let answer
    await act(async () => { answer = await ui.current.createPage({ slug: 'contact' }) })
    expect(api.createBuilderSitePage).toHaveBeenCalledWith(expect.anything(), 'tok', 45, { slug: 'contact' })
    expect(answer).toEqual({ ok: true, errorCodes: [], page: { id: 2, slug: 'contact' } })
    expect(ui.current.pagesState.pages.map(page => page.id)).toEqual([1, 2])

    api.updateBuilderSitePage.mockResolvedValue(ok({ id: 1, slug: 'our-story', enabled: false }))
    await act(async () => { await ui.current.updatePage(1, { enabled: false }) })
    expect(api.updateBuilderSitePage).toHaveBeenCalledWith(expect.anything(), 'tok', 45, 1, { enabled: false })
    expect(ui.current.pagesState.pages[0].enabled).toBe(false)

    api.deleteBuilderSitePage.mockResolvedValue(ok(null))
    await act(async () => { await ui.current.deletePage(2) })
    expect(ui.current.pagesState.pages.map(page => page.id)).toEqual([1])
  })

  it('hands the API’s codes back and leaves the list as it was when a write is refused', async () => {
    api.listBuilderSitePages.mockResolvedValue(ok([{ id: 1, slug: 'our-story' }]))
    const ui = renderController(BuilderSitePages, { siteId: 45 })
    await waitFor(() => expect(ui.current.pagesState.loading).toBe(false))
    api.createBuilderSitePage.mockResolvedValue(refused(['slug.unique']))
    let answer
    await act(async () => { answer = await ui.current.createPage({ slug: 'our-story' }) })
    expect(answer).toEqual({ ok: false, errorCodes: ['slug.unique'], page: null })
    expect(ui.current.pagesState.pages).toHaveLength(1)
  })

  it('flags a list that doesn’t load', async () => {
    api.listBuilderSitePages.mockResolvedValue({ error: true, status: 404, errorCodes: ['site.not_found'] })
    const ui = renderController(BuilderSitePages, { siteId: 45 })
    await waitFor(() => expect(ui.current.pagesState.error).toBe(true))
    expect(ui.current.pagesState.loading).toBe(false)
  })
})

describe('BuilderSiteNavigation controller', () => {
  const product = { id: 45, name: 'Burger Town website', settings: { experience: 'full_website' } }

  beforeEach(() => {
    Object.values(api).forEach(fn => fn.mockReset())
    api.listBuilderSitePages.mockResolvedValue(ok([{ id: 1, slug: 'our-story', name: 'Our story' }]))
    api.getBuilderThemeSchema.mockResolvedValue(ok({ schema: { pages: {} }, format: {} }))
  })

  it('reads the pages and the schema it can link to', async () => {
    const ui = renderController(BuilderSiteNavigation, { product })
    await waitFor(() => expect(ui.current.schemaState.loading).toBe(false))
    expect(api.getBuilderThemeSchema).toHaveBeenCalledWith(expect.anything(), 'tok', 45)
    expect(ui.current.pagesState.pages).toEqual([{ id: 1, slug: 'our-story', name: 'Our story' }])
    expect(ui.current.schemaState.schema).toEqual({ pages: {} })
  })

  it('saves settings.navigation with the product’s name, and hands the product back', async () => {
    const onProductChange = vi.fn()
    const ui = renderController(BuilderSiteNavigation, { product, onProductChange })
    await waitFor(() => expect(ui.current.schemaState.loading).toBe(false))
    const navigation = { header: [{ type: 'order', target: '/order', order: 0, labels: { en: 'Menu' } }], footer: [] }
    api.updateBuilderProduct.mockResolvedValue(ok({ ...product, settings: { ...product.settings, navigation }, apps: [] }))
    let answer
    await act(async () => { answer = await ui.current.saveNavigation(navigation) })
    expect(api.updateBuilderProduct).toHaveBeenCalledWith(expect.anything(), 'tok', 45, { name: 'Burger Town website', settings: { navigation } })
    expect(answer).toEqual({ ok: true, errorCodes: [], errors: [] })
    expect(onProductChange).toHaveBeenCalledWith({ ...product, settings: { ...product.settings, navigation } })
  })

  it('sends null to take the default back', async () => {
    const ui = renderController(BuilderSiteNavigation, { product })
    await waitFor(() => expect(ui.current.schemaState.loading).toBe(false))
    api.updateBuilderProduct.mockResolvedValue(ok({ ...product, apps: [] }))
    await act(async () => { await ui.current.saveNavigation(null) })
    expect(api.updateBuilderProduct).toHaveBeenCalledWith(expect.anything(), 'tok', 45, { name: 'Burger Town website', settings: { navigation: null } })
  })

  it('answers settings.invalid with its errors by path', async () => {
    const onProductChange = vi.fn()
    const ui = renderController(BuilderSiteNavigation, { product, onProductChange })
    await waitFor(() => expect(ui.current.schemaState.loading).toBe(false))
    const errors = [{ path: 'site.navigation', code: 'navigation.invalid' }]
    api.updateBuilderProduct.mockResolvedValue(refused(['settings.invalid'], { errors }))
    let answer
    await act(async () => { answer = await ui.current.saveNavigation({ header: [], footer: [] }) })
    expect(answer).toEqual({ ok: false, errorCodes: ['settings.invalid'], errors })
    expect(onProductChange).not.toHaveBeenCalled()
  })
})
