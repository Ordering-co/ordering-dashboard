import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, waitFor } from '@testing-library/react'

const api = vi.hoisted(() => ({
  updateBuilderProduct: vi.fn(),
  getBuilderThemeSchema: vi.fn(),
  listBuilderScopeBusinesses: vi.fn(),
  listBuilderScopeFranchises: vi.fn(),
  getBuilderScopeBusiness: vi.fn(),
  getBuilderScopeFranchise: vi.fn(),
  getBuilderFranchiseStoreCount: vi.fn(),
  uploadBuilderProductImage: vi.fn()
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

import { BuilderSiteSettings } from '../BuilderSiteSettings'

const ok = (result, pagination) => ({ error: false, status: 200, result, errorCodes: [], pagination })
const page = (rows, current, totalPages, total) => ok(rows, { current_page: current, page_size: 20, total_pages: totalPages, total })
const deferred = () => {
  let resolve
  const promise = new Promise(_resolve => { resolve = _resolve })
  return { promise, resolve }
}
const product = { id: 45, name: 'Burger Town', business_id: null, franchise_id: null, settings: { name: 'Burger Town', description: 'Best burgers', tracking_only: false } }

const renderSettings = (props = {}) => {
  const ui = { current: null }
  const UIComponent = (uiProps) => { ui.current = uiProps; return null }
  const onProductChange = vi.fn()
  render(<BuilderSiteSettings UIComponent={UIComponent} productId={45} product={product} onProductChange={onProductChange} {...props} />)
  return { ui, onProductChange }
}

describe('BuilderSiteSettings controller', () => {
  beforeEach(() => {
    Object.values(api).forEach(fn => fn.mockReset())
    // The schema stays loading unless a test needs it
    api.getBuilderThemeSchema.mockReturnValue(new Promise(() => {}))
    // So is a picked store or franchise read by its id
    api.getBuilderScopeBusiness.mockReturnValue(new Promise(() => {}))
    api.getBuilderScopeFranchise.mockReturnValue(new Promise(() => {}))
    // The franchise's number of stores is unknown unless a test says it
    api.getBuilderFranchiseStoreCount.mockResolvedValue({ error: true, total: null })
    global.fetch = vi.fn()
  })

  it('loads the website’s schema, and reads the product’s settings under site and its scope', async () => {
    api.getBuilderThemeSchema.mockResolvedValue(ok({ schema: { editor: { sections: [] } }, format: { fonts: {} } }))
    const { ui } = renderSettings({ product: { ...product, business_id: 7 } })
    await waitFor(() => expect(ui.current.schemaState.loading).toBe(false))
    expect(api.getBuilderThemeSchema).toHaveBeenCalledWith(expect.anything(), 'tok', 45)
    expect(ui.current.schemaState.schema).toEqual({ editor: { sections: [] } })
    expect(ui.current.current).toEqual({ site: product.settings })
    expect(ui.current.scope).toEqual({ mode: 'single_store', businessId: 7, franchiseId: null })
    expect(ui.current.hasEdits).toBe(false)
  })

  it('keeps changes until saved, and drops one that goes back to what is saved', () => {
    const { ui } = renderSettings()
    act(() => ui.current.setValue(['site', 'name'], 'Burger Town Online'))
    expect(ui.current.edits).toEqual({ site: { name: 'Burger Town Online' } })
    act(() => ui.current.setValue(['site', 'name'], 'Burger Town'))
    expect(ui.current.edits).toEqual({})
    act(() => ui.current.setScope({ franchiseId: 3 }))
    expect(ui.current.scope).toEqual({ mode: 'franchise', businessId: null, franchiseId: 3 })
    act(() => ui.current.setScope({}))
    expect(ui.current.scopeChanged).toBe(false)
  })

  it('saves the scope and the changed settings with the product’s name', async () => {
    api.updateBuilderProduct.mockResolvedValue(ok({ ...product, business_id: 7, settings: { ...product.settings, tracking_only: false }, apps: [] }))
    const { ui, onProductChange } = renderSettings()
    act(() => { ui.current.setScope({ businessId: 7 }); ui.current.setValue(['site', 'description'], null) })
    let answer
    await act(async () => { answer = await ui.current.save() })
    expect(answer.ok).toBe(true)
    expect(api.updateBuilderProduct).toHaveBeenCalledWith(expect.anything(), 'tok', 45, {
      name: 'Burger Town',
      businessId: 7,
      franchiseId: null,
      settings: { description: null }
    })
    expect(onProductChange).toHaveBeenCalledWith(expect.objectContaining({ business_id: 7 }))
    expect(onProductChange.mock.calls[0][0]).not.toHaveProperty('apps')
    expect(ui.current.hasEdits).toBe(false)
  })

  it('picks order tracking as a website type: no store or franchise, saved as tracking_only, never a setting of its own', async () => {
    api.updateBuilderProduct.mockResolvedValue(ok({ ...product, settings: { ...product.settings, tracking_only: true }, apps: [] }))
    const { ui } = renderSettings({ product: { ...product, business_id: 7 } })
    expect(ui.current.scope).toEqual({ mode: 'single_store', businessId: 7, franchiseId: null })
    // Picking Order tracking after a store was already picked drops it: no half state
    act(() => ui.current.setScopeMode('tracking'))
    expect(ui.current.scope).toEqual({ mode: 'tracking', businessId: null, franchiseId: null })
    expect(ui.current.scopeIncomplete).toBe(false)
    let answer
    await act(async () => { answer = await ui.current.save() })
    expect(answer.ok).toBe(true)
    expect(api.updateBuilderProduct).toHaveBeenCalledWith(expect.anything(), 'tok', 45, {
      name: 'Burger Town',
      businessId: null,
      franchiseId: null,
      settings: { tracking_only: true }
    })
  })

  it('discards and saves tracking without editing the saved experience', async () => {
    const saved = { ...product, settings: { ...product.settings, experience: 'full_website' } }
    api.updateBuilderProduct.mockResolvedValue(ok({ ...saved, settings: { ...saved.settings, tracking_only: true } }))
    const { ui } = renderSettings({ product: saved })
    act(() => ui.current.setScopeMode('tracking'))
    expect(ui.current.scope.mode).toBe('tracking')
    expect(ui.current.edits).toEqual({})
    act(() => ui.current.discard())
    expect(ui.current.scope.mode).toBe('marketplace')
    expect(ui.current.current.site.experience).toBe('full_website')
    act(() => ui.current.setScopeMode('tracking'))
    let answer
    await act(async () => { answer = await ui.current.save() })
    expect(answer.ok).toBe(true)
    expect(api.updateBuilderProduct).toHaveBeenCalledWith(expect.anything(), 'tok', 45, {
      name: 'Burger Town', businessId: null, franchiseId: null, settings: { tracking_only: true }
    })
    expect(ui.current.current.site.experience).toBe('full_website')
  })

  it('opens an existing tracking-only site on “Order tracking”, its saved store ignored, and brings it back for another type', async () => {
    const { ui } = renderSettings({ product: { ...product, business_id: 7, settings: { ...product.settings, tracking_only: true } } })
    expect(ui.current.scope).toEqual({ mode: 'tracking', businessId: null, franchiseId: null })
    expect(ui.current.hasEdits).toBe(false)
    // Choosing the type it already is changes nothing: never a payload with the saved store and tracking_only together
    act(() => ui.current.setScopeMode('tracking'))
    expect(ui.current.hasEdits).toBe(false)
    let answer
    await act(async () => { answer = await ui.current.save() })
    expect(answer).toEqual({ ok: true, errorCodes: [] })
    expect(api.updateBuilderProduct).not.toHaveBeenCalled()
    // The saved store (ignored while tracking_only) comes back when its type is picked
    act(() => ui.current.setScopeMode('single_store'))
    expect(ui.current.scope).toEqual({ mode: 'single_store', businessId: 7, franchiseId: null })
  })

  it('leaves another website type’s edits alone, never resending ids or tracking_only, when the type isn’t touched', async () => {
    api.updateBuilderProduct.mockResolvedValue(ok(product))
    const { ui } = renderSettings({ product: { ...product, business_id: 7, settings: { ...product.settings, tracking_only: true } } })
    act(() => ui.current.setValue(['site', 'description'], 'Updated'))
    await act(async () => { await ui.current.save() })
    expect(api.updateBuilderProduct).toHaveBeenCalledWith(expect.anything(), 'tok', 45, {
      name: 'Burger Town',
      settings: { description: 'Updated' }
    })
  })

  it('picking another type away from Order tracking sends tracking_only false with the picked id, never true with one', async () => {
    api.updateBuilderProduct.mockResolvedValue(ok(product))
    const { ui } = renderSettings({ product: { ...product, settings: { ...product.settings, tracking_only: true } } })
    act(() => { ui.current.setScopeMode('single_store'); ui.current.setScope({ mode: 'single_store', businessId: 9 }) })
    await act(async () => { await ui.current.save() })
    expect(api.updateBuilderProduct).toHaveBeenCalledWith(expect.anything(), 'tok', 45, {
      name: 'Burger Town',
      businessId: 9,
      franchiseId: null,
      settings: { tracking_only: false }
    })
  })

  it('sends no tracking_only, nor any settings, for a type change that neither enters nor leaves Order tracking', async () => {
    api.updateBuilderProduct.mockResolvedValue(ok(product))
    const { ui } = renderSettings()
    act(() => ui.current.setScope({ franchiseId: 3 }))
    await act(async () => { await ui.current.save() })
    expect(api.updateBuilderProduct).toHaveBeenCalledWith(expect.anything(), 'tok', 45, { name: 'Burger Town', businessId: null, franchiseId: 3 })
  })

  it('keeps the changes and marks each refused setting by its path', async () => {
    api.updateBuilderProduct.mockResolvedValue({ error: true, status: 422, result: ['x'], errorCodes: ['settings.invalid'], errors: [{ path: 'site.name', code: 'site.name.too_long' }] })
    const { ui } = renderSettings()
    act(() => ui.current.setValue(['site', 'name'], 'x'.repeat(300)))
    await act(async () => { await ui.current.save() })
    expect(ui.current.errorCodes).toEqual(['settings.invalid'])
    expect(ui.current.fieldErrors).toEqual({ 'site.name': 'site.name.too_long' })
    expect(ui.current.hasEdits).toBe(true)
    act(() => ui.current.setValue(['site', 'name'], 'Short'))
    expect(ui.current.fieldErrors).toEqual({})
  })

  it('loads the stores a page at a time, searched on the server, and the next page added', async () => {
    api.listBuilderScopeBusinesses
      .mockResolvedValueOnce(page([{ id: 7, name: 'Burger Town Centro', slug: 'centro' }, { id: 8, name: 'Burger Town Norte' }], 1, 2, 3))
      .mockResolvedValueOnce(page([{ id: 8, name: 'Burger Town Norte' }, { id: 9, name: 'Burger Town Sur' }], 2, 2, 3))
    const { ui } = renderSettings()
    await act(async () => { await ui.current.loadScopeOptions('stores') })
    expect(api.listBuilderScopeBusinesses).toHaveBeenLastCalledWith(expect.anything(), 'tok', { page: 1, pageSize: 20, search: '' })
    expect(ui.current.scopeOptions.stores).toMatchObject({ page: 1, totalPages: 2, total: 3, loaded: true, loading: false })
    // The same first page isn't asked again
    await act(async () => { await ui.current.loadScopeOptions('stores') })
    expect(api.listBuilderScopeBusinesses).toHaveBeenCalledTimes(1)
    await act(async () => { await ui.current.loadScopeOptions('stores', { more: true }) })
    expect(api.listBuilderScopeBusinesses).toHaveBeenLastCalledWith(expect.anything(), 'tok', { page: 2, pageSize: 20, search: '' })
    // A row already shown isn't repeated
    expect(ui.current.scopeOptions.stores.items.map(item => item.id)).toEqual([7, 8, 9])
    // The last page: nothing more to ask for
    await act(async () => { await ui.current.loadScopeOptions('stores', { more: true }) })
    expect(api.listBuilderScopeBusinesses).toHaveBeenCalledTimes(2)
    expect(api.listBuilderScopeFranchises).not.toHaveBeenCalled()

    api.listBuilderScopeBusinesses.mockResolvedValueOnce(page([{ id: 9, name: 'Burger Town Sur' }], 1, 1, 1))
    await act(async () => { await ui.current.loadScopeOptions('stores', { search: ' sur ' }) })
    expect(api.listBuilderScopeBusinesses).toHaveBeenLastCalledWith(expect.anything(), 'tok', { page: 1, pageSize: 20, search: 'sur' })
    expect(ui.current.scopeOptions.stores).toMatchObject({ search: 'sur', items: [{ id: 9, name: 'Burger Town Sur' }], page: 1, totalPages: 1 })
  })

  it('keeps the newest search when an older answer comes last', async () => {
    const first = deferred()
    api.listBuilderScopeFranchises
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce(page([{ id: 4, name: 'Pizza Group' }], 1, 1, 1))
    const { ui } = renderSettings()
    act(() => { ui.current.loadScopeOptions('franchises', { search: 'b' }) })
    await act(async () => { await ui.current.loadScopeOptions('franchises', { search: 'pi' }) })
    await act(async () => { first.resolve(page([{ id: 3, name: 'Burger Group' }], 1, 1, 1)) })
    expect(ui.current.scopeOptions.franchises).toMatchObject({ search: 'pi', items: [{ id: 4, name: 'Pizza Group' }] })
  })

  it('marks a list that can’t load, and loads it again when asked', async () => {
    api.listBuilderScopeBusinesses.mockResolvedValueOnce({ error: true, status: 500, result: ['x'], errorCodes: [] })
    const { ui } = renderSettings()
    await act(async () => { await ui.current.loadScopeOptions('stores') })
    expect(ui.current.scopeOptions.stores).toMatchObject({ error: true, loading: false })
    api.listBuilderScopeBusinesses.mockResolvedValueOnce(page([{ id: 7, name: 'Burger Town Centro' }], 1, 1, 1))
    await act(async () => { await ui.current.loadScopeOptions('stores', { force: true }) })
    expect(ui.current.scopeOptions.stores).toMatchObject({ error: false, loaded: true, items: [{ id: 7, name: 'Burger Town Centro' }] })
  })

  it('reads the picked store by its id when no loaded page has it', async () => {
    api.getBuilderScopeBusiness.mockResolvedValue(ok({ id: 70, name: 'Burger Town Airport', enabled: false }))
    const { ui } = renderSettings({ product: { ...product, business_id: 70 } })
    await waitFor(() => expect(ui.current.scopeSelection.item).toEqual({ id: 70, name: 'Burger Town Airport', enabled: false }))
    expect(api.getBuilderScopeBusiness).toHaveBeenCalledWith(expect.anything(), 'tok', 70)
    expect(api.getBuilderScopeBusiness).toHaveBeenCalledTimes(1)
  })

  it('shows the picked one from a loaded page without reading it again', async () => {
    api.listBuilderScopeFranchises.mockResolvedValue(page([{ id: 3, name: 'Burger Group' }], 1, 1, 1))
    const { ui } = renderSettings()
    await act(async () => { await ui.current.loadScopeOptions('franchises') })
    act(() => ui.current.setScope({ mode: 'franchise', franchiseId: 3, item: { id: 3, name: 'Burger Group' } }))
    expect(ui.current.scopeSelection).toMatchObject({ item: { id: 3, name: 'Burger Group' }, loading: false })
    // Another search drops it from the list; the picked row stays
    api.listBuilderScopeFranchises.mockResolvedValue(page([], 1, 0, 0))
    await act(async () => { await ui.current.loadScopeOptions('franchises', { search: 'zzz' }) })
    expect(ui.current.scopeSelection.item).toEqual({ id: 3, name: 'Burger Group' })
    expect(api.getBuilderScopeFranchise).not.toHaveBeenCalled()
  })

  it('tells a picked one that is gone from one that couldn’t be read, and reads it again', async () => {
    api.getBuilderScopeFranchise.mockResolvedValueOnce({ error: true, status: 404, result: ['ERROR_FRANCHISE_FIND'], errorCodes: [] })
    const gone = renderSettings({ product: { ...product, franchise_id: 99 } })
    await waitFor(() => expect(gone.ui.current.scopeSelection).toMatchObject({ missing: true, loading: false, item: null }))

    api.getBuilderScopeBusiness
      .mockResolvedValueOnce({ status: 0, error: true, result: ['Failed to fetch'], errorCodes: [] })
      .mockResolvedValueOnce(ok({ id: 71, name: 'Burger Town Mall' }))
    const offline = renderSettings({ product: { ...product, business_id: 71 } })
    await waitFor(() => expect(offline.ui.current.scopeSelection).toMatchObject({ error: true, missing: false }))
    await act(async () => { await offline.ui.current.reloadScopeSelection() })
    await waitFor(() => expect(offline.ui.current.scopeSelection.item).toEqual({ id: 71, name: 'Burger Town Mall' }))
  })

  it('drops the id another website type doesn’t take, and brings the saved one back', () => {
    const { ui } = renderSettings({ product: { ...product, business_id: 7 } })
    act(() => ui.current.setScopeMode('franchise'))
    expect(ui.current.scope).toEqual({ mode: 'franchise', businessId: null, franchiseId: null })
    expect(ui.current.scopeIncomplete).toBe(true)
    expect(ui.current.hasEdits).toBe(true)
    act(() => ui.current.setScopeMode('marketplace'))
    expect(ui.current.scope).toEqual({ mode: 'marketplace', businessId: null, franchiseId: null })
    expect(ui.current.scopeIncomplete).toBe(false)
    act(() => ui.current.setScopeMode('single_store'))
    expect(ui.current.scope).toEqual({ mode: 'single_store', businessId: 7, franchiseId: null })
    expect(ui.current.scopeChanged).toBe(false)
    // A picked store and a picked franchise never go together
    act(() => ui.current.setScope({ mode: 'franchise', businessId: 7, franchiseId: 3 }))
    expect(ui.current.scope).toEqual({ mode: 'franchise', businessId: null, franchiseId: 3 })
    act(() => ui.current.discard())
    expect(ui.current.scope).toEqual({ mode: 'single_store', businessId: 7, franchiseId: null })
  })

  it.each([
    ['single_store', {}, { businessId: 7 }, { businessId: 7, franchiseId: null }],
    ['franchise', { business_id: 8 }, { franchiseId: 3 }, { businessId: null, franchiseId: 3 }],
    ['marketplace', { business_id: 8 }, {}, { businessId: null, franchiseId: null }],
    ['tracking', { business_id: 8 }, {}, { businessId: null, franchiseId: null }]
  ])('saves %s as product scope, with its tracking_only, never a setting of its own', async (mode, saved, selection, expected) => {
    api.updateBuilderProduct.mockResolvedValue(ok(product))
    const { ui } = renderSettings({ product: { ...product, ...saved } })
    expect(ui.current.scope.mode).not.toBe(mode)
    act(() => ui.current.setScopeMode(mode))
    expect(ui.current.scope.mode).toBe(mode)
    if (Object.keys(selection).length) act(() => ui.current.setScope({ mode, ...selection }))
    act(() => ui.current.setValue(['site', 'description'], 'Updated description'))
    await act(async () => { await ui.current.save() })
    expect(api.updateBuilderProduct).toHaveBeenCalledWith(expect.anything(), 'tok', 45, {
      name: product.name,
      ...expected,
      settings: { description: 'Updated description', ...(mode === 'tracking' ? { tracking_only: true } : {}) }
    })
    expect(ui.current.hasEdits).toBe(false)
    expect(ui.current.errorCodes).toEqual([])
  })

  it('doesn’t save a website type with nothing picked', async () => {
    const { ui } = renderSettings()
    act(() => ui.current.setScopeMode('single_store'))
    let answer
    await act(async () => { answer = await ui.current.save() })
    expect(answer).toEqual({ ok: false, errorCodes: ['scope.incomplete'] })
    expect(ui.current.errorCodes).toEqual(['scope.incomplete'])
    expect(api.updateBuilderProduct).not.toHaveBeenCalled()
    // Picking one clears the error
    act(() => ui.current.setScope({ mode: 'single_store', businessId: 7 }))
    expect(ui.current.errorCodes).toEqual([])
  })

  describe('main store of a full website', () => {
    const realUpdate = async (...args) => (await vi.importActual('../builderApi')).updateBuilderProduct(...args)
    const franchiseProduct = { ...product, franchise_id: 3 }

    it('drops the main store when the franchise changes, and brings the saved one back with the saved franchise', () => {
      const saved = { ...franchiseProduct, settings: { ...product.settings, experience: 'full_website', main_store: 7 } }
      const { ui } = renderSettings({ product: saved })
      expect(ui.current.mainStoreSelection).not.toBeNull()
      act(() => ui.current.setScope({ franchiseId: 4 }))
      expect(ui.current.edits).toEqual({ site: { main_store: null } })
      expect(ui.current.mainStoreSelection).toBeNull()
      act(() => ui.current.setScope({ franchiseId: 3 }))
      expect(ui.current.edits).toEqual({})
      expect(ui.current.hasEdits).toBe(false)
    })

    it('takes a saved "5" and a picked 5 as the same main store, and saves a number', () => {
      const saved = { ...franchiseProduct, settings: { ...product.settings, main_store: '5' } }
      const { ui } = renderSettings({ product: saved })
      act(() => ui.current.setValue(['site', 'main_store'], 5))
      expect(ui.current.hasEdits).toBe(false)
      act(() => ui.current.setValue(['site', 'main_store'], '8'))
      expect(ui.current.edits).toEqual({ site: { main_store: 8 } })
    })

    it('loads the enabled stores of the scope’s franchise, and nothing without one', async () => {
      api.listBuilderScopeBusinesses.mockResolvedValue(page([{ id: 7, name: 'Centro' }], 1, 1, 1))
      const { ui } = renderSettings()
      await act(async () => { await ui.current.loadMainStores() })
      expect(api.listBuilderScopeBusinesses).not.toHaveBeenCalled()
      expect(ui.current.mainStoreOptions).toMatchObject({ items: [], loaded: false })
      act(() => ui.current.setScope({ franchiseId: 3 }))
      await act(async () => { await ui.current.loadMainStores({ search: ' cen ' }) })
      expect(api.listBuilderScopeBusinesses).toHaveBeenCalledWith(expect.anything(), 'tok', { page: 1, pageSize: 20, search: 'cen', franchiseId: 3 })
      expect(ui.current.mainStoreOptions).toMatchObject({ items: [{ id: 7, name: 'Centro' }], search: 'cen', page: 1, totalPages: 1, total: 1, loaded: true, loading: false, error: false })
      // The scope's own store picker is another list
      expect(ui.current.scopeOptions.stores.items).toEqual([])
    })

    it('empties the list when the franchise changes, and an old answer never fills it', async () => {
      const slow = deferred()
      api.listBuilderScopeBusinesses
        .mockResolvedValueOnce(page([{ id: 7, name: 'Centro' }], 1, 1, 1))
        .mockReturnValueOnce(slow.promise)
        .mockResolvedValueOnce(page([{ id: 21, name: 'Otra' }], 1, 1, 1))
      const { ui } = renderSettings({ product: franchiseProduct })
      await act(async () => { await ui.current.loadMainStores() })
      expect(ui.current.mainStoreOptions.items.map(item => item.id)).toEqual([7])
      // A request for franchise 3 is still on its way when the franchise changes
      let pending
      act(() => { pending = ui.current.loadMainStores({ search: 'x' }) })
      act(() => ui.current.setScope({ franchiseId: 4 }))
      expect(ui.current.mainStoreOptions).toMatchObject({ items: [], loaded: false, loading: false, search: '' })
      await act(async () => { slow.resolve(page([{ id: 8, name: 'Vieja' }], 1, 1, 1)); await pending })
      expect(ui.current.mainStoreOptions.items).toEqual([])
      await act(async () => { await ui.current.loadMainStores() })
      expect(api.listBuilderScopeBusinesses).toHaveBeenLastCalledWith(expect.anything(), 'tok', expect.objectContaining({ franchiseId: 4 }))
      expect(ui.current.mainStoreOptions.items.map(item => item.id)).toEqual([21])
      // Not a franchise any more: nothing to load, nothing shown
      act(() => ui.current.setScope({ businessId: 7 }))
      expect(ui.current.mainStoreOptions.items).toEqual([])
    })

    it('reads the selection by its id, from the effective value (an edit wins, even a null)', async () => {
      api.getBuilderScopeBusiness.mockResolvedValue(ok({ id: 7, name: 'Centro' }))
      const { ui } = renderSettings({ product: { ...franchiseProduct, settings: { ...product.settings, main_store: 7 } } })
      await waitFor(() => expect(ui.current.mainStoreSelection).toEqual({ item: { id: 7, name: 'Centro' }, loading: false, missing: false, error: false }))
      expect(api.getBuilderScopeBusiness).toHaveBeenCalledWith(expect.anything(), 'tok', 7)
      act(() => ui.current.setValue(['site', 'main_store'], null))
      expect(ui.current.mainStoreSelection).toBeNull()
      act(() => ui.current.setValue(['site', 'main_store'], 9))
      expect(ui.current.mainStoreSelection).toMatchObject({ item: null, loading: true })
    })

    it('shows the selection from the loaded list without reading it, and tells a gone one from one that couldn’t be read', async () => {
      api.listBuilderScopeBusinesses.mockResolvedValue(page([{ id: 7, name: 'Centro' }], 1, 1, 1))
      const { ui } = renderSettings({ product: franchiseProduct })
      await act(async () => { await ui.current.loadMainStores() })
      act(() => ui.current.setValue(['site', 'main_store'], 7))
      expect(ui.current.mainStoreSelection).toEqual({ item: { id: 7, name: 'Centro' }, loading: false, missing: false, error: false })
      expect(api.getBuilderScopeBusiness).not.toHaveBeenCalled()
      api.getBuilderScopeBusiness.mockResolvedValueOnce({ error: true, status: 0, result: ['x'], errorCodes: [] })
      act(() => ui.current.setValue(['site', 'main_store'], 99))
      await waitFor(() => expect(ui.current.mainStoreSelection).toMatchObject({ error: true, missing: false }))
      api.getBuilderScopeBusiness.mockResolvedValueOnce({ error: true, status: 404, result: ['x'], errorCodes: [] })
      await act(async () => { await ui.current.reloadMainStoreSelection() })
      await waitFor(() => expect(ui.current.mainStoreSelection).toMatchObject({ error: false, missing: true }))
    })

    it('saves the franchise and the main store in one PUT', async () => {
      api.updateBuilderProduct.mockImplementation(realUpdate)
      global.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ error: false, result: { ...franchiseProduct, settings: { experience: 'full_website', main_store: 7 } } }) }))
      const { ui, onProductChange } = renderSettings()
      act(() => {
        ui.current.setScope({ franchiseId: 3 })
        ui.current.setValue(['site', 'experience'], 'full_website')
        ui.current.setValue(['site', 'main_store'], 7)
      })
      let answer
      await act(async () => { answer = await ui.current.save() })
      expect(answer).toEqual({ ok: true, errorCodes: [] })
      // The only other request is the public read of the stores the website shows
      const puts = global.fetch.mock.calls.filter(([, options]) => options?.method === 'PUT')
      expect(puts).toHaveLength(1)
      const [url, init] = puts[0]
      expect(url).toBe('http://api/v400/en/development/dashboard/builder/products/45')
      expect(JSON.parse(init.body)).toEqual({
        name: 'Burger Town',
        business_id: null,
        franchise_id: 3,
        settings: { experience: 'full_website', main_store: 7 }
      })
      expect(onProductChange).toHaveBeenCalledTimes(1)
    })

    describe('mainStoreOffline (the website’s own list of stores)', () => {
      const fullProduct = { ...franchiseProduct, settings: { ...product.settings, experience: 'full_website', main_store: 7 } }
      const publicPage = (ids, current, total) => ({ ok: true, status: 200, json: async () => ({ error: false, result: ids.map(id => ({ id })), pagination: { current_page: current, total_pages: total } }) })
      const publicCalls = () => global.fetch.mock.calls.filter(([url]) => String(url).includes('/franchises/3/businesses'))

      it('is true only once the whole public list was read without the store, anonymously', async () => {
        global.fetch = vi.fn(async (url) => new URL(url).searchParams.get('page') === '1' ? publicPage([5], 1, 2) : publicPage([6], 2, 2))
        const { ui } = renderSettings({ product: fullProduct })
        await waitFor(() => expect(ui.current.mainStoreOffline).toBe(true))
        expect(publicCalls()).toHaveLength(2)
        const [url, init] = publicCalls()[0]
        expect(url).toBe('http://api/v400/en/development/franchises/3/businesses?params=id&page=1&page_size=100')
        expect(init.headers).toEqual({ 'Content-Type': 'application/json' })
      })

      it('stays false when the store is on a later page, and when the list can’t be read', async () => {
        global.fetch = vi.fn(async (url) => new URL(url).searchParams.get('page') === '1' ? publicPage([5], 1, 2) : publicPage([7], 2, 2))
        const { ui } = renderSettings({ product: fullProduct })
        await waitFor(() => expect(publicCalls()).toHaveLength(2))
        expect(ui.current.mainStoreOffline).toBe(false)
        global.fetch = vi.fn(async () => { throw new Error('offline') })
        const { ui: failed } = renderSettings({ product: fullProduct })
        await waitFor(() => expect(publicCalls()).toHaveLength(1))
        expect(failed.current.mainStoreOffline).toBe(false)
      })
    })

    it('keeps the API’s main_store error codes and the changes when it refuses', async () => {
      api.updateBuilderProduct.mockImplementation(realUpdate)
      global.fetch = vi.fn(async () => ({ ok: false, status: 400, json: async () => ({ error: true, result: ['main_store required'], error_codes: ['main_store.required'] }) }))
      const { ui } = renderSettings()
      act(() => {
        ui.current.setScope({ franchiseId: 3 })
        ui.current.setValue(['site', 'experience'], 'full_website')
      })
      let answer
      await act(async () => { answer = await ui.current.save() })
      expect(answer).toEqual({ ok: false, errorCodes: ['main_store.required'] })
      expect(ui.current.errorCodes).toEqual(['main_store.required'])
      expect(ui.current.hasEdits).toBe(true)
      // Picking the main store clears the refusal it answers
      act(() => { ui.current.setValue(['site', 'main_store'], 7) })
      expect(ui.current.errorCodes).toEqual([])
    })
  })
})

