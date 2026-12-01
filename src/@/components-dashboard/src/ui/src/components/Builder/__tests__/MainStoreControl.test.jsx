import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

import SCHEMA from './themeNodesFixture.json'
import EXPERIENCE from './siteExperienceFixture.json'

vi.mock('../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback]
}))

vi.mock('../../../../../contexts/ApiContext', () => {
  const ordering = { root: 'https://api.test/v400/en/demo', appInternalName: 'dashboard' }
  return { useApi: () => [ordering] }
})
vi.mock('../../../../../contexts/SessionContext', () => ({ useSession: () => [{ token: 'tok' }] }))

import { BuilderSiteSettings } from '../../../../../components/Builder/BuilderSiteSettings'
import { SiteSettingsEditor } from '../ThemeSchemaEditor'
import { SectionsControl } from '../ThemeSchemaEditor/SectionsControl'

// Schema 1.6.0: the website experience and the main store beside the type (verbatim), and the full website's home page
const schema = (() => {
  const next = JSON.parse(JSON.stringify(SCHEMA))
  next.version = EXPERIENCE.version
  next.site.experience = EXPERIENCE.experience
  next.site.main_store = EXPERIENCE.main_store
  next.editor.sections.find(section => section.store === 'site').groups.find(group => group.key === 'type').paths.push('site.experience', 'site.main_store')
  next.pages = { landing: { sections: EXPERIENCE.landing_sections } }
  return next
})()

const list = (extra = {}) => ({ items: [], search: '', page: 0, totalPages: 0, total: 0, loading: false, loaded: false, error: false, ...extra })
const STORES = [{ id: 7, name: 'Burger Town Centro', slug: 'centro' }, { id: 8, name: 'Burger Town Norte' }]

const renderSite = ({ mode = 'franchise', experience = 'full_website', ...extra } = {}) => {
  const site = {
    current: { site: { experience } },
    edits: {},
    fieldErrors: {},
    errorCodes: [],
    scope: { mode, businessId: null, franchiseId: mode === 'franchise' ? 3 : null },
    scopeOptions: { stores: list(), franchises: list() },
    mainStoreOptions: list({ items: STORES, loaded: true, page: 1, totalPages: 1, total: 2 }),
    mainStoreSelection: null,
    loadMainStores: vi.fn(),
    reloadMainStoreSelection: vi.fn(),
    hasEdits: false,
    setValue: vi.fn(),
    setScope: vi.fn(),
    setScopeMode: vi.fn(),
    loadScopeOptions: vi.fn(),
    save: vi.fn(),
    discard: vi.fn(),
    ...extra
  }
  const view = renderWithProviders(<SiteSettingsEditor schema={schema} site={site} />)
  return { site, view }
}

describe('Website experience cards', () => {
  it('marks Full Website as recommended, only there, and never says Default', () => {
    renderSite({ mode: 'marketplace', experience: 'ordering_only' })
    const full = screen.getByRole('radio', { name: /Full Website \+ Online Ordering/ })
    expect(within(full.closest('label') || full.parentElement).getByText('Recommended')).toHaveClass('odc-tc-badge')
    expect(screen.getAllByText('Recommended')).toHaveLength(1)
    expect(screen.getByRole('radio', { name: 'Online Ordering Only' })).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/default/i)
  })

  it('leaves a schema without the experience node as it was', () => {
    const old = JSON.parse(JSON.stringify(SCHEMA))
    renderWithProviders(<SiteSettingsEditor schema={old} site={{ current: { site: {} }, edits: {}, fieldErrors: {}, errorCodes: [], scope: { mode: 'marketplace' }, scopeOptions: {}, setValue: vi.fn(), save: vi.fn(), discard: vi.fn() }} />)
    expect(screen.queryByText('Recommended')).toBeNull()
  })
})

