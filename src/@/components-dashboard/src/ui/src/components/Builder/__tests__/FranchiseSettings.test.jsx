import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

import SCHEMA from './themeNodesFixture.json'
import FRANCHISE from './franchiseSchemaFixture.json'

vi.mock('../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback]
}))

import { SiteSettingsEditor, ThemeSchemaEditor } from '../ThemeSchemaEditor'
import { FRANCHISE_HOME, STORE_SELECTOR_LAYOUT, withFranchiseHome, withStoreSelectorRecommendation } from '../ThemeSchemaEditor/schemaNodes'

// Schema 1.26.0: the franchise's own settings (franchise_store_choice, brand) and its two screens, verbatim
const schema = (() => {
  const next = JSON.parse(JSON.stringify(SCHEMA))
  next.version = FRANCHISE.version
  Object.assign(next.site, JSON.parse(JSON.stringify(FRANCHISE.site)))
  const section = next.editor.sections.find(item => item.store === 'site')
  section.groups.find(group => group.key === 'type').paths.push('site.experience', 'site.main_store')
  section.groups.push(JSON.parse(JSON.stringify(FRANCHISE.franchise_group)))
  return next
})()

const list = (extra = {}) => ({ items: [], search: '', page: 0, totalPages: 0, total: 0, loading: false, loaded: false, error: false, ...extra })
const STORES = [{ id: 7, name: 'Warren – Hoover Rd' }, { id: 8, name: 'Warren – Main St' }]