describe('website type pickers (builderApi)', () => {
  const ordering = { root: 'http://api/v400/en/development', appInternalName: 'dashboard' }
  const paged = { error: false, result: [{ id: 7, name: 'Burger Town Centro' }], pagination: { current_page: 1, page_size: 20, total_pages: 1, total: 1 } }

  const lastUrl = () => new URL(global.fetch.mock.calls[global.fetch.mock.calls.length - 1][0])

  it('lists the stores from the backoffice, paged, by name, the enabled ones', async () => {
    const { listBuilderScopeBusinesses } = await vi.importActual('../builderApi')
    global.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => paged }))
    const answer = await listBuilderScopeBusinesses(ordering, 'tok', { page: 2, pageSize: 500 })
    const url = lastUrl()
    expect(url.pathname).toBe('/v400/en/development/dashboard/businesses')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      params: 'id,name,slug,logo,enabled',
      page: '2',
      // Never more than a picker's page
      page_size: '20',
      orderBy: 'name',
      where: JSON.stringify({ conditions: [{ attribute: 'enabled', value: true }], conector: 'AND' })
    })
    expect(global.fetch.mock.calls[0][1]).toEqual({ method: 'GET', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok' } })
    expect(answer).toMatchObject({ error: false, result: paged.result, pagination: paged.pagination })
  })

  it('searches the name and the slug, and the id when the search is one', async () => {
    const { listBuilderScopeBusinesses, buildScopeWhere } = await vi.importActual('../builderApi')
    global.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => paged }))
    await listBuilderScopeBusinesses(ordering, 'tok', { search: '50% off' })
    expect(JSON.parse(lastUrl().searchParams.get('where'))).toEqual({
      conditions: [
        { attribute: 'enabled', value: true },
        {
          conditions: [
            { attribute: 'name', value: { condition: 'ilike', value: '%50% off%' } },
            { attribute: 'slug', value: { condition: 'ilike', value: '%50% off%' } }
          ],
          conector: 'OR'
        }
      ],
      conector: 'AND'
    })
    expect(buildScopeWhere(' 42 ').conditions[1].conditions).toContainEqual({ attribute: 'id', value: 42 })
  })

  it('keeps only the stores of a franchise when asked', async () => {
    const { listBuilderScopeBusinesses, buildScopeWhere } = await vi.importActual('../builderApi')
    global.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => paged }))
    await listBuilderScopeBusinesses(ordering, 'tok', { franchiseId: 3 })
    expect(JSON.parse(lastUrl().searchParams.get('where'))).toEqual({
      conditions: [{ attribute: 'enabled', value: true }, { attribute: 'franchise_id', value: 3 }],
      conector: 'AND'
    })
    // With a search, the franchise stays in the AND beside it
    expect(buildScopeWhere('sur', 3).conditions.map(item => item.attribute ?? item.conector)).toEqual(['enabled', 'franchise_id', 'OR'])
    // Without one, the where is what it was
    expect(buildScopeWhere('sur').conditions.map(item => item.attribute ?? item.conector)).toEqual(['enabled', 'OR'])
    expect(buildScopeWhere('', null).conditions).toEqual([{ attribute: 'enabled', value: true }])
  })

  it('reads one store by its id from the backoffice', async () => {
    const { getBuilderScopeBusiness } = await vi.importActual('../builderApi')
    global.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ error: false, result: { id: 7 } }) }))
    await getBuilderScopeBusiness(ordering, 'tok', 7)
    expect(lastUrl().pathname).toBe('/v400/en/development/dashboard/businesses/7')
    expect(lastUrl().searchParams.get('params')).toBe('id,name,slug,logo,enabled')
  })

  it('lists and reads the franchises with the same params, at their own URL', async () => {
    const { listBuilderScopeFranchises, getBuilderScopeFranchise, getBuilderScopeFranchisesUrl } = await vi.importActual('../builderApi')
    global.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => paged }))
    expect(getBuilderScopeFranchisesUrl(ordering)).toBe('http://api/v400/en/development/dashboard/franchises')
    await listBuilderScopeFranchises(ordering, 'tok', { page: 3, search: 'burger' })
    expect(lastUrl().pathname).toBe('/v400/en/development/dashboard/franchises')
    expect(Object.fromEntries(lastUrl().searchParams)).toMatchObject({ params: 'id,name,slug,logo,enabled', page: '3', page_size: '20', orderBy: 'name' })
    await getBuilderScopeFranchise(ordering, 'tok', 3)
    expect(lastUrl().pathname).toBe('/v400/en/development/dashboard/franchises/3')
  })
})

