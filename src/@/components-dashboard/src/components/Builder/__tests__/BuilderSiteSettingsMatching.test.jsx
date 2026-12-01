import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, waitFor } from '@testing-library/react'

const api = vi.hoisted(() => ({
  getBuilderThemeSchema: vi.fn(),
  listBuilderScopeBusinesses: vi.fn(),
  listBuilderScopeFranchises: vi.fn(),
  getBuilderScopeBusiness: vi.fn(),
  getBuilderScopeFranchise: vi.fn(),
  getBuilderFranchiseStoreCount: vi.fn()
}))
const session = vi.hoisted(() => ({ level: 0 }))

vi.mock('../../../contexts/ApiContext', () => ({
  useApi: () => [{ root: 'http://api/v400/en/development', appInternalName: 'dashboard' }]
}))
vi.mock('../../../contexts/SessionContext', () => ({ useSession: () => [{ token: 'tok', user: { level: session.level } }] }))
// getBuilderFranchiseMatching is the real one, over the fetch of each test
vi.mock('../builderApi', async () => {
  const actual = await vi.importActual('../builderApi')
  return { ...actual, ...Object.fromEntries(Object.keys(api).map(name => [name, (...args) => api[name](...args)])) }
})

import { BuilderSiteSettings } from '../BuilderSiteSettings'

// the item matching the website settings show under Browse menu first
const product = (settings = {}) => ({ id: 45, name: 'Pizza Norte', business_id: null, franchise_id: 3, settings: { name: 'Pizza Norte', ...settings } })
const schema = { site: { franchise_store_choice: { $value: 'store_first' } }, editor: { sections: [] } }

const serve = ({ strategy = 'franchise_key', issues = 38, franchiseOk = true } = {}) => {
  global.fetch = vi.fn(async (url) => String(url).includes('/catalog-keys')
    ? { ok: true, status: 200, json: async () => ({ error: false, result: [], pagination: { total: issues } }) }
    : { ok: franchiseOk, status: franchiseOk ? 200 : 500, json: async () => ({ error: !franchiseOk, result: { id: 3, product_matching: strategy } }) })
}
const paths = () => global.fetch.mock.calls.map(([url]) => new URL(url).pathname.replace('/v400/en/development', ''))

const renderSettings = (settings, { schemaState = schema } = {}) => {
  api.getBuilderThemeSchema.mockResolvedValue({ error: false, status: 200, result: { schema: schemaState, format: {} }, errorCodes: [] })
  const ui = { current: null }
  const UIComponent = (props) => { ui.current = props; return null }
  render(<BuilderSiteSettings UIComponent={UIComponent} productId={45} product={product(settings)} onProductChange={vi.fn()} />)
  return ui
}