const renderSite = ({ mode = 'franchise', ...extra } = {}) => {
  const site = {
    current: { site: {} },
    edits: {},
    fieldErrors: {},
    errorCodes: [],
    scope: { mode, businessId: null, franchiseId: mode === 'franchise' ? 3 : null },
    scopeOptions: { stores: list(), franchises: list() },
    mainStoreOptions: list({ items: STORES, loaded: true, page: 1, totalPages: 1, total: 2 }),
    mainStoreSelection: null,
    franchiseStoreCount: { total: 12, loading: false, error: false },
    loadMainStores: vi.fn(),
    reloadMainStoreSelection: vi.fn(),
    uploadImage: vi.fn(async () => ({ ok: true, errorCodes: [], limits: {} })),
    editorAction: null,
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

const franchiseCard = () => screen.queryByRole('region', { name: 'Franchise settings' })

describe('Franchise settings in Website settings', () => {
  it('shows the franchise group only for a franchise website, not for a marketplace, one store or order tracking', () => {
    const { view } = renderSite()
    const card = franchiseCard()
    expect(card).toBeInTheDocument()
    expect(within(card).getByRole('radio', { name: 'Choose store first' })).toBeChecked()
    expect(within(card).getByRole('radio', { name: /Browse menu first/ })).not.toBeChecked()
    for (const label of ['Brand logo', 'Brand cover', 'Brand headline', 'Brand story']) expect(within(card).getByText(label)).toBeInTheDocument()
    view.unmount()
    for (const mode of ['marketplace', 'single_store', 'tracking']) {
      const { view: other } = renderSite({ mode })
      expect(franchiseCard()).toBeNull()
      expect(screen.queryByText('Brand logo')).toBeNull()
      expect(screen.queryByRole('radio', { name: 'Choose store first' })).toBeNull()
      other.unmount()
    }
  })

  it('follows the type picked now, before it is saved', () => {
    const { view, site } = renderSite({ mode: 'marketplace' })
    expect(franchiseCard()).toBeNull()
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, scope: { mode: 'franchise', businessId: null, franchiseId: null } }} />)
    expect(franchiseCard()).toBeInTheDocument()
  })

  it('saves the store choice in site.franchise_store_choice', () => {
    const { site } = renderSite()
    fireEvent.click(screen.getByRole('radio', { name: /Browse menu first/ }))
    expect(site.setValue).toHaveBeenCalledWith(['site', 'franchise_store_choice'], 'menu_first')
  })

  it('shows the main store with menu first even when the website is Online Ordering Only, and not with store first', () => {
    const { view, site } = renderSite({ current: { site: { experience: 'ordering_only', franchise_store_choice: 'menu_first' } } })
    expect(screen.getByRole('group', { name: 'Main store' })).toBeInTheDocument()
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, current: { site: { experience: 'ordering_only' } } }} />)
    expect(screen.queryByRole('group', { name: 'Main store' })).toBeNull()
    // an edit not saved yet counts, and the full website still shows it with store first
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, current: { site: { experience: 'ordering_only' } }, edits: { site: { franchise_store_choice: 'menu_first' } } }} />)
    expect(screen.getByRole('group', { name: 'Main store' })).toBeInTheDocument()
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, current: { site: { experience: 'full_website', franchise_store_choice: 'store_first' } } }} />)
    expect(screen.getByRole('group', { name: 'Main store' })).toBeInTheDocument()
  })

  it('never shows the main store on a website that is not a franchise, whatever its store choice', () => {
    renderSite({ mode: 'single_store', current: { site: { franchise_store_choice: 'menu_first' } } })
    expect(screen.queryByRole('group', { name: 'Main store' })).toBeNull()
  })

  it('says the main store is used while a brand field is empty, by its name when it is known', () => {
    const { view, site } = renderSite()
    const card = franchiseCard()
    expect(within(card).getAllByPlaceholderText('Using the main store until you add your own')).toHaveLength(2)
    expect(within(card).getByRole('textbox', { name: 'Brand story' })).toHaveAttribute('placeholder', 'Using the main store until you add your own')
    expect(within(card).getAllByText('Using the main store until you add your own')).toHaveLength(2)
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, mainStoreSelection: { item: STORES[0] } }} />)
    const named = 'Using Warren – Hoover Rd (main store) until you add your own'
    expect(screen.getByRole('textbox', { name: 'Brand headline' })).toHaveAttribute('placeholder', named)
    expect(screen.getByRole('textbox', { name: 'Brand story' })).toHaveAttribute('placeholder', named)
    // images say it where they are empty
    expect(screen.getAllByText(named)).toHaveLength(2)
  })

  it('drops the empty-image note once the image has a value', () => {
    renderSite({ current: { site: { brand: { logo: 'https://cdn.test/logo.png', cover: 'https://cdn.test/cover.jpg' } } } })
    expect(screen.queryByText('Using the main store until you add your own', { selector: 'small' })).toBeNull()
    expect(screen.getAllByRole('button', { name: 'Replace' })).toHaveLength(2)
  })

  it('warns when the franchise has no stores, and says one store goes straight to its menu', () => {
    const { view, site } = renderSite({ franchiseStoreCount: { total: 0, loading: false, error: false } })
    expect(within(franchiseCard()).getByText('This franchise has no stores yet. Add stores to it so customers can order.')).toBeInTheDocument()
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, franchiseStoreCount: { total: 1, loading: false, error: false } }} />)
    expect(screen.queryByText(/no stores yet/)).toBeNull()
    expect(within(franchiseCard()).getByText('With one store, customers go straight to its menu.')).toBeInTheDocument()
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, franchiseStoreCount: { total: 2, loading: false, error: false } }} />)
    expect(screen.queryByText(/go straight to its menu/)).toBeNull()
  })

  it.each([
    ['loading', { total: null, loading: true, error: false }],
    ['unknown', { total: null, loading: false, error: true }],
    ['absent', undefined]
  ])('shows no store notice while the count is %s', (_name, franchiseStoreCount) => {
    renderSite({ franchiseStoreCount })
    expect(screen.queryByText(/no stores yet/)).toBeNull()
    expect(screen.queryByText(/go straight to its menu/)).toBeNull()
  })

  it('marks the main store when saving was refused for menu first without one', () => {
    renderSite({ current: { site: { franchise_store_choice: 'menu_first' } }, fieldErrors: { 'site.main_store': 'main_store.required' } })
    const row = document.querySelector('[data-path="site.main_store"]')
    expect(within(row).getByRole('alert')).toHaveTextContent('Choose the main store: customers browse its menu first.')
  })

  it('uploads a brand image to the website, not to a theme, and says it is uploading', async () => {
    const { site, view } = renderSite()
    const logo = document.querySelector('[data-path="site.brand.logo"]')
    const file = new File(['x'], 'logo.png', { type: 'image/png' })
    fireEvent.change(logo.querySelector('input[type="file"]'), { target: { files: [file] } })
    await waitFor(() => expect(site.uploadImage).toHaveBeenCalledWith('site.brand.logo', file))
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, editorAction: 'upload:site.brand.logo' }} />)
    expect(within(document.querySelector('[data-path="site.brand.logo"]')).getByRole('button', { name: 'Uploading…' })).toBeDisabled()
    expect(within(document.querySelector('[data-path="site.brand.cover"]')).getByRole('button', { name: 'Upload' })).toBeEnabled()
    // the link stays
    expect(within(logo).getByRole('button', { name: 'Use a link' })).toBeInTheDocument()
  })

  it('disables Save while an image uploads, and says why', () => {
    const { view, site } = renderSite({ hasEdits: true })
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    expect(screen.queryByText('Wait for the image to finish uploading to save.')).toBeNull()
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, editorAction: 'upload:site.brand.logo' }} />)
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent('Wait for the image to finish uploading to save.')
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, editorAction: null }} />)
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it('says the upload failed when the API refuses it', async () => {
    const { site } = renderSite({ uploadImage: vi.fn(async () => ({ ok: false, errorCodes: ['file.invalid_type'], limits: {} })) })
    const logo = document.querySelector('[data-path="site.brand.logo"]')
    fireEvent.change(logo.querySelector('input[type="file"]'), { target: { files: [new File(['x'], 'logo.png', { type: 'image/png' })] } })
    await waitFor(() => expect(site.uploadImage).toHaveBeenCalled())
    expect(await within(logo).findByRole('alert')).toHaveTextContent('We couldn’t upload the image. Try again.')
  })
})