describe('Main store', () => {
  it('shows only for a franchise with the full website', () => {
    const { view } = renderSite()
    expect(screen.getByRole('group', { name: 'Main store' })).toBeInTheDocument()
    view.unmount()
    for (const [mode, experience] of [['single_store', 'full_website'], ['marketplace', 'full_website'], ['franchise', 'ordering_only']]) {
      const { view: other } = renderSite({ mode, experience })
      expect(screen.queryByRole('group', { name: 'Main store' })).toBeNull()
      expect(screen.queryByText('Main store')).toBeNull()
      other.unmount()
    }
  })

  it('asks for the franchise’s stores and saves the picked one in site.main_store', () => {
    const { site } = renderSite({ mainStoreOptions: list({ items: STORES, loaded: true, page: 1, totalPages: 1, total: 2 }), mainStoreSelection: null })
    const picker = screen.getByRole('group', { name: 'Main store' })
    expect(within(picker).getByRole('searchbox', { name: 'Search this franchise’s stores by name, slug or ID' })).toBeInTheDocument()
    expect(within(picker).getByRole('listbox', { name: 'Stores' })).toBeInTheDocument()
    expect(within(picker).getByText('Choose the main store')).toBeInTheDocument()
    fireEvent.click(within(picker).getByRole('option', { name: 'Burger Town Norte' }))
    expect(site.setValue).toHaveBeenCalledWith(['site', 'main_store'], 8)
  })

  it('names the picked store, and says when it is gone', () => {
    const { view, site } = renderSite({ current: { site: { experience: 'full_website', main_store: 7 } }, mainStoreSelection: { item: STORES[0] } })
    const picker = screen.getByRole('group', { name: 'Main store' })
    expect(within(picker).getByRole('option', { name: 'Burger Town Centro' })).toHaveAttribute('aria-selected', 'true')
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, mainStoreSelection: { missing: true } }} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Store #7 isn’t available anymore. Choose another one.')
  })

  it('warns when the picked main store is turned off, asks for another one and does not block saving', () => {
    const OFF = 'This store is turned off. Your website shows the first available store until you turn it on or choose another main store.'
    const { view, site } = renderSite({ current: { site: { experience: 'full_website', main_store: 7 } }, mainStoreSelection: { item: { ...STORES[0], enabled: false } }, mainStoreOffline: true, hasEdits: true })
    const notice = screen.getByText(OFF).closest('[role=status]')
    expect(notice).toHaveAttribute('data-tone', 'warning')
    expect(screen.getByText('(disabled)')).toBeInTheDocument()
    // one notice for the store: the offline one is not added to it
    expect(screen.queryByText('Your website shows the first available store until this one is open and has a menu.')).toBeNull()
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    // choosing another one is what the notice asks for
    fireEvent.click(within(screen.getByRole('group', { name: 'Main store' })).getByRole('option', { name: 'Burger Town Norte' }))
    expect(site.setValue).toHaveBeenCalledWith(['site', 'main_store'], 8)
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, mainStoreSelection: { item: STORES[1] } }} />)
    expect(screen.queryByText(OFF)).toBeNull()
  })

  it('says in the main store field that the API refused a store that is turned off', () => {
    renderSite({ fieldErrors: { 'site.main_store': 'main_store.unavailable' } })
    expect(within(document.querySelector('[data-path="site.main_store"]')).getByRole('alert')).toHaveTextContent('That store is turned off. Choose another one.')
  })

  it('asks for the list again when the franchise changes', () => {
    const { view, site } = renderSite({ mainStoreOptions: list() })
    expect(site.loadMainStores).toHaveBeenCalledWith({ search: '' })
    site.loadMainStores.mockClear()
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, scope: { ...site.scope, franchiseId: 4 }, mainStoreOptions: list() }} />)
    expect(site.loadMainStores).toHaveBeenCalledWith({ search: '' })
  })

  it('asks for the franchise first while none is picked, and lists nothing', () => {
    const { site } = renderSite({ scope: { mode: 'franchise', businessId: null, franchiseId: null } })
    expect(screen.getByText('Choose the franchise first, then its main store.')).toBeInTheDocument()
    expect(screen.queryByRole('listbox', { name: 'Stores' })).toBeNull()
    expect(site.loadMainStores).not.toHaveBeenCalled()
  })

  it('says when the franchise has no stores', () => {
    renderSite({ mainStoreOptions: list({ loaded: true }) })
    expect(screen.getByText('This franchise has no enabled stores yet.')).toBeInTheDocument()
  })

  it.each([
    ['main_store.required', 'Choose the main store of this franchise.'],
    ['main_store.exists', 'That main store doesn’t exist anymore. Choose another one.'],
    ['main_store.franchise', 'The main store must be one of this franchise’s stores. Choose another one.']
  ])('shows %s', (code, text) => {
    renderSite({ errorCodes: [code] })
    expect(screen.getByRole('alert')).toHaveTextContent(text)
  })
})