describe('BuilderSiteSettings item matching', () => {
  beforeEach(() => {
    Object.values(api).forEach(fn => fn.mockReset())
    api.listBuilderScopeBusinesses.mockResolvedValue({ error: false, result: [], pagination: { current_page: 1, total_pages: 0, total: 0 } })
    api.getBuilderScopeBusiness.mockReturnValue(new Promise(() => {}))
    api.getBuilderScopeFranchise.mockReturnValue(new Promise(() => {}))
    api.getBuilderFranchiseStoreCount.mockResolvedValue({ error: false, total: 12 })
    session.level = 0
    serve()
  })

  it('reads the strategy and the issues once with menu first, and not again on each edit or when the choice goes back and forth', async () => {
    const ui = renderSettings({ franchise_store_choice: 'menu_first' })
    expect(ui.current.franchiseMatching).toEqual({ loading: true, error: false })
    await waitFor(() => expect(ui.current.franchiseMatching).toEqual({ loading: false, error: false, strategy: 'franchise_key', issues: 38 }))
    expect(paths()).toEqual(['/franchises/3', '/franchises/3/catalog-keys'])
    act(() => ui.current.setValue(['site', 'name'], 'Pizza Norte Online'))
    act(() => ui.current.setValue(['site', 'franchise_store_choice'], 'store_first'))
    expect(ui.current.franchiseMatching).toBeNull()
    act(() => ui.current.setValue(['site', 'franchise_store_choice'], 'menu_first'))
    expect(ui.current.franchiseMatching).toMatchObject({ issues: 38 })
    expect(global.fetch).toHaveBeenCalledTimes(2)
  })

  it('reads it for a website that never set the choice when the schema’s default is menu first (what the settings card shows)', async () => {
    const menuFirstByDefault = { site: { franchise_store_choice: { $value: 'menu_first' } }, editor: { sections: [] } }
    const ui = renderSettings({}, { schemaState: menuFirstByDefault })
    await waitFor(() => expect(ui.current.franchiseMatching).toEqual({ loading: false, error: false, strategy: 'franchise_key', issues: 38 }))
    // an explicit store first still wins over the default
    act(() => ui.current.setValue(['site', 'franchise_store_choice'], 'store_first'))
    expect(ui.current.franchiseMatching).toBeNull()
  })

  it('does not keep a failed read: Retry and coming back to menu first both ask again', async () => {
    let failing = true
    global.fetch = vi.fn(async (url) => (failing
      ? { ok: false, status: 500, json: async () => ({ error: true, result: [] }) }
      : String(url).includes('/catalog-keys')
        ? { ok: true, status: 200, json: async () => ({ error: false, result: [], pagination: { total: 0 } }) }
        : { ok: true, status: 200, json: async () => ({ error: false, result: { id: 3, product_matching: 'franchise_key' } }) }))
    const ui = renderSettings({ franchise_store_choice: 'menu_first' })
    await waitFor(() => expect(ui.current.franchiseMatching).toMatchObject({ loading: false, error: true }))
    expect(typeof ui.current.franchiseMatching.retry).toBe('function')
    const asked = global.fetch.mock.calls.length
    // coming back to menu first asks again
    act(() => ui.current.setValue(['site', 'franchise_store_choice'], 'store_first'))
    act(() => ui.current.setValue(['site', 'franchise_store_choice'], 'menu_first'))
    await waitFor(() => expect(global.fetch.mock.calls.length).toBeGreaterThan(asked))
    await waitFor(() => expect(ui.current.franchiseMatching).toMatchObject({ loading: false, error: true }))
    // Retry asks again, and when it works the answer is kept
    failing = false
    act(() => ui.current.franchiseMatching.retry())
    await waitFor(() => expect(ui.current.franchiseMatching).toEqual({ loading: false, error: false, strategy: 'franchise_key', issues: 0 }))
    const done = global.fetch.mock.calls.length
    act(() => ui.current.setValue(['site', 'franchise_store_choice'], 'store_first'))
    act(() => ui.current.setValue(['site', 'franchise_store_choice'], 'menu_first'))
    expect(global.fetch.mock.calls.length).toBe(done)
  })

  it('does not ask for the keys of a shared menu', async () => {
    serve({ strategy: 'shared_menu' })
    const ui = renderSettings({ franchise_store_choice: 'menu_first' })
    await waitFor(() => expect(ui.current.franchiseMatching).toEqual({ loading: false, error: false, strategy: 'shared_menu', issues: null }))
    expect(paths()).toEqual(['/franchises/3'])
  })

  it('asks for nothing with store first, the schema’s default, or while the user types', async () => {
    const ui = renderSettings({})
    await waitFor(() => expect(ui.current.schemaState.loading).toBe(false))
    act(() => ui.current.setValue(['site', 'name'], 'Pizza Norte Online'))
    expect(ui.current.franchiseMatching).toBeNull()
    expect(global.fetch).not.toHaveBeenCalled()
    // choosing menu first now does ask, once
    act(() => ui.current.setValue(['site', 'franchise_store_choice'], 'menu_first'))
    await waitFor(() => expect(ui.current.franchiseMatching).toMatchObject({ loading: false, issues: 38 }))
    expect(global.fetch).toHaveBeenCalledTimes(2)
  })

  it('keeps the form working when it can’t be read: an error, never a throw', async () => {
    serve({ franchiseOk: false })
    const ui = renderSettings({ franchise_store_choice: 'menu_first' })
    await waitFor(() => expect(ui.current.franchiseMatching).toMatchObject({ loading: false, error: true }))
    expect(paths()).toEqual(['/franchises/3'])
    act(() => ui.current.setValue(['site', 'name'], 'Still editable'))
    expect(ui.current.edits).toEqual({ site: { name: 'Still editable' } })
  })

  it('asks for nothing for someone who is not an administrator', async () => {
    session.level = 2
    const ui = renderSettings({ franchise_store_choice: 'menu_first' })
    await waitFor(() => expect(ui.current.schemaState.loading).toBe(false))
    expect(ui.current.franchiseMatching).toBeNull()
    expect(global.fetch).not.toHaveBeenCalled()
  })
})