// what the franchise's item matching says, under Browse menu first
describe('Item matching notice in Franchise settings', () => {
  const MENU_FIRST = { current: { site: { franchise_store_choice: 'menu_first' } } }
  const matching = (extra) => ({ loading: false, error: false, strategy: 'franchise_key', issues: 38, ...extra })

  it('warns with the total and links to the brand’s Item matching tab when items have no match', () => {
    renderSite({ ...MENU_FIRST, franchiseMatching: matching() })
    const notice = within(franchiseCard()).getByRole('status')
    expect(notice).toHaveTextContent('38 store items have no key or share one.')
    // what it costs, and where to see the coverage
    expect(notice).toHaveTextContent('Customers who choose those stores lose those items from their cart.')
    expect(notice).toHaveTextContent('Open By item in Item matching')
    expect(notice).toHaveAttribute('data-tone', 'warning')
    expect(within(notice).getByRole('link', { name: 'Review in Item matching' })).toHaveAttribute('href', '/stores/brand?id=3&tab=item_matching')
  })

  it('says one item in the singular, and that everything matches with none', () => {
    const { view, site } = renderSite({ ...MENU_FIRST, franchiseMatching: matching({ issues: 1 }) })
    expect(within(franchiseCard()).getByRole('status')).toHaveTextContent('1 store item has no key or shares one.')
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, franchiseMatching: matching({ issues: 0 }) }} />)
    const notice = within(franchiseCard()).getByRole('status')
    expect(notice).toHaveTextContent('No missing or duplicate keys')
    expect(notice).toHaveAttribute('data-tone', 'info')
    // with nothing pending the way to the tab stays
    expect(within(notice).getByRole('link', { name: 'Review coverage' })).toHaveAttribute('href', '/stores/brand?id=3&tab=item_matching')
  })

  it('with a shared menu is informative, without a count, and links to the settings', () => {
    renderSite({ ...MENU_FIRST, franchiseMatching: matching({ strategy: 'shared_menu', issues: null }) })
    const notice = within(franchiseCard()).getByRole('status')
    expect(notice).toHaveTextContent('Items move to another store only if both sell them from the same shared menu.')
    expect(notice).toHaveAttribute('data-tone', 'info')
    expect(notice).not.toHaveTextContent(/\d/)
    expect(within(notice).getByRole('link', { name: 'Item matching settings' })).toHaveAttribute('href', '/stores/brand?id=3&tab=item_matching')
  })

  it('shows nothing with store first, whatever the franchise says', () => {
    renderSite({ current: { site: { franchise_store_choice: 'store_first' } }, franchiseMatching: matching() })
    expect(screen.queryByText(/store items? (has|have) no key/)).toBeNull()
    expect(screen.queryByRole('link', { name: 'Review in Item matching' })).toBeNull()
  })

  it('follows the choice before it is saved', () => {
    const { view, site } = renderSite({ franchiseMatching: matching() })
    expect(screen.queryByText(/store items? (has|have) no key/)).toBeNull()
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, edits: { site: { franchise_store_choice: 'menu_first' } } }} />)
    expect(screen.getByText(/store items? (has|have) no key/)).toBeInTheDocument()
  })

  it.each([
    ['loading', { loading: true, error: false }],
    ['absent', null]
  ])('shows nothing, and the form keeps working, while the answer is %s', (_name, franchiseMatching) => {
    renderSite({ ...MENU_FIRST, franchiseMatching })
    expect(within(franchiseCard()).queryByRole('status')).toBeNull()
    expect(within(franchiseCard()).getByRole('radio', { name: /Browse menu first/ })).toBeChecked()
  })

  it('when it could not be read, says so quietly and offers Retry (only when there is something to retry with)', () => {
    const retry = vi.fn()
    const { view, site } = renderSite({ ...MENU_FIRST, franchiseMatching: { loading: false, error: true, strategy: null, issues: null, retry } })
    const notice = within(franchiseCard()).getByRole('status')
    expect(notice).toHaveTextContent('We couldn’t check item matching.')
    expect(notice).toHaveAttribute('data-tone', 'info')
    fireEvent.click(within(notice).getByRole('button', { name: 'Retry' }))
    expect(retry).toHaveBeenCalledTimes(1)
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, franchiseMatching: { loading: false, error: true, strategy: null, issues: null } }} />)
    expect(within(franchiseCard()).queryByRole('button', { name: 'Retry' })).toBeNull()
    expect(within(franchiseCard()).getByRole('radio', { name: /Browse menu first/ })).toBeChecked()
  })

  it('links to the tab with the main store the website has SAVED as the store to compare with first', () => {
    renderSite({ current: { site: { franchise_store_choice: 'menu_first', main_store: 41 } }, edits: { site: { main_store: 55 } }, franchiseMatching: matching() })
    expect(within(franchiseCard()).getByRole('link', { name: 'Review in Item matching' })).toHaveAttribute('href', '/stores/brand?id=3&tab=item_matching&reference=41')
  })

  it('resolves a main store saved as a slug with the store the editor already loaded, and leaves the reference out when it cannot', () => {
    const { view, site } = renderSite({
      current: { site: { franchise_store_choice: 'menu_first', main_store: 'norte-centro' } },
      mainStoreSelection: { item: { id: 7, slug: 'norte-centro', name: 'Norte Centro' }, loading: false, missing: false, error: false },
      franchiseMatching: matching()
    })
    expect(within(franchiseCard()).getByRole('link', { name: 'Review in Item matching' })).toHaveAttribute('href', '/stores/brand?id=3&tab=item_matching&reference=7')
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, mainStoreSelection: null }} />)
    expect(within(franchiseCard()).getByRole('link', { name: 'Review in Item matching' })).toHaveAttribute('href', '/stores/brand?id=3&tab=item_matching')
  })

  it('leaves the one-store and no-store notices as the only one', () => {
    renderSite({ ...MENU_FIRST, franchiseStoreCount: { total: 1, loading: false, error: false }, franchiseMatching: matching() })
    expect(screen.getByText('With one store, customers go straight to its menu.')).toBeInTheDocument()
    expect(screen.queryByText(/store items? (has|have) no key/)).toBeNull()
  })
})