describe('Home page sections (pages.landing)', () => {
  const renderSections = (value = null) => {
    const onChange = vi.fn()
    renderWithProviders(<SectionsControl ctx={{ t: (_key, fallback) => fallback, schema }} path='pages.landing.sections' label='Sections' value={value} onChange={onChange} />)
    return onChange
  }

  it('keeps the hero in its place, always visible', () => {
    renderSections()
    const hero = screen.getByText('Hero').closest('li')
    expect(within(hero).getByText('Always visible')).toBeInTheDocument()
    expect(within(hero).queryByRole('switch')).toBeNull()
    expect(within(hero).queryByRole('button')).toBeNull()
  })

  it('moves a section and hides another', () => {
    const onChange = renderSections()
    fireEvent.click(screen.getByRole('button', { name: 'Move Featured dishes down' }))
    expect(onChange.mock.calls[0][0].map(section => section.key).slice(0, 3)).toEqual(['hero', 'menu', 'featured'])
    fireEvent.click(screen.getByRole('switch', { name: 'Show Gallery' }))
    expect(onChange.mock.calls[1][0].find(section => section.key === 'gallery')).toEqual({ key: 'gallery', visible: false })
  })
})

// The real container with the real editor; only fetch is faked
describe('Main store: turned off or without a menu', () => {
  const OFFLINE = 'Your website shows the first available store until this one is open and has a menu.'
  const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body })
  const publicPage = (ids, current, total) => json({ error: false, result: ids.map(id => ({ id })), pagination: { current_page: current, page_size: 100, total_pages: total, total: ids.length } })
  const franchiseProduct = { id: 45, name: 'Burger Town', business_id: null, franchise_id: 3, settings: { experience: 'full_website', main_store: 7 } }
  const FRANCHISE = { id: 3, name: 'Burger Town' }
  const UI = (props) => <SiteSettingsEditor schema={schema} site={props} />

  // `pages` answers the public list by page number; a `put` answers the save
  const fakeFetch = ({ pages = {}, put } = {}) => {
    global.fetch = vi.fn(async (url, options = {}) => {
      const { pathname, searchParams } = new URL(url)
      if (pathname === '/v400/en/demo/franchises/3/businesses') {
        const answer = pages[searchParams.get('page')]
        if (answer instanceof Error) throw answer
        return answer || json({ error: true }, 404)
      }
      if (options.method === 'PUT') return put
      if (pathname === '/v400/en/demo/dashboard/businesses') return json({ error: false, result: STORES, pagination: { current_page: 1, total_pages: 1, total: 2 } })
      if (pathname.startsWith('/v400/en/demo/dashboard/businesses/')) return json({ error: false, result: STORES[0] })
      if (pathname === '/v400/en/demo/dashboard/franchises') return json({ error: false, result: [FRANCHISE], pagination: { current_page: 1, total_pages: 1, total: 1 } })
      if (pathname === '/v400/en/demo/dashboard/franchises/3') return json({ error: false, result: FRANCHISE })
      return json({ error: true }, 404)
    })
    return () => global.fetch.mock.calls.filter(([url]) => url.includes('/franchises/3/businesses'))
  }
  const renderContainer = () => renderWithProviders(<BuilderSiteSettings UIComponent={UI} productId={45} product={franchiseProduct} />)
  const settle = () => act(async () => {})

  it('shows the API’s main_store.unavailable refusal', async () => {
    fakeFetch({ pages: { 1: publicPage([7], 1, 1) }, put: json({ error: true, result: ['main_store unavailable'], error_codes: ['main_store.unavailable'] }, 400) })
    renderContainer()
    fireEvent.click(await screen.findByRole('option', { name: 'Burger Town Norte' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('That store is turned off. Choose another one.')
  })

  it('sends main_store only when it changes, as the number the API saved (api-core compares with !==)', async () => {
    fakeFetch({ pages: { 1: publicPage([7, 8], 1, 1) }, put: json({ error: false, result: { ...franchiseProduct, settings: { ...franchiseProduct.settings, main_store: 8 } } }) })
    const view = renderWithProviders(<BuilderSiteSettings UIComponent={UI} productId={45} product={{ ...franchiseProduct, settings: { experience: 'full_website', main_store: '7' } }} />)
    // picking the store already saved (as "7") is no change: nothing to save
    fireEvent.click(await screen.findByRole('option', { name: 'Burger Town Centro' }))
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    fireEvent.click(screen.getByRole('option', { name: 'Burger Town Norte' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(global.fetch.mock.calls.some(([, options]) => options?.method === 'PUT')).toBe(true))
    const [, put] = global.fetch.mock.calls.find(([, options]) => options?.method === 'PUT')
    expect(JSON.parse(put.body).settings.main_store).toBe(8)
    view.unmount()
  })

  it('warns when the saved main store is not on the website’s list', async () => {
    const publicCalls = fakeFetch({ pages: { 1: publicPage([8], 1, 1) } })
    renderContainer()
    expect(await screen.findByText(OFFLINE)).toBeInTheDocument()
    expect(screen.getByText(OFFLINE).closest('[role=status]')).toHaveAttribute('data-tone', 'warning')
    // The picker stays where it was, and the warning comes after it
    expect(screen.getByRole('group', { name: 'Main store' }).compareDocumentPosition(screen.getByText(OFFLINE))).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    // Anonymous, from the franchise route, the most stores per page, only their ids
    expect(publicCalls()).toHaveLength(1)
    const [url, options] = publicCalls()[0]
    const { origin, pathname, searchParams } = new URL(url)
    expect(origin + pathname).toBe('https://api.test/v400/en/demo/franchises/3/businesses')
    expect(Object.fromEntries(searchParams)).toEqual({ params: 'id', page: '1', page_size: '100' })
    expect(Object.keys(options.headers).map(name => name.toLowerCase())).not.toContain('authorization')
  })

  it('reads again when it comes back to a store, and drops a warning that no longer holds', async () => {
    const pages = { 1: publicPage([8], 1, 1) }
    fakeFetch({ pages })
    renderContainer()
    expect(await screen.findByText(OFFLINE)).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('option', { name: 'Burger Town Norte' }))
    await settle()
    expect(screen.queryByText(OFFLINE)).not.toBeInTheDocument()
    // Centro opened meanwhile: back on it, the old answer isn't shown again
    pages[1] = publicPage([7, 8], 1, 1)
    fireEvent.click(screen.getByRole('option', { name: /Burger Town Centro/ }))
    await settle()
    expect(screen.queryByText(OFFLINE)).not.toBeInTheDocument()
  })

  it('asks nothing unless it is a franchise’s full website with a main store', async () => {
    const publicCalls = fakeFetch({ pages: { 1: publicPage([8], 1, 1) } })
    const products = [
      { ...franchiseProduct, settings: { experience: 'ordering_only', main_store: 7 } },
      { ...franchiseProduct, settings: { experience: 'full_website' } },
      { ...franchiseProduct, franchise_id: null, business_id: 7 }
    ]
    for (const product of products) {
      const { unmount } = renderWithProviders(<BuilderSiteSettings UIComponent={UI} productId={45} product={product} />)
      await settle()
      unmount()
    }
    expect(publicCalls()).toHaveLength(0)
    expect(screen.queryByText(OFFLINE)).not.toBeInTheDocument()
  })

  it('does not warn when the main store is on the first page', async () => {
    const publicCalls = fakeFetch({ pages: { 1: publicPage([5, 7], 1, 1) } })
    renderContainer()
    await waitFor(() => expect(publicCalls()).toHaveLength(1))
    await settle()
    expect(screen.queryByText(OFFLINE)).toBeNull()
  })

  it('looks for it on the next pages, and does not warn when it is there', async () => {
    const publicCalls = fakeFetch({ pages: { 1: publicPage([5], 1, 2), 2: publicPage([7], 2, 2) } })
    renderContainer()
    await waitFor(() => expect(publicCalls()).toHaveLength(2))
    expect(new URL(publicCalls()[1][0]).searchParams.get('page')).toBe('2')
    await settle()
    expect(screen.queryByText(OFFLINE)).toBeNull()
  })

  it('warns only after the last page, without it', async () => {
    const publicCalls = fakeFetch({ pages: { 1: publicPage([5], 1, 2), 2: publicPage([6], 2, 2) } })
    renderContainer()
    expect(await screen.findByText(OFFLINE)).toBeInTheDocument()
    expect(publicCalls()).toHaveLength(2)
  })

  it.each([
    ['answers an error', { 1: json({ error: true }, 500) }],
    ['fails', { 1: new Error('offline') }],
    ['answers no list', { 1: json({ error: false, result: { id: 7 } }) }],
    ['answers no pagination', { 1: json({ error: false, result: [{ id: 5 }] }) }],
    ['fails on a later page', { 1: publicPage([5], 1, 2), 2: json({ error: true }, 500) }]
  ])('does not warn when the public list %s', async (_name, pages) => {
    const publicCalls = fakeFetch({ pages })
    renderContainer()
    await waitFor(() => expect(publicCalls().length).toBeGreaterThan(0))
    await settle()
    expect(screen.queryByText(OFFLINE)).toBeNull()
  })

  it('gives up as unknown after too many pages', async () => {
    const pages = Object.fromEntries(Array.from({ length: 30 }, (_, index) => [index + 1, publicPage([5], index + 1, 30)]))
    const publicCalls = fakeFetch({ pages })
    renderContainer()
    await waitFor(() => expect(publicCalls()).toHaveLength(20))
    await settle()
    expect(publicCalls()).toHaveLength(20)
    expect(screen.queryByText(OFFLINE)).toBeNull()
  })
})