describe('updateBuilderProduct', () => {
  it('sends only what is given, the name always', async () => {
    const { updateBuilderProduct: realUpdate } = await vi.importActual('../builderApi')
    global.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ error: false, result: {} }) }))
    const ordering = { root: 'http://api/v400/en/development', appInternalName: 'dashboard' }
    await realUpdate(ordering, 'tok', 45, { name: 'Burger Town' })
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ name: 'Burger Town' })
    await realUpdate(ordering, 'tok', 45, { name: 'Burger Town', businessId: null, franchiseId: 3, settings: { name: null } })
    expect(JSON.parse(global.fetch.mock.calls[1][1].body)).toEqual({ name: 'Burger Town', business_id: null, franchise_id: 3, settings: { name: null } })
  })
})

describe('BuilderSiteSettings franchise settings', () => {
  beforeEach(() => {
    Object.values(api).forEach(fn => fn.mockReset())
    api.getBuilderThemeSchema.mockReturnValue(new Promise(() => {}))
    api.getBuilderScopeBusiness.mockReturnValue(new Promise(() => {}))
    api.getBuilderScopeFranchise.mockReturnValue(new Promise(() => {}))
    api.listBuilderScopeBusinesses.mockResolvedValue(page([], 1, 0, 0))
    api.getBuilderFranchiseStoreCount.mockResolvedValue({ error: false, total: 12 })
    global.fetch = vi.fn()
  })

  const franchiseProduct = { ...product, franchise_id: 3, settings: { ...product.settings, experience: 'ordering_only', franchise_store_choice: 'menu_first' } }

  it('counts the stores of the scope’s franchise with one request, and again when the franchise changes', async () => {
    const { ui } = renderSettings({ product: franchiseProduct })
    expect(ui.current.franchiseStoreCount).toEqual({ total: null, loading: true, error: false })
    await waitFor(() => expect(ui.current.franchiseStoreCount).toEqual({ total: 12, loading: false, error: false }))
    expect(api.getBuilderFranchiseStoreCount).toHaveBeenCalledTimes(1)
    expect(api.getBuilderFranchiseStoreCount).toHaveBeenCalledWith(expect.anything(), 'tok', 3)
    api.getBuilderFranchiseStoreCount.mockResolvedValue({ error: false, total: 0 })
    act(() => ui.current.setScope({ mode: 'franchise', franchiseId: 4 }))
    await waitFor(() => expect(ui.current.franchiseStoreCount).toEqual({ total: 0, loading: false, error: false }))
    expect(api.getBuilderFranchiseStoreCount).toHaveBeenLastCalledWith(expect.anything(), 'tok', 4)
    // not a franchise: nothing to count
    act(() => ui.current.setScopeMode('marketplace'))
    await waitFor(() => expect(ui.current.franchiseStoreCount).toEqual({ total: null, loading: false, error: false }))
    expect(api.getBuilderFranchiseStoreCount).toHaveBeenCalledTimes(2)
  })

  it('asks for nothing without a franchise, and keeps an answer that can’t be read as unknown', async () => {
    const { ui } = renderSettings()
    expect(ui.current.franchiseStoreCount).toEqual({ total: null, loading: false, error: false })
    expect(api.getBuilderFranchiseStoreCount).not.toHaveBeenCalled()
    api.getBuilderFranchiseStoreCount.mockResolvedValue({ error: true, total: null })
    act(() => ui.current.setScope({ mode: 'franchise', franchiseId: 3 }))
    await waitFor(() => expect(ui.current.franchiseStoreCount).toEqual({ total: null, loading: false, error: true }))
  })

  it('does not save menu first without a main store: the main store is refused in place and nothing is sent', async () => {
    const { ui } = renderSettings({ product: { ...franchiseProduct, settings: { ...franchiseProduct.settings, franchise_store_choice: 'store_first' } } })
    act(() => ui.current.setValue(['site', 'franchise_store_choice'], 'menu_first'))
    let answer
    await act(async () => { answer = await ui.current.save() })
    expect(answer).toEqual({ ok: false, errorCodes: ['settings.invalid'] })
    expect(api.updateBuilderProduct).not.toHaveBeenCalled()
    expect(ui.current.fieldErrors).toEqual({ 'site.main_store': 'main_store.required' })
    expect(ui.current.edits).toEqual({ site: { franchise_store_choice: 'menu_first' } })
    // picking a main store takes the refusal away, and then it saves
    api.updateBuilderProduct.mockResolvedValue(ok({ ...franchiseProduct, settings: { ...franchiseProduct.settings, main_store: 8 }, apps: [] }))
    act(() => ui.current.setValue(['site', 'main_store'], 8))
    expect(ui.current.fieldErrors).toEqual({})
    await act(async () => { answer = await ui.current.save() })
    expect(answer.ok).toBe(true)
    expect(api.updateBuilderProduct).toHaveBeenCalledWith(expect.anything(), 'tok', 45, {
      name: 'Burger Town',
      settings: { franchise_store_choice: 'menu_first', main_store: 8 }
    })
  })

  it('saves menu first when the franchise already has a main store, and store first without one', async () => {
    api.updateBuilderProduct.mockResolvedValue(ok({ ...franchiseProduct, apps: [] }))
    const saved = { ...franchiseProduct, settings: { ...franchiseProduct.settings, franchise_store_choice: 'store_first', main_store: 7 } }
    const { ui } = renderSettings({ product: saved })
    act(() => ui.current.setValue(['site', 'franchise_store_choice'], 'menu_first'))
    await act(async () => { await ui.current.save() })
    expect(api.updateBuilderProduct).toHaveBeenCalledTimes(1)
    // menu first with the main store taken away is refused again
    act(() => ui.current.setValue(['site', 'franchise_store_choice'], 'menu_first'))
    act(() => ui.current.setValue(['site', 'main_store'], null))
    let answer
    await act(async () => { answer = await ui.current.save() })
    expect(answer.ok).toBe(false)
    expect(api.updateBuilderProduct).toHaveBeenCalledTimes(1)
  })

  it('sends no franchise-only settings once the type is not a franchise, and keeps them in the draft', async () => {
    api.updateBuilderProduct.mockResolvedValue(ok({ ...product, apps: [] }))
    const { ui } = renderSettings({ product: franchiseProduct })
    act(() => {
      ui.current.setValue(['site', 'brand', 'headline'], 'Warren Pizza')
      ui.current.setValue(['site', 'franchise_store_choice'], 'store_first')
      ui.current.setValue(['site', 'name'], 'Burger Town Online')
      ui.current.setScopeMode('marketplace')
    })
    expect(ui.current.edits.site).toEqual({ brand: { headline: 'Warren Pizza' }, franchise_store_choice: 'store_first', name: 'Burger Town Online' })
    await act(async () => { await ui.current.save() })
    expect(api.updateBuilderProduct).toHaveBeenCalledWith(expect.anything(), 'tok', 45, {
      name: 'Burger Town',
      businessId: null,
      franchiseId: null,
      settings: { name: 'Burger Town Online' }
    })
  })

  it('sends nothing but the type when only franchise-only settings were edited and the type is not a franchise', async () => {
    api.updateBuilderProduct.mockResolvedValue(ok({ ...product, apps: [] }))
    const { ui } = renderSettings({ product: franchiseProduct })
    act(() => {
      ui.current.setValue(['site', 'brand', 'story'], 'Since 1990')
      ui.current.setScopeMode('single_store')
      ui.current.setScope({ businessId: 7 })
    })
    await act(async () => { await ui.current.save() })
    expect(api.updateBuilderProduct).toHaveBeenCalledWith(expect.anything(), 'tok', 45, { name: 'Burger Town', businessId: 7, franchiseId: null })
  })

  it('takes the main store’s refusal away when the store choice changes', async () => {
    const { ui } = renderSettings({ product: { ...franchiseProduct, settings: { ...franchiseProduct.settings, franchise_store_choice: 'store_first' } } })
    act(() => ui.current.setValue(['site', 'franchise_store_choice'], 'menu_first'))
    await act(async () => { await ui.current.save() })
    expect(ui.current.fieldErrors).toEqual({ 'site.main_store': 'main_store.required' })
    act(() => ui.current.setValue(['site', 'franchise_store_choice'], 'store_first'))
    expect(ui.current.fieldErrors).toEqual({})
  })

  it('does not hold a marketplace to a main store because it once chose menu first', async () => {
    api.updateBuilderProduct.mockResolvedValue(ok({ ...product, apps: [] }))
    const { ui } = renderSettings({ product: { ...product, settings: { ...product.settings, franchise_store_choice: 'menu_first' } } })
    act(() => ui.current.setValue(['site', 'name'], 'Burger Town Online'))
    await act(async () => { await ui.current.save() })
    expect(api.updateBuilderProduct).toHaveBeenCalledTimes(1)
  })

  it('uploads a setting’s image to the product and sets its url in the setting', async () => {
    const upload = deferred()
    api.uploadBuilderProductImage.mockReturnValue(upload.promise)
    const { ui } = renderSettings({ product: franchiseProduct })
    const file = new File(['x'], 'logo.png', { type: 'image/png' })
    let answer
    let sent
    await act(async () => { sent = ui.current.uploadImage('site.brand.logo', file) })
    expect(ui.current.editorAction).toBe('upload:site.brand.logo')
    await act(async () => {
      upload.resolve(ok({ url: 'https://cdn.test/logo.png' }))
      answer = await sent
    })
    expect(api.uploadBuilderProductImage).toHaveBeenCalledWith(expect.anything(), 'tok', 45, 'site.brand.logo', file)
    expect(answer).toEqual({ ok: true, errorCodes: [], limits: {} })
    expect(ui.current.editorAction).toBeNull()
    expect(ui.current.edits).toEqual({ site: { brand: { logo: 'https://cdn.test/logo.png' } } })
  })

  it('does not save while an image uploads, and sends its url once it is in', async () => {
    const upload = deferred()
    api.uploadBuilderProductImage.mockReturnValue(upload.promise)
    api.updateBuilderProduct.mockResolvedValue(ok({ ...franchiseProduct, apps: [] }))
    const { ui } = renderSettings({ product: { ...franchiseProduct, settings: { ...franchiseProduct.settings, main_store: 7 } } })
    act(() => ui.current.setValue(['site', 'name'], 'Burger Town Online'))
    let sent
    await act(async () => { sent = ui.current.uploadImage('site.brand.logo', new File(['x'], 'logo.png')) })
    let answer
    await act(async () => { answer = await ui.current.save() })
    expect(answer).toEqual({ ok: false, errorCodes: [] })
    expect(api.updateBuilderProduct).not.toHaveBeenCalled()
    expect(ui.current.saving).toBe(false)
    await act(async () => {
      upload.resolve(ok({ url: 'https://cdn.test/logo.png' }))
      await sent
    })
    await act(async () => { answer = await ui.current.save() })
    expect(answer.ok).toBe(true)
    expect(api.updateBuilderProduct).toHaveBeenCalledWith(expect.anything(), 'tok', 45, {
      name: 'Burger Town',
      settings: { name: 'Burger Town Online', brand: { logo: 'https://cdn.test/logo.png' } }
    })
  })

  it('keeps the setting as it is and says what the refusal named when an image is refused', async () => {
    api.uploadBuilderProductImage.mockResolvedValue({ error: true, status: 400, result: ['x'], errorCodes: ['file.invalid_type'], formats: ['jpg', 'png'], maxBytes: 80000 })
    const { ui } = renderSettings({ product: franchiseProduct })
    let answer
    await act(async () => { answer = await ui.current.uploadImage('site.brand.cover', new File(['x'], 'cover.gif')) })
    expect(answer).toEqual({ ok: false, errorCodes: ['file.invalid_type'], limits: { formats: ['jpg', 'png'], maxBytes: 80000, maxSide: undefined, maxPixels: undefined } })
    expect(ui.current.edits).toEqual({})
    expect(ui.current.editorAction).toBeNull()
  })

  it('treats an answer without a url as a refusal', async () => {
    api.uploadBuilderProductImage.mockResolvedValue(ok({}))
    const { ui } = renderSettings({ product: franchiseProduct })
    let answer
    await act(async () => { answer = await ui.current.uploadImage('site.brand.logo', new File(['x'], 'logo.png')) })
    expect(answer.ok).toBe(false)
    expect(ui.current.edits).toEqual({})
  })
})