// The franchise's two screens, as Screen designs shows them
const screens = (() => {
  const next = JSON.parse(JSON.stringify(SCHEMA))
  next.version = FRANCHISE.version
  next.site.$extensions = { ...next.site.$extensions, 'co.ordering.applies_when': { version: 1, groups: FRANCHISE.applies_when } }
  next.components.store_selector = JSON.parse(JSON.stringify(FRANCHISE.components.store_selector))
  next.components.landing = { ...(next.components.landing || {}), base: { ...(next.components.landing?.base || {}), ...JSON.parse(JSON.stringify(FRANCHISE.components.landing.base)) } }
  next.editor.sections.push({
    key: 'screens',
    label: { key: 'BUILDER_THEME_SECTION_SCREENS', default: 'Screen designs' },
    layout: 'cards',
    groups: [FRANCHISE.screens.franchise_home, FRANCHISE.screens.store_selector]
  })
  return next
})()

const renderScreens = ({ franchiseStores, edits = {}, current = {}, site = { 'site.mode': 'franchise', 'site.experience': 'full_website', 'site.tracking_only': false } } = {}) => {
  const setValue = vi.fn()
  const props = { schema: screens, current, edits, fieldErrors: {}, setValue, site, franchiseStores }
  const view = renderWithProviders(<ThemeSchemaEditor {...props} />)
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Theme sections' })).getByRole('button', { name: 'Screen designs' }))
  return { setValue, view, props }
}

const selectorRow = () => document.querySelector(`[data-path="${STORE_SELECTOR_LAYOUT}"]`)
const homeRow = () => document.querySelector('[data-path="components.landing.base.franchise_home"]')
const badged = () => within(selectorRow()).getAllByRole('radio').filter(radio => within(radio).queryByText('Recommended'))
const nameOf = (radio) => radio.textContent

describe('Franchise Screen designs', () => {
  it('shows the franchise home and the store selector with a drawing of each option, only for a franchise', () => {
    const { view } = renderScreens()
    expect(within(homeRow()).getAllByRole('radio')).toHaveLength(9)
    expect(within(homeRow()).getByRole('radio', { name: /Brand with store finder/ })).toBeChecked()
    expect(within(homeRow()).getByRole('radio', { name: /Your store first/ })).not.toBeChecked()
    expect(within(homeRow()).getByRole('radio', { name: /Editorial/ })).not.toBeChecked()
    expect(within(homeRow()).getByRole('radio', { name: /Party Shoppe/ })).not.toBeChecked()
    expect(within(homeRow()).getByRole('radio', { name: /Deals/ })).not.toBeChecked()
    expect(within(homeRow()).getByRole('radio', { name: /Hospitality/ })).not.toBeChecked()
    expect(within(homeRow()).getByRole('radio', { name: /Mosaic/ })).not.toBeChecked()
    expect(within(homeRow()).getByRole('radio', { name: /Neighborhood/ })).not.toBeChecked()
    expect(within(homeRow()).getByRole('radio', { name: /Daypart/ })).not.toBeChecked()
    expect(within(selectorRow()).getAllByRole('radio')).toHaveLength(4)
    expect(within(selectorRow()).getByRole('radio', { name: /Store cards/ })).toBeChecked()
    // each option draws a computer and a phone
    for (const row of [homeRow(), selectorRow()]) {
      for (const radio of within(row).getAllByRole('radio')) {
        const drawing = radio.querySelector('.odc-tc-drawing-screens-picture')
        expect(drawing).not.toBeNull()
        expect(drawing.querySelectorAll(':scope > g')).toHaveLength(2)
        expect(drawing.querySelectorAll('rect').length).toBeGreaterThan(10)
      }
    }
    view.unmount()
    renderScreens({ site: { 'site.mode': 'marketplace', 'site.tracking_only': false } })
    expect(document.querySelector('[data-path="components.store_selector.base.layout"]')).toBeNull()
    expect(document.querySelector('[data-path="components.landing.base.franchise_home"]')).toBeNull()
  })

  it('names the setting «Franchise home», not the Layout of the landing', () => {
    renderScreens()
    expect(within(homeRow()).getByText('Franchise home')).toBeInTheDocument()
    expect(within(homeRow()).queryByText('Layout')).toBeNull()
    expect(within(homeRow()).getByText('The design of your franchise’s home page. Applies with Full Website.')).toBeInTheDocument()
    expect(within(homeRow()).queryByRole('status')).toBeNull()
  })

  it('shows it to a franchise on another experience, with a notice to choose Full Website', () => {
    renderScreens({ site: { 'site.mode': 'franchise', 'site.experience': 'menu_first', 'site.tracking_only': false } })
    expect(within(homeRow()).getAllByRole('radio')).toHaveLength(9)
    expect(within(homeRow()).getByRole('status')).toHaveTextContent('Choose Full Website in Site settings to use it.')
  })

  it.each(['marketplace', 'single_store'])('hides it for a %s website wherever the schema places it', (mode) => {
    // Without its Screen designs card (applies_when), as in a component's Base
    const bare = JSON.parse(JSON.stringify(screens))
    delete bare.site.$extensions['co.ordering.applies_when']
    const node = withFranchiseHome(bare, { 'site.mode': mode }).components.landing.base.franchise_home
    expect(node.$extensions['co.ordering.editor'].hidden).toBe(true)
    // a website of unknown type keeps it as the schema says
    expect(withFranchiseHome(bare, undefined).components.landing.base.franchise_home.$extensions['co.ordering.editor'].hidden).toBeUndefined()
    expect(FRANCHISE_HOME).toBe('components.landing.base.franchise_home')
  })

  it('saves the Editorial home in components.landing.base.franchise_home', () => {
    const { setValue } = renderScreens()
    fireEvent.click(within(homeRow()).getByRole('radio', { name: /Editorial/ }))
    expect(setValue).toHaveBeenCalledWith(['components', 'landing', 'base', 'franchise_home'], 'editorial')
  })

  it('saves the Party Shoppe home in components.landing.base.franchise_home', () => {
    const { setValue } = renderScreens()
    fireEvent.click(within(homeRow()).getByRole('radio', { name: /Party Shoppe/ }))
    expect(setValue).toHaveBeenCalledWith(['components', 'landing', 'base', 'franchise_home'], 'party_shoppe')
  })

  it('saves the Deals home in components.landing.base.franchise_home', () => {
    const { setValue } = renderScreens()
    fireEvent.click(within(homeRow()).getByRole('radio', { name: /Deals/ }))
    expect(setValue).toHaveBeenCalledWith(['components', 'landing', 'base', 'franchise_home'], 'deals')
  })

  it('saves the Hospitality home in components.landing.base.franchise_home', () => {
    const { setValue } = renderScreens()
    fireEvent.click(within(homeRow()).getByRole('radio', { name: /Hospitality/ }))
    expect(setValue).toHaveBeenCalledWith(['components', 'landing', 'base', 'franchise_home'], 'hospitality')
  })

  it('saves the Mosaic home in components.landing.base.franchise_home', () => {
    const { setValue } = renderScreens()
    fireEvent.click(within(homeRow()).getByRole('radio', { name: /Mosaic/ }))
    expect(setValue).toHaveBeenCalledWith(['components', 'landing', 'base', 'franchise_home'], 'mosaic')
  })

  it('saves the Neighborhood home in components.landing.base.franchise_home', () => {
    const { setValue } = renderScreens()
    fireEvent.click(within(homeRow()).getByRole('radio', { name: /Neighborhood/ }))
    expect(setValue).toHaveBeenCalledWith(['components', 'landing', 'base', 'franchise_home'], 'neighborhood')
  })

  it('saves the Daypart home in components.landing.base.franchise_home', () => {
    const { setValue } = renderScreens()
    fireEvent.click(within(homeRow()).getByRole('radio', { name: /Daypart/ }))
    expect(setValue).toHaveBeenCalledWith(['components', 'landing', 'base', 'franchise_home'], 'daypart')
  })

  it('draws the thirteen options differently', () => {
    renderScreens()
    const drawings = [...within(homeRow()).getAllByRole('radio'), ...within(selectorRow()).getAllByRole('radio')]
      .map(radio => radio.querySelector('.odc-tc-drawing-screens-picture').innerHTML.replace(/id="[^"]+"|url\(#[^)]+\)/g, 'clip'))
    expect(new Set(drawings).size).toBe(13)
  })

  it.each([
    [0, 'Store cards', 'You have 0 stores: we recommend Store cards.'],
    [4, 'Store cards', 'You have 4 stores: we recommend Store cards.'],
    [8, 'Store cards', 'You have 8 stores: we recommend Store cards.'],
    [9, 'Nearest store, with Change store', 'You have 9 stores: we recommend Nearest store, with Change store.'],
    [49, 'Nearest store, with Change store', 'You have 49 stores: we recommend Nearest store, with Change store.']
  ])('with %i stores it recommends %s, and the selected layout stays as it is', (total, option, help) => {
    const { setValue } = renderScreens({ franchiseStores: { total, loading: false, error: false } })
    expect(badged()).toHaveLength(1)
    expect(nameOf(badged()[0])).toContain(option)
    expect(within(selectorRow()).getByText(help)).toBeInTheDocument()
    // only a suggestion: the default and the saved value are not touched
    expect(within(selectorRow()).getByRole('radio', { name: /Store cards/ })).toBeChecked()
    expect(setValue).not.toHaveBeenCalled()
    expect(screen.getAllByText('Recommended')).toHaveLength(1)
  })

  it('keeps what the website saved as chosen, whichever layout is recommended', () => {
    renderScreens({ franchiseStores: { total: 49, loading: false, error: false }, current: { components: { store_selector: { base: { layout: 'steps' } } } } })
    expect(within(selectorRow()).getByRole('radio', { name: /Step by step/ })).toBeChecked()
    expect(nameOf(badged()[0])).toContain('Nearest store')
  })

  it('says one store in the singular', () => {
    renderScreens({ franchiseStores: { total: 1, loading: false, error: false } })
    expect(within(selectorRow()).getByText('You have 1 store: we recommend Store cards.')).toBeInTheDocument()
  })

  it.each([
    ['unknown', undefined],
    ['loading', { total: null, loading: true, error: false }],
    ['not readable', { total: null, loading: false, error: true }]
  ])('marks nothing while the number of stores is %s', (_name, franchiseStores) => {
    renderScreens({ franchiseStores })
    expect(screen.queryByText('Recommended')).toBeNull()
    expect(screen.queryByText(/we recommend/)).toBeNull()
    expect(within(selectorRow()).getAllByRole('radio')).toHaveLength(4)
  })
})

describe('withStoreSelectorRecommendation', () => {
  const t = (_key, fallback) => fallback
  it('leaves the schema alone without a count, or a schema without the store selector', () => {
    expect(withStoreSelectorRecommendation(screens, null, t)).toBe(screens)
    expect(withStoreSelectorRecommendation(screens, undefined, t)).toBe(screens)
    expect(withStoreSelectorRecommendation(SCHEMA, 12, t)).toBe(SCHEMA)
  })

  it('does not change the schema’s value, its default or any other node', () => {
    const next = withStoreSelectorRecommendation(screens, 49, t)
    expect(next).not.toBe(screens)
    expect(next.components.store_selector.base.layout.$value).toBe('cards')
    expect(next.components.landing).toBe(screens.components.landing)
    expect(screens.components.store_selector.base.layout.$extensions['co.ordering.editor'].options.some(option => option.badge)).toBe(false)
  })
})
