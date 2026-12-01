import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

import SCHEMA from './themeNodesFixture.json'
import SCREENS from './screensSchemaFixture.json'

// CodeMirror needs a real layout engine; here each language tab is a textarea that reports what is typed.
vi.mock('../../Shared/RichHtmlEditor/CodeEditor', () => ({
  default: ({ label, value, onChange }) => <textarea aria-label={label} defaultValue={value} onChange={(event) => onChange(event.target.value)} />
}))

vi.mock('../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  HtmlEditor: ({ UIComponent, ...props }) => <UIComponent {...props} />
}))

import { CONTROLS, SiteSettingsEditor, ThemeSchemaEditor, locatePath, showsPath } from '../ThemeSchemaEditor'
import { getResetSections } from '../BuilderWebTheme/ThemeEditor'
import { orderBounds, shownValue } from '../ThemeSchemaEditor/SchemaGroup'
import { appliesTo, siteValuesOf } from '../ThemeSchemaEditor/schemaNodes'
import { imageHints } from '../ThemeSchemaEditor/controls'
import { Drawing } from '../ThemeSchemaEditor/drawings'

const renderEditor = (extra = {}) => {
  const setValue = vi.fn()
  const props = { schema: SCHEMA, current: {}, edits: {}, fieldErrors: {}, setValue, ...extra }
  const view = renderWithProviders(<ThemeSchemaEditor {...props} />)
  const rerender = (next) => view.rerender(<ThemeSchemaEditor {...props} {...next} />)
  return { setValue, rerender }
}

// Schema 1.4.0: Screen designs under Website, with the components whose values it shows
const withScreens = ({ appliesWhen = false } = {}) => {
  const schema = JSON.parse(JSON.stringify(SCHEMA))
  schema.version = SCREENS.version
  // which screens each kind of website has, as the schema declares it
  if (appliesWhen) schema.site.$extensions = { ...schema.site.$extensions, 'co.ordering.applies_when': SCREENS.applies_when }
  // a copy: a test that hides one of its groups must not hide it in the tests after it
  schema.editor.sections.push(JSON.parse(JSON.stringify(SCREENS.section)))
  Object.assign(schema.components, SCREENS.components)
  schema.editor.sections.find(section => section.key === 'components').groups.find(group => group.key === 'parts').paths.push(...SCREENS.component_paths)
  return schema
}

const openSection = (name) => fireEvent.click(within(screen.getByRole('navigation', { name: 'Theme sections' })).getByRole('button', { name }))
const rowOf = (path) => document.querySelector(`[data-path="${path}"]`)
const layoutPath = 'components.product_modal.base.layout'
const productLayouts = [
  ['card', /Product card/],
  ['showcase', /Product showcase/],
  ['sheet', /Sheet and two columns/],
  ['steps', /Side panel, step by step/]
]
const deviceDrawings = (element) => [...element.querySelectorAll('.odc-tc-drawing-screens-picture > g')]
  .map(device => device.innerHTML.replace(/id="[^"]+"|url\(#[^)]+\)/g, 'clip'))
const coord = (element, name) => Number(element.getAttribute(name))
const physicalX = (element, x, width = 0) => {
  const transform = element.closest('g[transform]')?.getAttribute('transform')
  if (!transform) return x
  const [scale, , , , shift] = transform.slice('matrix('.length, -1).split(' ').map(Number)
  return shift + scale * (x + width)
}
const left = (element) => physicalX(element, coord(element, 'x'), coord(element, 'width'))

describe('ThemeSchemaEditor', () => {
  it('lists the sections of the editor block by their parent', () => {
    renderEditor()
    const nav = screen.getByRole('navigation', { name: 'Theme sections' })
    expect(within(nav).getByText('Identity')).toBeInTheDocument()
    ;['Colors', 'Typography', 'Components', 'Pages', 'Visibility', 'Images'].forEach(name => {
      expect(within(nav).getByRole('button', { name })).toBeInTheDocument()
    })
    expect(screen.getByRole('heading', { level: 2, name: 'Colors' })).toBeInTheDocument()
    // redesign B3b: the entries are the editor's own (tokens), the one open marked by aria-current
    const colors = within(nav).getByRole('button', { name: 'Colors' })
    expect(colors).toHaveAttribute('aria-current', 'true')
    expect(colors).toHaveClass('odc-te-entry')
  })

  it('edits the theme appearance in Colors', () => {
    const { setValue } = renderEditor()
    const row = within(rowOf('components.theme.base.appearance'))
    expect(row.getByRole('radiogroup', { name: 'Appearance' })).toBeInTheDocument()
    expect(row.getByRole('radio', { name: 'Both' })).toHaveAttribute('aria-checked', 'true')

    fireEvent.click(row.getByRole('radio', { name: 'Light' }))
    expect(setValue).toHaveBeenLastCalledWith(['components', 'theme', 'base', 'appearance'], 'light')
    fireEvent.click(row.getByRole('radio', { name: 'Dark' }))
    expect(setValue).toHaveBeenLastCalledWith(['components', 'theme', 'base', 'appearance'], 'dark')
  })

  it('shows the landing name toggle only for classic and menu, defaults it on and saves an explicit false value', () => {
    const { setValue, rerender } = renderEditor({ schema: withScreens() })
    openSection('Screen designs')

    const path = 'components.landing.base.show_name_with_logo'
    let row = rowOf(path)
    expect(row).not.toBeNull()
    expect(within(row).getByRole('switch', { name: 'Show name next to logo' })).toHaveAttribute('aria-checked', 'true')

    fireEvent.click(within(row).getByRole('switch', { name: 'Show name next to logo' }))
    expect(setValue).toHaveBeenLastCalledWith(['components', 'landing', 'base', 'show_name_with_logo'], false)

    // Reopen from the value a successful save would return, including false rather than dropping it.
    rerender({ current: { components: { landing: { base: { show_name_with_logo: false } } } } })
    row = rowOf(path)
    expect(within(row).getByRole('switch', { name: 'Show name next to logo' })).toHaveAttribute('aria-checked', 'false')

    rerender({ current: { components: { landing: { base: { template: 'magazine', show_name_with_logo: false } } } } })
    expect(rowOf(path)).toBeNull()
    rerender({ current: { components: { landing: { base: { template: 'classic', show_name_with_logo: false } } } } })
    expect(within(rowOf(path)).getByRole('switch', { name: 'Show name next to logo' })).toHaveAttribute('aria-checked', 'false')
  })

  it('shows Screen designs under Website as cards, each with a computer and a phone, without tabs per screen', () => {
    const { setValue, rerender } = renderEditor({ schema: withScreens() })
    const nav = screen.getByRole('navigation', { name: 'Theme sections' })
    const entries = within(nav).getAllByRole('button').map(button => button.textContent)
    expect(entries.indexOf('Screen designs')).toBe(entries.indexOf('Images') + 1)
    openSection('Screen designs')
    expect(screen.getByRole('heading', { level: 2, name: 'Screen designs' })).toBeInTheDocument()
    ;['Product window', 'Header', 'Account invitation', 'Access', 'Store list', 'Store page', 'Home page', 'Order page', 'Checkout', 'Profile', 'Addresses', 'Wallet', 'Promotions', 'My orders', 'Messages', 'Saved cards', 'Sessions', 'Favorites', 'Search', 'Verification', 'New password', 'Help', 'Content pages', 'Ordering home'].forEach(name => expect(screen.getByRole('heading', { name })).toBeInTheDocument())
    expect(screen.queryByRole('tablist')).toBeNull()
    expect(document.querySelectorAll('.odc-tc-drawing-screens')).toHaveLength(63)
    fireEvent.click(within(rowOf('components.header.base.scroll_behavior')).getByRole('radio', { name: /Moves away and comes back/ }))
    expect(setValue).toHaveBeenCalledWith(['components', 'header', 'base', 'scroll_behavior'], 'reveal')
    fireEvent.click(within(rowOf('components.account_invite.base.flow')).getByRole('radio', { name: /Create it in the window/ }))
    expect(setValue).toHaveBeenCalledWith(['components', 'account_invite', 'base', 'flow'], 'in_window')
    const store = rowOf('components.store_page.base.template')
    const direct = within(store).getByRole('radio', { name: /^Direct menu(?!,)/ })
    expect(direct).toHaveAttribute('aria-checked', 'true')
    expect(within(store).getAllByRole('radio')).toHaveLength(4)
    // The fourth option is the same page without the cart column: one surface less on the computer, the phone unchanged
    const noCart = within(store).getByRole('radio', { name: /Direct menu, no cart column/ })
    expect(noCart).toHaveAttribute('aria-checked', 'false')
    expect(noCart).toHaveTextContent('Same as Direct menu, with the cart in a drawer instead of a column.')
    expect(within(noCart).getByText('Computer')).toBeInTheDocument()
    expect(within(noCart).getByText('Phone')).toBeInTheDocument()
    const surfaces = (choice) => choice.querySelectorAll('.odc-tc-screen-surface').length
    expect(surfaces(noCart)).toBe(surfaces(direct) - 1)
    fireEvent.click(noCart)
    expect(setValue).toHaveBeenCalledWith(['components', 'store_page', 'base', 'template'], 'menu_index_no_cart')
    fireEvent.click(within(store).getByRole('radio', { name: /Cover and tabs/ }))
    expect(setValue).toHaveBeenCalledWith(['components', 'store_page', 'base', 'template'], 'classic')
    fireEvent.click(within(store).getByRole('radio', { name: /Visual showcase/ }))
    expect(setValue).toHaveBeenCalledWith(['components', 'store_page', 'base', 'template'], 'showcase')
    // Home page: The menu first is the default; each option has its own computer and phone drawing and saves its value
    const landing = rowOf('components.landing.base.template')
    expect(within(landing).getAllByRole('radio')).toHaveLength(3)
    expect(within(landing).getByRole('radio', { name: /The menu first/ })).toHaveAttribute('aria-checked', 'true')
    expect(within(landing).getByRole('radio', { name: /Refined showcase/ })).toHaveAttribute('aria-checked', 'false')
    expect(within(landing).getByRole('radio', { name: /Restaurant magazine/ })).toHaveAttribute('aria-checked', 'false')
    expect(landing).toHaveTextContent('Applies to Full Website home pages of one store or a franchise.')
    const landingDrawings = within(landing).getAllByRole('radio').map(choice => choice.querySelector('.odc-tc-drawing-screens-picture').innerHTML.replace(/id="[^"]+"|url\(#[^)]+\)/g, 'clip'))
    expect(new Set(landingDrawings).size).toBe(3)
    within(landing).getAllByRole('radio').forEach(choice => {
      expect(within(choice).getByText('Computer')).toBeInTheDocument()
      expect(within(choice).getByText('Phone')).toBeInTheDocument()
    })
    ;[[/Refined showcase/, 'classic'], [/Restaurant magazine/, 'magazine']].forEach(([name, value]) => {
      fireEvent.click(within(landing).getByRole('radio', { name }))
      expect(setValue).toHaveBeenCalledWith(['components', 'landing', 'base', 'template'], value)
    })
    // Back to the default from another choice
    rerender({ current: { components: { landing: { base: { template: 'magazine' } } } } })
    expect(within(rowOf('components.landing.base.template')).getByRole('radio', { name: /Restaurant magazine/ })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(within(rowOf('components.landing.base.template')).getByRole('radio', { name: /The menu first/ }))
    expect(setValue).toHaveBeenLastCalledWith(['components', 'landing', 'base', 'template'], 'menu')
    rerender({ current: {} })
    // Order page: Status and receipt is the default; each option has its own computer and phone drawing and saves its value
    const order = rowOf('components.order_details.base.template')
    expect(within(order).getAllByRole('radio')).toHaveLength(3)
    expect(within(order).getByRole('radio', { name: /Status and receipt/ })).toHaveAttribute('aria-checked', 'true')
    const orderDrawings = within(order).getAllByRole('radio').map(choice => choice.querySelector('.odc-tc-drawing-screens-picture').innerHTML.replace(/id="[^"]+"|url\(#[^)]+\)/g, 'clip'))
    expect(new Set(orderDrawings).size).toBe(3)
    within(order).getAllByRole('radio').forEach(choice => {
      expect(within(choice).getByText('Computer')).toBeInTheDocument()
      expect(within(choice).getByText('Phone')).toBeInTheDocument()
    })
    ;[[/Classic cards/, 'classic'], [/Live tracking/, 'live']].forEach(([name, value]) => {
      fireEvent.click(within(order).getByRole('radio', { name }))
      expect(setValue).toHaveBeenCalledWith(['components', 'order_details', 'base', 'template'], value)
    })
    // Back to the default from another choice
    rerender({ current: { components: { order_details: { base: { template: 'live' } } } } })
    expect(within(rowOf('components.order_details.base.template')).getByRole('radio', { name: /Live tracking/ })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(within(rowOf('components.order_details.base.template')).getByRole('radio', { name: /Status and receipt/ }))
    expect(setValue).toHaveBeenLastCalledWith(['components', 'order_details', 'base', 'template'], 'receipt')
    rerender({ current: {} })
    // Checkout: Two steps is the default; each option has its own computer and phone drawing and saves its value
    const checkout = rowOf('components.checkout.base.template')
    expect(within(checkout).getAllByRole('radio')).toHaveLength(3)
    expect(within(checkout).getByRole('radio', { name: /Two steps/ })).toHaveAttribute('aria-checked', 'true')
    const checkoutDrawings = within(checkout).getAllByRole('radio').map(choice => choice.querySelector('.odc-tc-drawing-screens-picture').innerHTML.replace(/id="[^"]+"|url\(#[^)]+\)/g, 'clip'))
    expect(new Set(checkoutDrawings).size).toBe(3)
    within(checkout).getAllByRole('radio').forEach(choice => {
      expect(within(choice).getByText('Computer')).toBeInTheDocument()
      expect(within(choice).getByText('Phone')).toBeInTheDocument()
    })
    ;[[/One page/, 'single_page'], [/Guided steps/, 'steps']].forEach(([name, value]) => {
      fireEvent.click(within(checkout).getByRole('radio', { name }))
      expect(setValue).toHaveBeenCalledWith(['components', 'checkout', 'base', 'template'], value)
    })
    // Back to the default from another choice
    rerender({ current: { components: { checkout: { base: { template: 'steps' } } } } })
    expect(within(rowOf('components.checkout.base.template')).getByRole('radio', { name: /Guided steps/ })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(within(rowOf('components.checkout.base.template')).getByRole('radio', { name: /Two steps/ }))
    expect(setValue).toHaveBeenLastCalledWith(['components', 'checkout', 'base', 'template'], 'classic')
    rerender({ current: {} })
    // Home: Stores nearby is the default; each option has its own computer and phone drawing and saves its value
    const home = rowOf('components.home_hero.base.template')
    expect(within(home).getAllByRole('radio')).toHaveLength(3)
    expect(within(home).getByRole('radio', { name: /Stores nearby/ })).toHaveAttribute('aria-checked', 'true')
    const homeDrawings = within(home).getAllByRole('radio').map(choice => choice.querySelector('.odc-tc-drawing-screens-picture').innerHTML.replace(/id="[^"]+"|url\(#[^)]+\)/g, 'clip'))
    expect(new Set(homeDrawings).size).toBe(3)
    within(home).getAllByRole('radio').forEach(choice => {
      expect(within(choice).getByText('Computer')).toBeInTheDocument()
      expect(within(choice).getByText('Phone')).toBeInTheDocument()
    })
    ;[[/Banner/, 'hero'], [/Explore/, 'explore']].forEach(([name, value]) => {
      fireEvent.click(within(home).getByRole('radio', { name }))
      expect(setValue).toHaveBeenCalledWith(['components', 'home_hero', 'base', 'template'], value)
    })
    // Back to the default from another choice
    rerender({ current: { components: { home_hero: { base: { template: 'explore' } } } } })
    expect(within(rowOf('components.home_hero.base.template')).getByRole('radio', { name: /Explore/ })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(within(rowOf('components.home_hero.base.template')).getByRole('radio', { name: /Stores nearby/ }))
    expect(setValue).toHaveBeenLastCalledWith(['components', 'home_hero', 'base', 'template'], 'nearby')
    rerender({ current: {} })
    // Profile and Addresses, Wallet and Promotions, My orders and Messages, Saved cards and Sessions, Favorites and Search, Access, Verification and New password, Help and Content pages: each has two options with their own computer and phone drawing; Account sheet, List, All in one page, Coupons, Now and history, Chat with the order, Clear list, This device and the others, One page, Dishes and stores, Checklist, Link check first and Access page are the defaults
    ;[
      ['auth_page', 'Access', /Access page/, 'page', [[/Window/, 'classic']]],
      ['profile', 'Profile', /Account sheet/, 'record', [[/One form/, 'classic']]],
      ['address_list', 'Addresses', /List/, 'classic', [[/Map and list/, 'map_list']]],
      ['wallets', 'Wallet', /All in one page/, 'single_page', [[/Tabs/, 'classic']]],
      ['promotions', 'Promotions', /Coupons/, 'coupon', [[/Offer cards/, 'classic']]],
      ['orders_page', 'My orders', /Now and history/, 'timeline', [[/Tabs and cards/, 'classic']]],
      ['messages_page', 'Messages', /Chat with the order/, 'context', [[/Inbox/, 'classic']]],
      ['saved_cards', 'Saved cards', /Clear list/, 'list', [[/Wallet/, 'wallet']]],
      ['sessions', 'Sessions', /This device and the others/, 'device', [[/Clear list/, 'list']]],
      ['favorites', 'Favorites', /One page/, 'sections', [[/Tabs/, 'classic']]],
      ['business_search', 'Search', /Dishes and stores/, 'dishes', [[/Stores with dishes/, 'classic']]],
      ['user_verification', 'Verification', /Checklist/, 'checklist', [[/Code boxes/, 'classic']]],
      ['reset_password', 'New password', /Link check first/, 'link_check', [[/Form/, 'classic']]],
      ['help', 'Help', /Help center/, 'center', [[/Topic list/, 'topics']]],
      ['cms_page', 'Content pages', /Document with index/, 'document', [[/Clean reading/, 'reading']]]
    ].forEach(([component, , defaultName, defaultValue, others]) => {
      const path = `components.${component}.base.template`
      const row = rowOf(path)
      expect(within(row).getAllByRole('radio')).toHaveLength(2)
      expect(within(row).getByRole('radio', { name: defaultName })).toHaveAttribute('aria-checked', 'true')
      const drawings = within(row).getAllByRole('radio').map(choice => choice.querySelector('.odc-tc-drawing-screens-picture').innerHTML.replace(/id="[^"]+"|url\(#[^)]+\)/g, 'clip'))
      expect(new Set(drawings).size).toBe(2)
      within(row).getAllByRole('radio').forEach(choice => {
        expect(within(choice).getByText('Computer')).toBeInTheDocument()
        expect(within(choice).getByText('Phone')).toBeInTheDocument()
      })
      others.forEach(([name, value]) => {
        fireEvent.click(within(row).getByRole('radio', { name }))
        expect(setValue).toHaveBeenLastCalledWith(['components', component, 'base', 'template'], value)
        // Back to the default from the other choice
        rerender({ current: { components: { [component]: { base: { template: value } } } } })
        expect(within(rowOf(path)).getByRole('radio', { name })).toHaveAttribute('aria-checked', 'true')
        fireEvent.click(within(rowOf(path)).getByRole('radio', { name: defaultName }))
        expect(setValue).toHaveBeenLastCalledWith(['components', component, 'base', 'template'], defaultValue)
        rerender({ current: {} })
      })
    })
    // Help: the support phone, email and hours are text fields of the same card; each saves what is typed
    ;[['contact_phone', 'Support phone', '+1 555 0100'], ['contact_email', 'Support email', 'help@store.test'], ['contact_hours', 'Support hours', 'Mon to Fri, 9:00 to 18:00']].forEach(([key, label, typed]) => {
      const box = within(rowOf(`components.help.base.${key}`)).getByRole('textbox', { name: label })
      expect(box).toHaveValue('')
      fireEvent.change(box, { target: { value: typed } })
      expect(setValue).toHaveBeenLastCalledWith(['components', 'help', 'base', key], typed)
    })
    // Store list: Comparison list is the default; the three options each have their own computer and phone drawing and save their value
    const listing = rowOf('components.business_listing_page.base.layout')
    const choices = within(listing).getAllByRole('radio')
    expect(choices).toHaveLength(3)
    ;['Comparison list', 'Refined grid', 'Featured showcase'].forEach((label, index) => expect(choices[index]).toHaveTextContent(label))
    expect(within(listing).getByRole('radio', { name: /Comparison list/ })).toHaveAttribute('aria-checked', 'true')
    const listingDrawings = within(listing).getAllByRole('radio').map(choice => choice.querySelector('.odc-tc-drawing-screens-picture').innerHTML.replace(/id="[^"]+"|url\(#[^)]+\)/g, 'clip'))
    expect(new Set(listingDrawings).size).toBe(3)
    within(listing).getAllByRole('radio').forEach(choice => {
      expect(within(choice).getByText('Computer')).toBeInTheDocument()
      expect(within(choice).getByText('Phone')).toBeInTheDocument()
    })
    ;[[/Refined grid/, 'grid'], [/Featured showcase/, 'showcase']].forEach(([name, value]) => {
      fireEvent.click(within(listing).getByRole('radio', { name }))
      expect(setValue).toHaveBeenCalledWith(['components', 'business_listing_page', 'base', 'layout'], value)
    })
    // Back to the default from another choice
    rerender({ current: { components: { business_listing_page: { base: { layout: 'showcase' } } } } })
    expect(within(rowOf('components.business_listing_page.base.layout')).getByRole('radio', { name: /Featured showcase/ })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(within(rowOf('components.business_listing_page.base.layout')).getByRole('radio', { name: /Comparison list/ }))
    expect(setValue).toHaveBeenLastCalledWith(['components', 'business_listing_page', 'base', 'layout'], 'list')
    rerender({ current: {} })
  }, 15000) // renders all 37 screen drawings: past 5s on a 4-CPU runner with 3 workers

  it('offers the closed store order and filter layouts with distinct computer and phone drawings for every option', () => {
    const { setValue, rerender } = renderEditor({ schema: withScreens() })
    openSection('Screen designs')
    const base = 'components.business_listing_page.base'
    const fields = [
      ['closed_stores', 'Closed stores', [['last', /At the end/], ['mixed', /Mixed with open stores/]]],
      ['filters', 'Filter shortcuts', [['inline', /Inline/], ['sheet', /In a sheet/]]]
    ]
    const rows = [rowOf(`${base}.layout`), ...fields.map(([key]) => rowOf(`${base}.${key}`))]
    expect([...rows[0].parentElement.querySelectorAll('[data-path]')]).toEqual(rows)
    const drawings = []
    for (const [key, label, values] of fields) {
      const group = screen.getByRole('radiogroup', { name: label })
      const choices = within(group).getAllByRole('radio')
      expect(choices).toHaveLength(values.length)
      values.forEach(([value, name], index) => {
        const choice = within(group).getByRole('radio', { name })
        expect(choice).toBe(choices[index])
        expect(choice).toHaveAttribute('aria-checked', String(index === 0))
        expect(within(choice).getByText('Computer')).toBeInTheDocument()
        expect(within(choice).getByText('Phone')).toBeInTheDocument()
        const devices = deviceDrawings(choice)
        expect(devices).toHaveLength(2)
        drawings.push(devices)
        if (index > 0) {
          fireEvent.click(choice)
          expect(setValue).toHaveBeenLastCalledWith([...base.split('.'), key], value)
        }
      })
    }
    expect(new Set(drawings.map(([computer]) => computer)).size).toBe(4)
    expect(new Set(drawings.map(([, phone]) => phone)).size).toBe(4)

    rerender({ current: { components: { business_listing_page: { base: { closed_stores: 'mixed', filters: 'sheet' } } } } })
    expect(screen.getByRole('radio', { name: /Mixed with open stores/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: /In a sheet/ })).toBeChecked()
  })

  it('shows the Home page settings of the chosen layout, and the order bar for all of them', () => {
    const { setValue, rerender } = renderEditor({ schema: withScreens() })
    openSection('Screen designs')
    const base = 'components.landing.base.'
    const shown = () => ['order_bar', 'classic_title_size', 'classic_section_space', 'menu_title_size', 'menu_hero_media', 'menu_dishes_per_category', 'magazine_display_size', 'magazine_letter_spacing', 'magazine_dish_ticker'].filter(name => rowOf(base + name))
    const forLayout = { classic: ['order_bar', 'classic_title_size', 'classic_section_space'], menu: ['order_bar', 'menu_title_size', 'menu_hero_media', 'menu_dishes_per_category'], magazine: ['order_bar', 'magazine_display_size', 'magazine_letter_spacing', 'magazine_dish_ticker'] }
    // The default layout is The menu first
    expect(shown()).toEqual(forLayout.menu)
    Object.entries(forLayout).forEach(([template, names]) => {
      rerender({ current: { components: { landing: { base: { template } } } } })
      expect(shown()).toEqual(names)
    })
    // The order bar is on by default and keeps an explicit off
    rerender({ current: { components: { landing: { base: { template: 'classic' } } } } })
    const bar = screen.getByRole('switch', { name: 'Order bar on phones' })
    expect(bar).toBeChecked()
    expect(rowOf(base + 'order_bar')).toHaveTextContent('A bar fixed at the bottom of the screen on phones, with whether the store is open and a button to start the order. On the home page it replaces the bottom navigation.')
    fireEvent.click(bar)
    expect(setValue).toHaveBeenLastCalledWith(['components', 'landing', 'base', 'order_bar'], false)
    rerender({ current: { components: { landing: { base: { template: 'classic', order_bar: false } } } } })
    expect(screen.getByRole('switch', { name: 'Order bar on phones' })).not.toBeChecked()
    // Moving dish strip: on by default in Restaurant magazine
    rerender({ current: { components: { landing: { base: { template: 'magazine' } } } } })
    expect(screen.getByRole('switch', { name: 'Moving dish strip' })).toBeChecked()
    // Beside the name: Dishes with prices by default
    rerender({ current: { components: { landing: { base: { template: 'menu' } } } } })
    const media = within(rowOf(base + 'menu_hero_media'))
    expect(media.getByRole('radio', { name: 'Dishes with prices' })).toBeChecked()
    expect(media.getByRole('radio', { name: 'Header photo' })).not.toBeChecked()
    fireEvent.click(media.getByRole('radio', { name: 'Header photo' }))
    expect(setValue).toHaveBeenLastCalledWith(['components', 'landing', 'base', 'menu_hero_media'], 'header_photo')
  })

  it('starts each Home page number at the schema default and offers the schema range, only for computers', () => {
    const { setValue, rerender } = renderEditor({ schema: withScreens() })
    openSection('Screen designs')
    const base = 'components.landing.base.'
    const field = (path, name) => within(rowOf(base + path)).getByRole('spinbutton', { name })
    ;[
      ['classic', 'classic_title_size', 'Name size', 80, 40, 160],
      ['classic', 'classic_section_space', 'Space between sections', 104, 40, 200],
      ['menu', 'menu_title_size', 'Name size', 64, 32, 120],
      ['menu', 'menu_dishes_per_category', 'Dishes per category', 6, 3, 12],
      ['magazine', 'magazine_display_size', 'Largest name size', 180, 80, 320],
      ['magazine', 'magazine_letter_spacing', 'Title letter spacing', 3, 0, 10]
    ].forEach(([template, path, name, value, min, max]) => {
      rerender({ current: { components: { landing: { base: { template } } } } })
      const input = field(path, name)
      expect(input).toHaveValue(value)
      expect(input).toHaveAttribute('min', String(min))
      expect(input).toHaveAttribute('max', String(max))
      fireEvent.change(input, { target: { value: String(max) } })
      expect(setValue).toHaveBeenLastCalledWith(['components', 'landing', 'base', path], max)
    })
  })

  it('shows and saves the Home page values phones have of their own, right after the computer ones', () => {
    const { setValue, rerender } = renderEditor({ schema: withScreens(), current: { components: { landing: { base: { template: 'classic' } } } } })
    openSection('Screen designs')
    const phone = (path) => `components.landing.platforms.mobile_web.${path}`
    const saved = (path) => ['platforms', 'mobile_web', 'components', 'landing', 'base', path]
    ;[
      ['classic', 'classic_title_size', 'Name size (On phones)', 44, 24, 96, 80],
      ['classic', 'classic_section_space', 'Space between sections (On phones)', 64, 24, 120, 104],
      ['menu', 'menu_title_size', 'Name size (On phones)', 40, 24, 80, 64]
    ].forEach(([template, path, name, value, min, max]) => {
      rerender({ current: { components: { landing: { base: { template } } } } })
      const input = within(rowOf(phone(path))).getByRole('spinbutton', { name })
      expect(input).toHaveValue(value)
      expect(input).toHaveAttribute('min', String(min))
      expect(input).toHaveAttribute('max', String(max))
      // next to the computer's value, which keeps its own row, range and save path
      const rows = [...document.querySelectorAll('[data-path]')].map(row => row.getAttribute('data-path'))
      expect(rows.indexOf(phone(path))).toBe(rows.indexOf(`components.landing.base.${path}`) + 1)
      fireEvent.change(input, { target: { value: String(max) } })
      expect(setValue).toHaveBeenLastCalledWith(saved(path), max)
    })
    // the layouts that don't have the value don't show it; a saved phone value is the one shown, and is marked
    rerender({ current: { components: { landing: { base: { template: 'magazine' } } } } })
    expect(document.querySelectorAll('[data-path^="components.landing.platforms"]')).toHaveLength(0)
    rerender({ current: { components: { landing: { base: { template: 'classic' } } }, platforms: { mobile_web: { components: { landing: { base: { classic_title_size: 52 } } } } } } })
    expect(within(rowOf(phone('classic_title_size'))).getByRole('spinbutton', { name: 'Name size (On phones)' })).toHaveValue(52)
    expect(within(rowOf(phone('classic_title_size'))).getByText('Changed')).toBeInTheDocument()
    expect(within(rowOf('components.landing.base.classic_title_size')).queryByText('Changed')).toBeNull()
    // an error the API gives for the phone value marks that row
    rerender({ fieldErrors: { 'platforms.mobile_web.components.landing.base.classic_title_size': 'theme.invalid.out_of_range' } })
    expect(within(rowOf(phone('classic_title_size'))).getByRole('alert')).toBeInTheDocument()
    expect(within(rowOf('components.landing.base.classic_title_size')).queryByRole('alert')).toBeNull()
  })

  it('resets the phone values of Screen designs with the computer ones', () => {
    const reset = getResetSections(withScreens(), { section: 'screens' })
    expect(reset).toContain('components.landing.base.classic_title_size')
    ;['classic_title_size', 'classic_section_space', 'menu_title_size'].forEach(path => {
      expect(reset).toContain(`platforms.mobile_web.components.landing.base.${path}`)
    })
    expect(reset.filter(path => path.startsWith('platforms.'))).toHaveLength(3)
    expect(locatePath(withScreens(), withScreens().editor.sections, 'platforms.mobile_web.components.landing.base.classic_title_size')).toEqual({ section: 'screens', item: null })
  })

  it('draws the three Home page layouts with their own pictures, on the computer and the phone', () => {
    const draw = (variant) => {
      const { container } = renderWithProviders(<Drawing name={`Landing:${variant}`} />)
      const devices = deviceDrawings(container)
      cleanup()
      return devices
    }
    const [classic, menu, magazine] = ['classic', 'menu', 'magazine'].map(draw)
    ;[classic, menu, magazine].forEach(devices => expect(devices).toHaveLength(2))
    ;[0, 1].forEach(device => expect(new Set([classic[device], menu[device], magazine[device]]).size).toBe(3))
    // The order bar of the phone is in all three: a surface with its button at the bottom
    ;[classic, menu, magazine].forEach(([, phone]) => expect(phone).toContain('odc-tc-screen-action'))
    // No colour or size is written into the drawing: only classes of the stylesheet
    ;[classic, menu, magazine].flat().forEach(markup => expect(markup).not.toMatch(/style=|#[0-9a-fA-F]{3,6}\b|fill="|stroke="/))
  })

  it('shows the featured badge switch only in Showcase, defaults to on and keeps an explicit off', () => {
    const { setValue, rerender } = renderEditor({ schema: withScreens() })
    openSection('Screen designs')
    const name = 'Showcase featured badge'
    const current = { components: { business_listing_page: { base: { layout: 'showcase' } } } }
    const badgePath = 'components.business_listing_page.base.showcase_featured_badge'
    expect(screen.queryByRole('switch', { name })).toBeNull()
    rerender({ current })
    const badge = screen.getByRole('switch', { name })
    expect(badge).toBeChecked()
    expect(rowOf(badgePath).previousElementSibling).toBe(rowOf('components.business_listing_page.base.filters'))
    expect(deviceDrawings(rowOf(badgePath))).toHaveLength(0)
    fireEvent.click(badge)
    expect(setValue).toHaveBeenLastCalledWith(badgePath.split('.'), false)
    current.components.business_listing_page.base.showcase_featured_badge = false
    rerender({ current, edits: { components: { business_listing_page: { base: { layout: 'grid' } } } } })
    expect(screen.queryByRole('switch', { name })).toBeNull()
    rerender({ current })
    expect(screen.getByRole('switch', { name })).not.toBeChecked()
  })

  it('offers four product window designs, defaults to Product card and writes the chosen layout', () => {
    const { setValue, rerender } = renderEditor({ schema: withScreens() })
    openSection('Screen designs')
    const layout = within(rowOf(layoutPath))
    const choices = layout.getAllByRole('radio')
    expect(choices).toHaveLength(productLayouts.length)
    productLayouts.forEach(([value, name], index) => {
      const choice = layout.getByRole('radio', { name })
      expect(choice).toBe(choices[index])
      expect(choice).toHaveAttribute('aria-checked', String(value === 'card'))
      if (value !== 'card') {
        fireEvent.click(choice)
        expect(setValue).toHaveBeenLastCalledWith(layoutPath.split('.'), value)
      }
    })
    rerender({ current: { components: { product_modal: { base: { layout: 'sheet' } } } } })
    expect(within(rowOf(layoutPath)).getByRole('radio', { name: /Sheet and two columns/ })).toHaveAttribute('aria-checked', 'true')
  })

  it('shows a different computer and phone drawing for each product window design', () => {
    const drawings = productLayouts.map(([variant]) => {
      const { container } = renderWithProviders(<Drawing name={`ProductModalLayout:${variant}`} />)
      const devices = deviceDrawings(container)
      expect(devices).toHaveLength(2)
      cleanup()
      return devices
    })
    expect(new Set(drawings.map(([computer]) => computer)).size).toBe(4)
    expect(new Set(drawings.map(([, phone]) => phone)).size).toBe(4)

    renderEditor({ schema: withScreens() })
    openSection('Screen designs')
    productLayouts.forEach(([, name], index) => {
      const choice = within(rowOf(layoutPath)).getByRole('radio', { name })
      expect(within(choice).getByText('Computer')).toBeInTheDocument()
      expect(within(choice).getByText('Phone')).toBeInTheDocument()
      expect(deviceDrawings(choice)).toEqual(drawings[index])
    })
  })

  it('shows the product window header background only for sheet and steps', () => {
    const { rerender } = renderEditor({ schema: withScreens() })
    openSection('Components')
    fireEvent.click(screen.getByRole('button', { name: 'Product window' }))
    const backgroundPath = 'components.product_modal.base.header_background'
    expect(rowOf(backgroundPath)).toBeNull()
    productLayouts.forEach(([layout]) => {
      rerender({ edits: { components: { product_modal: { base: { layout } } } } })
      expect(Boolean(rowOf(backgroundPath))).toBe(layout === 'sheet' || layout === 'steps')
    })
  })

  it('preserves inherited Search bar controls during an unrelated edit and refreshes a changed dependency', () => {
    const schema = withScreens()
    const { radius, animated, speed } = schema.components.input.base
    const motion = editor => ({ $type: speed.$type, $value: speed.$value, $extensions: { 'co.ordering.editor': editor } })
    schema.components.search_bar = {
      base: { radius, animated, speed: motion({ visible_if: { path: 'components.search_bar.base.animated', op: 'neq', value: false } }) },
      $extensions: { 'co.ordering': { inherits: 'input' }, 'co.ordering.editor': { label: { default: 'Search bar' } } }
    }
    schema.editor.sections.find(section => section.key === 'components').groups.find(group => group.key === 'parts').paths.push('components.search_bar')
    const path = 'components.search_bar.base'
    const { rerender } = renderEditor({
      schema,
      resolutionFromSaved: true,
      current: { components: { input: { base: { radius: '{radius.xl}', animated: false } } } },
      resolved: { components: { search_bar: { base: { radius: 20, animated: false } } } },
      sources: { [`${path}.radius`]: 'inherited', [`${path}.animated`]: 'inherited' },
      aliases: { [`${path}.radius`]: '{radius.xl}' },
      edits: { tokens: { color: { primary: '#00AA00' } } }
    })
    openSection('Components')
    fireEvent.click(screen.getByRole('button', { name: 'Search bar' }))
    const radiusControl = () => within(rowOf(`${path}.radius`)).getByRole('combobox')
    const inheritedRadius = chosenOf(radiusControl())
    expect(inheritedRadius).toMatch(/^High/)
    expect(rowOf(`${path}.speed`)).toBeNull()
    rerender({ edits: { components: { input: { base: { animated: true, radius: '{radius.sm}' } } } } })
    expect(chosenOf(radiusControl())).not.toBe(inheritedRadius)
    expect(rowOf(`${path}.speed`)).toBeVisible()
  })

  it('shows Inside for card and showcase and restores saved Tabs when a layout supports them', () => {
    const current = {
      components: { product_modal: { base: { layout: 'sheet' }, scope: { tabs: { base: { text: '{typography.h3}' } } } } }
    }
    const { rerender, setValue } = renderEditor({ schema: withScreens(), current })
    openSection('Components')
    fireEvent.click(screen.getByRole('button', { name: /^Product window/ }))
    const inside = () => screen.queryByRole('tab', { name: 'Inside' })
    const editLayout = (layout) => rerender({ edits: { components: { product_modal: { base: { layout } } } } })
    expect(inside()).toBeNull()
    editLayout('steps')
    expect(inside()).toBeNull()
    editLayout('card')
    expect(inside()).toBeInTheDocument()
    editLayout('showcase')
    fireEvent.click(inside())
    const tabs = screen.getByRole('radiogroup', { name: 'Component' })
    expect(within(tabs).getByRole('radio', { name: /Tabs/ })).toBeChecked()
    const text = within(rowOf('components.tabs.base.text')).getByRole('combobox')
    expect(chosenOf(text)).toMatch(/Heading 3/)
    editLayout('sheet')
    expect(inside()).toBeNull()
    expect(rowOf('components.tabs.base.text')).toBeNull()
    editLayout('showcase')
    expect(chosenOf(within(rowOf('components.tabs.base.text')).getByRole('combobox'))).toMatch(/Heading 3/)
    expect(setValue).not.toHaveBeenCalled()
  })

  it('omits a conditional component from Inside while another scoped component remains visible', () => {
    const schema = withScreens()
    schema.components.product_modal.scope.button = {}
    const { rerender } = renderEditor({ schema })
    openSection('Components')
    fireEvent.click(screen.getByRole('button', { name: 'Product window' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Inside' }))
    const choices = screen.getByRole('radiogroup', { name: 'Component' })
    expect(within(choices).getByRole('radio', { name: 'Tabs' })).toBeChecked()
    rerender({ edits: { components: { product_modal: { base: { layout: 'sheet' } } } } })
    expect(within(choices).queryByRole('radio', { name: 'Tabs' })).toBeNull()
    expect(within(choices).getByRole('radio', { name: 'Button' })).toBeChecked()
  })

  it('keeps device labels in the SVG’s left-to-right order while letting each label determine its own direction', () => {
    renderWithProviders(<div dir='rtl'><Drawing name='ProductModalLayout:showcase' /></div>)
    const computer = screen.getByText('Computer')
    const phone = screen.getByText('Phone')
    expect(computer.parentElement).toHaveAttribute('dir', 'ltr')
    expect(computer.parentElement.firstElementChild).toBe(computer)
    expect(computer.nextElementSibling).toBe(phone)
    expect(computer).toHaveAttribute('dir', 'auto')
    expect(phone).toHaveAttribute('dir', 'auto')
  })

  it.each([false, true])('matches Store list filter placement on both devices with rtl=%s', (rtl) => {
    const { container } = renderWithProviders(
      <><Drawing name='BusinessListingFilters:inline' /><Drawing name='BusinessListingFilters:sheet' /></>,
      { theme: { rtl } }
    )
    const [inline, sheet] = container.querySelectorAll('.odc-tc-drawing-screens-picture')
    const [inlineDesktop, inlinePhone] = inline.querySelectorAll(':scope > g')
    const [sheetDesktop, sheetPhone] = sheet.querySelectorAll(':scope > g')
    const firstChip = inlineDesktop.querySelector('.odc-tc-screen-fill')
    const inlineSearch = inlineDesktop.querySelector('.odc-tc-screen-ghost')
    const [search, trigger] = [...sheetDesktop.querySelectorAll('.odc-tc-screen-ghost')]
      .sort((a, b) => coord(b, 'width') - coord(a, 'width'))
    const desktopPanel = sheetDesktop.querySelector('.odc-tc-screen-surface')
    const desktopFrame = sheetDesktop.querySelector('.odc-tc-screen-frame')
    const desktopEnd = coord(desktopFrame, 'x') + coord(desktopFrame, 'width')
    if (rtl) {
      expect(left(desktopPanel)).toBe(coord(desktopFrame, 'x'))
      expect(left(firstChip)).toBeGreaterThan(left(inlineSearch))
      expect(left(trigger)).toBeGreaterThan(left(search))
    } else {
      expect(left(desktopPanel) + coord(desktopPanel, 'width')).toBe(desktopEnd)
      expect(left(firstChip)).toBeLessThan(left(inlineSearch))
      expect(left(trigger)).toBeLessThan(left(search))
    }
    expect(coord(inlinePhone.querySelector('.odc-tc-screen-fill'), 'y')).toBeGreaterThan(coord(inlinePhone.querySelector('.odc-tc-screen-ghost'), 'y'))
    const phonePanel = sheetPhone.querySelector('.odc-tc-screen-surface')
    const phoneFrame = sheetPhone.querySelector('.odc-tc-screen-frame')
    expect(coord(phonePanel, 'y')).toBeGreaterThan(coord(phoneFrame, 'y'))
    expect(coord(phonePanel, 'y') + coord(phonePanel, 'height')).toBe(coord(phoneFrame, 'y') + coord(phoneFrame, 'height'))
  })

  it.each([false, true])('draws the closed-store order in reading direction with rtl=%s', (rtl) => {
    const { container } = renderWithProviders(<Drawing name='BusinessListingClosedStores:last' />, { theme: { rtl } })
    const [desktop, phone] = container.querySelectorAll('.odc-tc-drawing-screens-picture > g')
    const row = [...desktop.querySelectorAll('.odc-tc-screen-chip, .odc-tc-screen-thumb')].slice(3)
    const readingOrder = (a, b) => rtl ? b - a : a - b
    row.sort((a, b) => readingOrder(left(a), left(b)))
    const closed = card => card.classList.contains('odc-tc-screen-thumb')
    expect(row.map(closed)).toEqual([false, true, true])
    const clocks = [...desktop.querySelectorAll('circle')].map(clock => physicalX(clock, coord(clock, 'cx'))).sort(readingOrder)
    expect(clocks).toHaveLength(2)
    row.slice(1).forEach((card, index) => {
      expect(clocks[index]).toBeGreaterThan(left(card))
      expect(clocks[index]).toBeLessThan(left(card) + coord(card, 'width'))
    })
    const phoneCards = [...phone.querySelectorAll('.odc-tc-screen-chip, .odc-tc-screen-thumb')]
    expect(phoneCards.map(closed)).toEqual([false, false, true])
  })

  it('draws the instructions disclosure closed on both devices for Product card and Product showcase', () => {
    renderEditor({ schema: withScreens() })
    openSection('Screen designs')
    const layout = within(rowOf(layoutPath))
    for (const name of [/Product card/, /Product showcase/]) {
      const choice = layout.getByRole('radio', { name })
      const devices = choice.querySelectorAll('.odc-tc-drawing-screens-picture > g')
      expect(devices).toHaveLength(2)
      for (const device of devices) {
        // The downward chevron is the disclosure affordance on the closed instructions row.
        expect(device.querySelector('path[d$=" l2 2 2 -2"]'), choice.textContent).toBeInTheDocument()
      }
    }
  })

  it('defaults the Required badge style to Neutral', () => {
    renderEditor({ schema: withScreens() })
    openSection('Components')
    fireEvent.click(screen.getByRole('button', { name: 'Product option' }))
    const required = rowOf('components.product_option.slots.required')
    expect(within(required).getByRole('combobox', { name: /Required: Style/ })).toHaveTextContent('Neutral')
  })

  it('leaves out the product window’s navigation style and the store header’s closed notice', () => {
    renderEditor({ schema: withScreens() })
    openSection('Components')
    fireEvent.click(screen.getByRole('button', { name: 'Product window' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Pieces' }))
    const navigation = rowOf('components.product_modal.slots.navigation')
    expect(within(navigation).getByLabelText('Navigation: Size')).toBeInTheDocument()
    expect(within(navigation).queryByLabelText(/variant|style/i)).toBeNull()
    expect(within(navigation).getByText('Sets the size of the group tabs or chips.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Store header' }))
    expect(rowOf('components.business_header.base.overlay')).not.toBeNull()
    expect(rowOf('components.business_header.base.closed_text')).toBeNull()
    expect(rowOf('components.business_header.base.closed_color')).toBeNull()
    // The store list's Base keeps its rows but not the layout Screen designs shows
    fireEvent.click(screen.getByRole('button', { name: 'Store list page' }))
    expect(rowOf('components.business_listing_page.base.rows')).not.toBeNull()
    expect(rowOf('components.business_listing_page.base.layout')).toBeNull()
  })

  it('leaves out of a component’s Base what a section of cards already shows (Screen designs), and keeps the rest', () => {
    renderEditor({ schema: withScreens() })
    openSection('Components')
    fireEvent.click(screen.getByRole('button', { name: 'Header' }))
    expect(rowOf('components.header.base.background')).not.toBeNull()
    expect(rowOf('components.header.base.scroll_behavior')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Product window' }))
    expect(rowOf('components.product_modal.base.layout')).toBeNull()
    expect(rowOf('components.product_modal.base.missing_choices')).toBeNull()
    // Hidden in its section, a value shows in Base again
    cleanup()
    const schema = withScreens()
    schema.editor.sections.find(section => section.key === 'screens').groups.find(group => group.key === 'header').hidden = true
    renderEditor({ schema })
    openSection('Components')
    fireEvent.click(screen.getByRole('button', { name: 'Header' }))
    expect(rowOf('components.header.base.scroll_behavior')).not.toBeNull()
  })

  it('draws each screen design by its name and variant, a computer and a phone that differ between variants', () => {
    const draw = (name) => {
      const { container } = renderWithProviders(<Drawing name={name} />)
      // Without the clip ids, which change on each render
      const html = container.innerHTML.replace(/id="[^"]+"|url\(#[^)]+\)/g, 'clip')
      cleanup()
      return html
    }
    ;[['ProductModalLayout', 'sheet', 'steps'], ['ProductModalMissing', 'jump', 'guide'], ['HeaderScroll', 'fixed', 'reveal'], ['AccountInvite', 'signup_form', 'in_window'], ['AuthPage', 'classic', 'page'], ['StorePage', 'classic', 'menu_index'], ['BusinessListing', 'list', 'showcase'], ['Landing', 'menu', 'magazine'], ['OrderDetails', 'receipt', 'live'], ['Checkout', 'classic', 'steps'], ['Profile', 'classic', 'record'], ['AddressList', 'classic', 'map_list'], ['Wallets', 'classic', 'single_page'], ['Promotions', 'classic', 'coupon'], ['MyOrders', 'classic', 'timeline'], ['Messages', 'classic', 'context'], ['SavedCards', 'list', 'wallet'], ['Sessions', 'list', 'device'], ['Favorites', 'classic', 'sections'], ['BusinessSearch', 'classic', 'dishes'], ['UserVerification', 'classic', 'checklist'], ['ResetPassword', 'classic', 'link_check'], ['Help', 'topics', 'center'], ['CmsPage', 'reading', 'document'], ['HomeHero', 'hero', 'explore']].forEach(([name, first, second]) => {
      const one = draw(`${name}:${first}`)
      const other = draw(`${name}:${second}`)
      expect(one).toContain('odc-tc-drawing-screens')
      expect(one).toContain('Computer')
      expect(one).toContain('Phone')
      expect(one).not.toEqual(other)
      // Both spellings name the same drawing; an unknown variant is the first one
      expect(draw(`${name}.${second}`)).toEqual(other)
      expect(draw(`${name}:unknown`)).toEqual(one)
    })
    // Store list: grid is a third drawing, apart from the list (the default) and the showcase
    expect(new Set(['list', 'grid', 'showcase'].map(variant => draw(`BusinessListing:${variant}`))).size).toBe(3)
    expect(draw('ScreenNobodyDrew:sheet')).toBe('')
  })

  it('shows a color with the text on it in one row, with their contrast', () => {
    renderEditor()
    const row = rowOf('tokens.color.primary')
    expect(within(row).getByLabelText('Primary')).toBeInTheDocument()
    expect(within(row).getByLabelText('Text on Primary')).toBeInTheDocument()
    expect(within(row).getByText(/:1 · /)).toBeInTheDocument()
    // redesign B3b: the contrast badge says its level in words, on tokens
    expect(within(row).getByText(/:1 · /)).toHaveClass('odc-te-contrast')
    expect(rowOf('tokens.color.on_primary')).toBeNull()
  })

  it('saves a token color where the theme keeps it, and resets it', () => {
    const { setValue, rerender } = renderEditor()
    fireEvent.change(within(rowOf('tokens.color.primary')).getByLabelText('Primary'), { target: { value: '#ff0000' } })
    expect(setValue).toHaveBeenCalledWith(['tokens', 'color', 'primary'], '#FF0000')
    rerender({ edits: { tokens: { color: { primary: '#FF0000' } } } })
    fireEvent.click(within(rowOf('tokens.color.primary')).getByRole('button', { name: 'Restore Primary to its default' }))
    expect(setValue).toHaveBeenCalledWith(['tokens', 'color', 'primary'], null)
  })

  it('switches a visibility key with dots in it', () => {
    const { setValue } = renderEditor()
    openSection('Visibility')
    expect(rowOf('visibility.header.cart')).toBeNull()
    // The chevron is hidden: the card's toggle keeps its name, and says whether it is open
    const header = screen.getByRole('button', { name: 'Header' })
    expect(header).toHaveAttribute('aria-expanded', 'false')
    expect(header.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(header).toHaveClass('odc-te-fold') // redesign B3b
    fireEvent.click(header)
    expect(header).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(within(rowOf('visibility.header.cart')).getByRole('switch', { name: 'Cart button' }))
    expect(setValue).toHaveBeenCalledWith(['visibility', 'header.cart'], false)
  })

  it('shows what is only on a page in that page, under its sections, not in Visibility', () => {
    const { setValue, rerender } = renderEditor()
    openSection('Visibility')
    expect(screen.queryByRole('button', { name: 'Home' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Checkout' })).toBeNull()
    openSection('Pages')
    const shows = screen.getByRole('button', { name: 'What this page shows' })
    expect(rowOf('pages.home.sections').compareDocumentPosition(shows) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    fireEvent.click(shows)
    fireEvent.click(within(rowOf('visibility.home.hero.title')).getByRole('switch'))
    expect(setValue).toHaveBeenCalledWith(['visibility', 'home.hero.title'], false)
    // The page is marked changed in the list for what its groups change
    const list = screen.getByRole('navigation', { name: 'Pages' })
    expect(within(list).queryByText('Changed')).toBeNull()
    rerender({ edits: { visibility: { 'home.hero.title': false } } })
    expect(within(list).getByText('Changed')).toBeInTheDocument()
  })

  it('switches what phones show, starting as the website has it on phones', () => {
    const { setValue, rerender } = renderEditor()
    openSection('Pages')
    fireEvent.click(screen.getByRole('button', { name: 'What this page shows' }))
    // Hidden on all screens, shown on phones by default
    expect(within(rowOf('visibility.home.hero.logo')).getByRole('switch')).not.toBeChecked()
    expect(screen.getByRole('tab', { name: 'On phones' })).toHaveClass('odc-tab') // redesign B3b: P/Tabs
    fireEvent.click(screen.getByRole('tab', { name: 'On phones' }))
    const logo = within(rowOf('visibility.home.hero.logo')).getByRole('switch')
    expect(logo).toBeChecked()
    fireEvent.click(logo)
    expect(setValue).toHaveBeenCalledWith(['platforms', 'mobile_web', 'visibility', 'home.hero.logo'], false)
    rerender({ edits: { platforms: { mobile_web: { visibility: { 'home.hero.logo': false } } } } })
    expect(within(screen.getByRole('tab', { name: /On phones/ })).getByText('Changed')).toBeInTheDocument()
    fireEvent.click(within(rowOf('visibility.home.hero.logo')).getByRole('button', { name: 'Restore Banner logo to its default' }))
    expect(setValue).toHaveBeenLastCalledWith(['platforms', 'mobile_web', 'visibility', 'home.hero.logo'], null)

    // In Visibility, a key without a value for phones follows all screens
    openSection('Visibility')
    fireEvent.click(screen.getByRole('tab', { name: 'On phones' }))
    fireEvent.click(screen.getByRole('button', { name: 'Header' }))
    const cart = within(rowOf('visibility.header.cart')).getByRole('switch', { name: 'Cart button' })
    expect(cart).toBeChecked()
    fireEvent.click(cart)
    expect(setValue).toHaveBeenLastCalledWith(['platforms', 'mobile_web', 'visibility', 'header.cart'], false)
  })

  it('opens the page that shows a value a page’s group has, on any screen', () => {
    const sections = SCHEMA.editor.sections
    expect(locatePath(SCHEMA, sections, 'visibility.home.hero.logo')).toEqual({ section: 'pages', item: 'pages.home' })
    expect(locatePath(SCHEMA, sections, 'platforms.mobile_web.visibility.home.hero.logo')).toEqual({ section: 'pages', item: 'pages.home' })
    expect(locatePath(SCHEMA, sections, 'platforms.mobile_web.visibility.header.cart')).toEqual({ section: 'visibility', item: null })
  })

  it('resets a page with the groups it shows, on all screens and on phones', () => {
    const reset = getResetSections(SCHEMA, { section: 'pages', item: 'pages.home' })
    expect(reset).toEqual([
      'pages.home',
      'platforms.mobile_web.pages.home',
      'visibility.home.hero.logo',
      'visibility.home.hero.title',
      'platforms.mobile_web.visibility.home.hero.logo',
      'platforms.mobile_web.visibility.home.hero.title'
    ])
    expect(getResetSections(SCHEMA, { section: 'pages', item: 'pages.not_found' })).toEqual(['pages.not_found', 'platforms.mobile_web.pages.not_found'])
  })

  it('resets in Visibility only what it shows, on all screens and on phones', () => {
    const reset = getResetSections(SCHEMA, { section: 'visibility' })
    expect(reset).toContain('visibility.header.cart')
    expect(reset).toContain('platforms.mobile_web.visibility.header.cart')
    expect(reset).not.toContain('visibility')
    // A group whose pages the schema doesn't have (confirmation) stays
    expect(reset).toContain('visibility.confirmation.order.eta')
    expect(reset.filter(path => /visibility\.(home|checkout)\./.test(path))).toEqual([])
    expect(reset.filter(path => path.startsWith('platforms.')).length).toBe(reset.length / 2)
  })

  it('shows a component’s parts as tabs and its cards where their values are', () => {
    renderEditor()
    openSection('Components')
    const tabs = screen.getByRole('tablist', { name: 'Button parts' })
    expect(tabs).toHaveClass('odc-tabs-list') // redesign B3b: P/Tabs
    expect(within(tabs).getByRole('tab', { name: 'Base' })).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(within(tabs).getByRole('tab', { name: 'Colors and styles' }))
    expect(screen.getByRole('heading', { name: 'Button colors' })).toBeInTheDocument()
    const primary = rowOf('components.button.colors.primary')
    expect(within(primary).getByRole('button', { name: /Primary: Fill/ })).toBeInTheDocument()
    expect(within(primary).getByRole('button', { name: /Primary: Text on fill/ })).toBeInTheDocument()
  })

  it('shows a value a component’s card holds only in that card, after the plain rows', () => {
    renderEditor()
    openSection('Components')
    expect(document.querySelectorAll('[data-path="components.button.base.animated"]')).toHaveLength(1)
    const motion = screen.getByRole('heading', { name: 'Motion' })
    expect(rowOf('components.button.base.radius').compareDocumentPosition(motion) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('picks a level with its amount, or a custom number in the node’s range', async () => {
    const { setValue, rerender } = renderEditor()
    openSection('Components')
    const select = within(rowOf('components.button.base.icon_gap')).getByRole('combobox')
    // redesign B3b (controls): P/Select: its options are in the listbox it opens
    expect(select).toHaveClass('odc-select-trigger')
    fireEvent.click(select)
    expect(await screen.findByRole('option', { name: /Small · \d+/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('option', { name: 'Custom' }))
    expect(setValue).toHaveBeenCalledWith(['components', 'button', 'base', 'icon_gap'], expect.any(Number))
    rerender({ edits: { components: { button: { base: { icon_gap: 200 } } } } })
    expect(within(rowOf('components.button.base.icon_gap')).getByRole('spinbutton')).toHaveAttribute('max', '96')
  })

  it('says which props follow Identity, and takes a custom one back to it', () => {
    const { setValue, rerender } = renderEditor()
    openSection('Components')
    expect(within(rowOf('components.button.base.radius')).getByText('From Identity')).toBeInTheDocument()
    expect(within(rowOf('components.button.base.icon_gap')).queryByText('From Identity')).toBeNull()
    rerender({ edits: { components: { button: { base: { radius: '{radius.lg}' } } } } })
    const row = rowOf('components.button.base.radius')
    expect(within(row).getByText('Custom')).toBeInTheDocument()
    fireEvent.click(within(row).getByRole('button', { name: 'Rounding: back to Identity' }))
    expect(setValue).toHaveBeenCalledWith(['components', 'button', 'base', 'radius'], null)
  })

  it('shows a token as what it resolves to, not as the alias naming itself', () => {
    const h1 = { size: 34, line: 1.24, weight: 700 }
    renderEditor({ resolved: { tokens: { typography: { h1 } } }, aliases: { 'tokens.typography.h1': '{typography.h1}' } })
    openSection('Typography')
    const row = rowOf('tokens.typography.h1')
    expect(within(row).getByRole('spinbutton', { name: 'Heading 1: Size' })).toHaveValue(34)
    expect(within(row).getByRole('spinbutton', { name: 'Heading 1: Line height' })).toHaveValue(1.24)
  })

  it('shows the value a component inherits as its level, until the theme sets its own', () => {
    const resolved = { tokens: { radius: { md: 10, xl: 20 } }, components: { business_card: { base: { radius: 20 } } } }
    const { rerender } = renderEditor({ resolved, sources: { 'components.business_card.base.radius': 'inherited' } })
    openSection('Components')
    fireEvent.click(screen.getByRole('button', { name: 'Store card' }))
    const select = within(rowOf('components.business_card.base.radius')).getByRole('combobox')
    // redesign B3b (controls): the chosen option is the text of the P/Select trigger
    expect(chosenOf(select)).toBe('High · 20')
    // The alias resolve names wins over guessing it from the amount
    rerender({ resolved: { ...resolved, tokens: { radius: { md: 10, lg: 20, xl: 20 } } }, aliases: { 'components.business_card.base.radius': '{radius.xl}' } })
    const named = within(rowOf('components.business_card.base.radius')).getByRole('combobox')
    expect(chosenOf(named)).toBe('High · 20')
    rerender({ resolved, edits: { components: { business_card: { base: { radius: '{radius.sm}' } } } } })
    const own = within(rowOf('components.business_card.base.radius')).getByRole('combobox')
    expect(chosenOf(own)).toMatch(/^Slight/)
  })

  it('says where a value comes from, as resolve serves it, and names fonts by family', async () => {
    renderEditor({ sources: { 'components.business_card.base.radius': 'inherited' }, format: { fonts: { montserrat: 'Montserrat', archivo: 'Archivo Narrow' } } })
    openSection('Components')
    fireEvent.click(screen.getByRole('button', { name: 'Store card' }))
    const row = rowOf('components.business_card.base.radius')
    expect(within(row).getByText('From Content container')).toBeInTheDocument()
    openSection('Typography')
    // redesign B3b (controls): the fonts are the options of the P/Select listbox
    fireEvent.click(within(rowOf('tokens.font.body')).getByRole('combobox'))
    expect(await screen.findByRole('option', { name: 'Archivo Narrow' })).toBeInTheDocument()
  })

  it('shows a node only while its condition holds', () => {
    const { rerender } = renderEditor()
    openSection('Components')
    fireEvent.click(screen.getByRole('button', { name: 'Tabs' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Styles' }))
    expect(rowOf('components.tabs.variants.pill.gap')).not.toBeNull()
    expect(rowOf('components.tabs.variants.pill.joined')).toBeNull()
    rerender({ edits: { components: { tabs: { variants: { pill: { gap: '{space.none}' } } } } } })
    expect(rowOf('components.tabs.variants.pill.joined')).not.toBeNull()
    // redesign B3b: a part's choices are a P/RadioGroup; choosing one shows its values
    const styles = screen.getByRole('radiogroup', { name: 'Styles' })
    expect(styles).toHaveClass('odc-radiogroup')
    expect(within(styles).getByRole('radio', { name: 'Pill' })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(within(styles).getByRole('radio', { name: 'Underline' }))
    expect(rowOf('components.tabs.variants.pill.gap')).toBeNull()
    expect(rowOf('components.tabs.variants.underline.indicator')).not.toBeNull()
  })

  it('edits a component inside a group from the component, saved in the group', async () => {
    const { setValue } = renderEditor()
    openSection('Components')
    fireEvent.click(screen.getByRole('button', { name: 'Category tabs' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Inside' }))
    expect(screen.getByRole('radiogroup', { name: 'Component' })).toHaveClass('odc-radiogroup') // redesign B3b
    const tabs = screen.getByRole('tablist', { name: 'Tabs parts' })
    fireEvent.click(within(tabs).getByRole('tab', { name: 'Base' }))
    const row = rowOf('components.tabs.base.text')
    expect(within(row).getByText('From Tabs')).toBeInTheDocument()
    // redesign B3b (controls): picked from the P/Select listbox
    fireEvent.click(within(row).getByRole('combobox'))
    fireEvent.click(await screen.findByRole('option', { name: 'Heading 3' }))
    expect(setValue).toHaveBeenCalledWith(['components', 'category_tabs', 'scope', 'tabs', 'base', 'text'], '{typography.h3}')
  })

  it('saves a page’s footer on a platform under the platform', () => {
    const { setValue } = renderEditor()
    openSection('Pages')
    expect(screen.getByRole('radio', { name: 'As on the whole website (shown)' })).toBeChecked()
    fireEvent.click(screen.getByRole('tab', { name: 'On phones' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Hide' }))
    expect(setValue).toHaveBeenCalledWith(['platforms', 'mobile_web', 'pages', 'home', 'footer'], false)
    expect(screen.getByRole('radio', { name: 'As on all screens (shown)' })).toBeInTheDocument()
  })

  it('orders a page’s sections on phones only after its switch copies them', () => {
    const { setValue, rerender } = renderEditor()
    openSection('Pages')
    fireEvent.click(screen.getByRole('tab', { name: 'On phones' }))
    expect(screen.getByText('Phones show them as on all screens.')).toBeInTheDocument()
    expect(screen.queryAllByRole('button', { name: /^Move .* down$/ })).toHaveLength(0)
    expect(screen.getByRole('switch', { name: 'Order and hide them differently on phones' })).toHaveClass('odc-switch') // redesign B3b: P/Switch
    fireEvent.click(screen.getByRole('switch', { name: 'Order and hide them differently on phones' }))
    expect(setValue).toHaveBeenCalledWith(['platforms', 'mobile_web', 'pages', 'home', 'sections'], expect.arrayContaining([{ key: 'hero', visible: true }]))
    rerender({ edits: { platforms: { mobile_web: { pages: { home: { sections: [{ key: 'hero', visible: true }] } } } } } })
    expect(screen.getAllByRole('button', { name: /^Move .* down$/ }).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('switch', { name: 'Order and hide them differently on phones' }))
    expect(setValue).toHaveBeenLastCalledWith(['platforms', 'mobile_web', 'pages', 'home', 'sections'], null)
  })

  it('moves a page’s sections within their block', () => {
    const { setValue } = renderEditor()
    openSection('Pages')
    fireEvent.click(screen.getAllByRole('button', { name: /^Move .* down$/ })[0])
    expect(setValue).toHaveBeenCalledWith(['pages', 'home', 'sections'], expect.arrayContaining([expect.objectContaining({ key: expect.any(String), visible: true })]))
    // redesign B3b: the arrows are P/IconButton, the move is announced, and a section's switch is a P/Switch
    expect(screen.getAllByRole('button', { name: /^Move .* down$/ })[0]).toHaveClass('odc-btn')
    expect(screen.getByText('Custom order banner is now number 2 in its block.')).toBeInTheDocument()
    const show = screen.getByRole('switch', { name: 'Show Log-in block on phones' })
    expect(show).toHaveClass('odc-switch')
    fireEvent.click(show)
    expect(setValue).toHaveBeenLastCalledWith(['pages', 'home', 'sections'], expect.arrayContaining([{ key: 'login_account', visible: false }]))
    expect(screen.getAllByText('Always visible').length).toBeGreaterThan(0)
  })

  // redesign B3b: the list's search is a P/SearchField; it ignores accents, says when nothing matches, and Esc clears it
  it('searches a list section by name, without accents, and Esc clears the search', () => {
    renderEditor()
    openSection('Components')
    const list = screen.getByRole('navigation', { name: 'Components' })
    const search = within(list).getByRole('searchbox', { name: 'Search: Components' })
    expect(search.closest('.odc-search')).not.toBeNull()
    fireEvent.change(search, { target: { value: 'stóre' } })
    expect(within(list).getByRole('button', { name: 'Store card' })).toBeInTheDocument()
    expect(within(list).queryByRole('button', { name: 'Button' })).toBeNull()
    fireEvent.change(search, { target: { value: 'zzz' } })
    expect(within(list).getByRole('status')).toHaveTextContent('Nothing matches “zzz”.')
    fireEvent.keyDown(search, { key: 'Escape' })
    expect(search).toHaveValue('')
    expect(within(list).getByRole('button', { name: 'Button' })).toHaveAttribute('aria-current', 'true')
    expect(within(list).getByRole('button', { name: 'Button' })).toHaveClass('odc-te-entry')
  })

  it('leaves the website’s settings out of the theme', () => {
    renderEditor()
    expect(within(screen.getByRole('navigation', { name: 'Theme sections' })).queryByRole('button', { name: 'Website settings' })).toBeNull()
    expect(screen.queryByLabelText('Website name')).toBeNull()
  })

  it.each(['scope', 'cards', undefined])('edits website scope independently of settings with schema control %s', (control) => {
    const schema = JSON.parse(JSON.stringify(SCHEMA))
    schema.site.mode.$extensions['co.ordering.editor'].control = control
    const site = {
      current: { site: { name: 'Burger Town' } },
      edits: {},
      fieldErrors: {},
      errorCodes: [],
      scope: { mode: 'marketplace', businessId: null, franchiseId: null },
      scopeOptions: {
        stores: { items: [{ id: 7, name: 'Burger Town Centro' }], search: '', page: 1, totalPages: 1, total: 1, loading: false, loaded: true, error: false },
        franchises: { items: [{ id: 3, name: 'Burger Group' }], search: '', page: 1, totalPages: 1, total: 1, loading: false, loaded: true, error: false }
      },
      hasEdits: false,
      setValue: vi.fn(),
      setScope: vi.fn(),
      setScopeMode: vi.fn(),
      loadScopeOptions: vi.fn(),
      save: vi.fn(),
      discard: vi.fn()
    }
    const view = renderWithProviders(<SiteSettingsEditor schema={schema} site={site} />)
    expect(within(rowOf('site.name')).getByRole('textbox', { name: 'Website name' })).toHaveValue('Burger Town')
    expect(screen.queryByLabelText('Store slug')).toBeNull()
    // Their own HTML and third-party code aren't offered yet
    expect(screen.queryByText('Your own content')).toBeNull()
    expect(screen.queryByText('Third-party code')).toBeNull()
    expect(screen.queryByLabelText('In the page head')).toBeNull()
    fireEvent.change(within(rowOf('site.description')).getByRole('textbox'), { target: { value: 'Best burgers' } })
    expect(site.setValue).toHaveBeenCalledWith(['site', 'description'], 'Best burgers')
    fireEvent.click(screen.getByRole('radio', { name: 'One store' }))
    expect(site.setScopeMode).toHaveBeenCalledWith('single_store')
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, hasEdits: true, scope: { mode: 'single_store', businessId: null, franchiseId: null } }} />)
    fireEvent.click(screen.getByRole('option', { name: 'Burger Town Centro' }))
    expect(site.setScope).toHaveBeenCalledWith({ mode: 'single_store', businessId: 7, item: { id: 7, name: 'Burger Town Centro' } })
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, hasEdits: true, scope: { mode: 'single_store', businessId: 7, franchiseId: null }, scopeSelection: { item: { id: 7, name: 'Burger Town Centro' } }, errorCodes: ['business_id.exists'] }} />)
    expect(screen.getByRole('radio', { name: 'One store' })).toBeChecked()
    expect(screen.getByText('That store doesn’t exist anymore. Choose another one.')).toBeInTheDocument()
    // redesign B3a: the refusal is announced, and Discard and Save are Product buttons
    expect(screen.getByRole('alert')).toHaveTextContent('That store doesn’t exist anymore. Choose another one.')
    expect(screen.getByRole('button', { name: 'Discard' })).toHaveClass('odc-btn')
    expect(screen.getByRole('button', { name: 'Save' })).toHaveClass('odc-btn')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(site.save).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('radio', { name: 'Franchise' }))
    expect(site.setScopeMode).toHaveBeenLastCalledWith('franchise')
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, hasEdits: true, scope: { mode: 'franchise', businessId: null, franchiseId: null } }} />)
    fireEvent.click(screen.getByRole('option', { name: 'Burger Group' }))
    expect(site.setScope).toHaveBeenLastCalledWith({ mode: 'franchise', franchiseId: 3, item: { id: 3, name: 'Burger Group' } })
    // The 4th card, Order tracking: no picker, and the schema’s own loose toggle for it is never shown
    fireEvent.click(screen.getByRole('radio', { name: 'Order tracking' }))
    expect(site.setScopeMode).toHaveBeenLastCalledWith('tracking')
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, hasEdits: true, scope: { mode: 'tracking', businessId: null, franchiseId: null } }} />)
    expect(screen.queryByRole('group', { name: 'Store' })).toBeNull()
    expect(screen.queryByRole('group', { name: 'Franchise' })).toBeNull()
    expect(screen.queryByText('Tracking-only mode')).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: 'Marketplace' }))
    expect(site.setScopeMode).toHaveBeenLastCalledWith('marketplace')
    expect(site.setValue).toHaveBeenCalledTimes(1)
    expect(site.setValue).not.toHaveBeenCalledWith(['site', 'mode'], expect.anything())
    expect(schema.site.mode.$extensions['co.ordering.editor'].control).toBe(control)
  })

  it('marks the website type changed by its scope, not by a mode in its settings, and takes the marketplace back with its reset', () => {
    const site = {
      current: { site: { name: 'Burger Town', mode: 'franchise' } },
      edits: {},
      fieldErrors: {},
      errorCodes: [],
      scope: { mode: 'single_store', businessId: 7, franchiseId: null },
      scopeSelection: { item: { id: 7, name: 'Burger Town Centro' } },
      scopeOptions: {},
      hasEdits: false,
      setValue: vi.fn(),
      setScope: vi.fn(),
      setScopeMode: vi.fn(),
      loadScopeOptions: vi.fn(),
      save: vi.fn(),
      discard: vi.fn()
    }
    const view = renderWithProviders(<SiteSettingsEditor schema={SCHEMA} site={site} />)
    expect(screen.getByRole('radio', { name: 'One store' })).toBeChecked()
    expect(within(rowOf('site.mode')).getByText('Changed')).toBeInTheDocument()
    fireEvent.click(within(rowOf('site.mode')).getByRole('button', { name: 'Restore Website type to its default' }))
    expect(site.setScopeMode).toHaveBeenCalledWith('marketplace')
    expect(site.setValue).not.toHaveBeenCalled()
    view.rerender(<SiteSettingsEditor schema={SCHEMA} site={{ ...site, scope: { mode: 'marketplace', businessId: null, franchiseId: null }, scopeSelection: null }} />)
    expect(screen.getByRole('radio', { name: 'Marketplace' })).toBeChecked()
    expect(within(rowOf('site.mode')).queryByText('Changed')).toBeNull()
    expect(within(rowOf('site.mode')).queryByRole('button', { name: 'Restore Website type to its default' })).toBeNull()
  })

  it('shows a read-only website type as its scope', () => {
    const schema = JSON.parse(JSON.stringify(SCHEMA))
    schema.site.mode.$extensions['co.ordering.editor'].readonly = true
    const site = {
      current: { site: { name: 'Burger Town' } },
      edits: {},
      fieldErrors: {},
      errorCodes: [],
      scope: { mode: 'single_store', businessId: 7, franchiseId: null },
      scopeOptions: {},
      hasEdits: false,
      setValue: vi.fn(),
      setScope: vi.fn(),
      setScopeMode: vi.fn(),
      loadScopeOptions: vi.fn(),
      save: vi.fn(),
      discard: vi.fn()
    }
    renderWithProviders(<SiteSettingsEditor schema={schema} site={site} />)
    expect(within(rowOf('site.mode')).getByRole('img', { name: 'Website type: Single store' })).toBeInTheDocument()
    expect(within(rowOf('site.mode')).queryByText('Changed')).toBeNull()
  })

  it('says the website’s settings saved out of their range were set to the closest limit, apart from those dropped', () => {
    const site = {
      product: { settings_invalid: [{ path: 'site.name', code: 'site.name.invalid' }, { path: 'site.description', code: 'site.description.out_of_range' }] },
      current: { site: { name: 'A name much longer than it takes' } },
      edits: {},
      fieldErrors: {},
      errorCodes: [],
      scope: { mode: 'marketplace', businessId: null, franchiseId: null },
      scopeOptions: {},
      setValue: vi.fn()
    }
    renderWithProviders(<SiteSettingsEditor schema={SCHEMA} site={site} />)
    expect(screen.getByText('1 saved setting isn’t valid in this version of the website: it’s dropped when you save. It’s marked below.')).toBeInTheDocument()
    expect(screen.getByText('1 saved setting is outside the range this version of the website takes: it was set to the closest limit, and it’s saved like that when you save. It’s marked below.')).toBeInTheDocument()
    expect(rowOf('site.description').textContent).toContain('was set to the closest limit')
  })

  it('marks the website’s saved settings this version drops, and says saving drops them', () => {
    const site = {
      product: { settings_invalid: [{ path: 'site.name', code: 'site.name.invalid' }] },
      current: { site: { name: 'A name much longer than it takes' } },
      edits: {},
      fieldErrors: {},
      errorCodes: [],
      scope: { mode: 'marketplace', businessId: null, franchiseId: null },
      scopeOptions: {},
      setValue: vi.fn()
    }
    const view = renderWithProviders(<SiteSettingsEditor schema={SCHEMA} site={site} />)
    expect(screen.getByText('1 saved setting isn’t valid in this version of the website: it’s dropped when you save. It’s marked below.')).toBeInTheDocument()
    expect(rowOf('site.name').textContent).toContain('It was saved before this version of the website and is dropped when you save.')
    view.rerender(<SiteSettingsEditor schema={SCHEMA} site={{ ...site, edits: { site: { name: 'Burger Town' } } }} />)
    expect(screen.queryByText(/saved setting isn’t valid/)).toBeNull()
  })

  it('lists what converting the website’s settings to this version lost', () => {
    const site = { product: { settings_upgrade_dropped: ['site.description'] }, current: { site: {} }, edits: {}, fieldErrors: {}, errorCodes: [], scope: { mode: 'marketplace' }, scopeOptions: {}, setValue: vi.fn() }
    renderWithProviders(<SiteSettingsEditor schema={SCHEMA} site={site} />)
    const notice = screen.getByText('Converting the settings to this version of the website dropped these, which take their default:').parentElement
    expect(notice.textContent).toContain('site.description')
    // redesign B3a: a Product notice, announced as before
    expect(notice.closest('.odc-notice')).toHaveAttribute('role', 'status')
  })

  it('leaves out a group the schema hides, in any section', () => {
    const schema = JSON.parse(JSON.stringify(SCHEMA))
    schema.editor.sections.find(section => section.key === 'colors').groups.find(group => group.key === 'brand').hidden = true
    renderEditor({ schema })
    expect(rowOf('tokens.color.primary')).toBeNull()
    expect(screen.queryByText('Brand')).toBeNull()
    expect(screen.getByText('Success, warning, error and info')).toBeInTheDocument()
  })

  it('shows sections, tabs and cards as the editor block declares them', () => {
    const schema = JSON.parse(JSON.stringify(SCHEMA))
    const parts = schema.editor.parts
    parts.find(part => part.key === 'variants').choices = false
    // Only colors in Colors and styles; appearances get a tab of their own
    parts.find(part => part.key === 'colors').sources = ['colors']
    parts.splice(2, 0, { key: 'appearances', label: { key: 'BUILDER_THEME_PART_STYLES', default: 'Styles' } })
    const button = schema.components.button.$extensions['co.ordering.editor']
    button.parts = { colors: { label: { key: 'BUILDER_THEME_BUTTON_COLORS', default: 'Button colors' } } }
    button.groups.find(group => group.key === 'motion').placement = 'before'
    renderEditor({ schema })
    openSection('Components')
    const tabs = within(screen.getByRole('tablist', { name: 'Button parts' })).getAllByRole('tab').map(tab => tab.textContent)
    expect(tabs).toEqual(['Base', 'Button colors', 'Styles', 'Sizes', 'Shapes'])
    // Motion declared before the rows
    const motion = screen.getByRole('heading', { name: 'Motion' })
    expect(motion.compareDocumentPosition(rowOf('components.button.base.radius')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // Variants whole: every variant's values, no chip per variant
    fireEvent.click(screen.getByRole('button', { name: 'Tabs' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Styles' }))
    expect(screen.queryByRole('radiogroup', { name: 'Styles' })).toBeNull()
    expect(rowOf('components.tabs.variants.pill.background')).not.toBeNull()
    expect(rowOf('components.tabs.variants.underline.indicator')).not.toBeNull()
  })

  it('keeps a border painted in a role (the schema’s `{ink}`), whatever its path', () => {
    const borderOf = (schema) => {
      renderEditor({ schema })
      openSection('Components')
      fireEvent.click(within(screen.getByRole('tablist', { name: 'Button parts' })).getByRole('tab', { name: 'Colors and styles' }))
      const row = rowOf('components.button.appearances.outline.border')
      const controls = { selects: within(row).getAllByRole('combobox').length, color: within(row).queryByRole('button', { name: /color/ }) }
      cleanup()
      return controls
    }
    // The outline's border is the button color's ink: width and style only
    expect(borderOf(SCHEMA)).toEqual({ selects: 2, color: null })
    // A theme color instead of a role: its color can be chosen too
    const schema = JSON.parse(JSON.stringify(SCHEMA))
    schema.components.button.appearances.outline.border.$value.color = '{color.border}'
    const own = borderOf(schema)
    expect(own.selects).toBe(2)
    expect(own.color).not.toBeNull()
  })

  it('shows a section as cards when it says so, whatever its paths are', () => {
    const schema = JSON.parse(JSON.stringify(SCHEMA))
    schema.editor.sections.find(section => section.key === 'pages').layout = 'cards'
    renderEditor({ schema })
    openSection('Pages')
    expect(screen.queryByRole('searchbox')).toBeNull()
    expect(rowOf('pages.home.footer')).not.toBeNull()
  })

  it('keeps a section that fails to show from blanking the editor', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const schema = JSON.parse(JSON.stringify(SCHEMA))
    // A label React can't render throws inside the section
    schema.tokens.typography.h1.$extensions['co.ordering.editor'].label = { key: 'BROKEN', default: { not: 'text' } }
    renderEditor({ schema })
    openSection('Typography')
    expect(screen.getByRole('alert')).toHaveTextContent('This part of the editor couldn’t be shown')
    // redesign B3b: a P/InlineNotice with a P/Button to try again
    expect(screen.getByRole('alert')).toHaveClass('odc-notice')
    expect(within(screen.getByRole('alert')).getByRole('button', { name: 'Try again' })).toHaveClass('odc-btn')
    openSection('Colors')
    expect(rowOf('tokens.color.primary')).not.toBeNull()
    spy.mockRestore()
  })

  it('picks a role in a select, with an option for none that sends null', async () => {
    const roles = ['main', 'on', 'ink', 'subtle', 'pressed'].map(role => ({ value: `{${role}}`, label: { key: `BUILDER_THEME_ROLE_${role.toUpperCase()}`, default: role[0].toUpperCase() + role.slice(1) } }))
    const schema = { hover: { $type: 'role', $value: null, $extensions: { 'co.ordering.editor': { control: 'select', options: roles, labels: { unset: { key: 'BUILDER_THEME_SAME_AS_PRESSED', default: 'Same as pressed' } } } } } }
    const ctx = { schema, t: (_key, fallback) => fallback }
    const onChange = vi.fn()
    const view = renderWithProviders(<CONTROLS.select ctx={ctx} path='hover' label='Hover background' value={null} onChange={onChange} />)
    // redesign B3b (controls): a P/Select named by the row's label and its chosen option; picked from its listbox
    const select = screen.getByRole('combobox', { name: 'Hover background Same as pressed' })
    expect(chosenOf(select)).toBe('Same as pressed')
    await pick(select, 'Pressed')
    expect(onChange).toHaveBeenLastCalledWith('{pressed}')
    view.rerender(<CONTROLS.select ctx={ctx} path='hover' label='Hover background' value='{pressed}' onChange={onChange} />)
    expect(chosenOf(select)).toBe('Pressed')
    await pick(select, 'Same as pressed')
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it('names a state’s shadow without a value of its own, not as the level none, and takes it back to none', async () => {
    const level = (name, label) => ({ $type: 'shadow', $value: { x: 0, y: 0, blur: 0, spread: 0, color: '#000000' }, $extensions: { 'co.ordering.editor': { label: { key: name, default: label } } } })
    const schema = {
      tokens: { shadow: { none: level('NONE', 'None'), sm: level('SM', 'Small') } },
      hover: { $type: 'shadow', $value: null, $extensions: { 'co.ordering.editor': { control: 'shadow', labels: { unset: { key: 'BUILDER_THEME_SAME_AS_RESTING', default: 'Same as resting' } } } } }
    }
    const ctx = { schema, t: (_key, fallback) => fallback }
    const onChange = vi.fn()
    const view = renderWithProviders(<CONTROLS.shadow ctx={ctx} path='hover' label='Hover shadow' value={null} onChange={onChange} />)
    // redesign B3b (controls): a P/Select named by the row's label and its chosen option; picked from its listbox
    const select = screen.getByRole('combobox', { name: 'Hover shadow Same as resting' })
    expect(chosenOf(select)).toBe('Same as resting')
    await pick(select, 'None')
    expect(onChange).toHaveBeenLastCalledWith('{shadow.none}')
    view.rerender(<CONTROLS.shadow ctx={ctx} path='hover' label='Hover shadow' value='{shadow.none}' onChange={onChange} />)
    expect(chosenOf(select)).toBe('None')
    await pick(select, 'Same as resting')
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it('shows a value with a name for none as none while the theme has none, whatever resolve fills in', () => {
    const schema = { components: { button: { hover: { $type: 'role', $value: null, $extensions: { 'co.ordering.editor': { control: 'select', labels: { unset: { default: 'Same as pressed' } } } } } } } }
    const read = { value: null, own: false, themeKeys: ['components', 'button', 'hover'] }
    const ctx = { schema, resolved: { components: { button: { hover: '{pressed}' } } }, sources: {} }
    expect(shownValue(ctx, 'components.button.hover', read)).toBeNull()
    expect(shownValue({ ...ctx, sources: { 'components.button.hover': 'inherited' } }, 'components.button.hover', read)).toBe('{pressed}')
  })

  it('says what an image takes: its formats, size, proportion, weight and transparency', () => {
    const t = (_key, fallback) => fallback
    expect(imageHints(t, ['png', 'jpg', 'webp', 'avif'], { size: [2560, 1440], ratio: '16:9', alpha: true, max_kb: 600 }))
      .toBe('PNG, JPG, WebP, AVIF · 2560 × 1440 px (16:9) · Up to 600 KB · Transparent background')
    expect(imageHints(t, ['svg'], { ratio: '1:1', alpha: false })).toBe('SVG · Proportion 1:1')
    expect(imageHints(t, ['jpg'])).toBe('JPG')

    const schema = { images: { hero: { $type: 'image', $value: null, $extensions: { 'co.ordering': { formats: null, hints: { size: [1080, 1920], max_kb: 400 } }, 'co.ordering.editor': { control: 'image' } } } } }
    renderWithProviders(<CONTROLS.image ctx={{ schema, t, format: { images: { default_formats: ['jpg', 'png'] } } }} path='images.hero' label='Hero' value={null} onChange={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Upload' })).toHaveAccessibleDescription('JPG, PNG, WebP · 1080 × 1920 px · Up to 400 KB')
    expect(screen.getByLabelText('Image file: Hero')).toHaveAttribute('accept', '.jpg,.png,.webp')
  })

  it('shows a tone a button color doesn’t declare as the API works it out, to read', () => {
    // Primary declares its pressed tone (shown, as in 26.1.0); Error doesn't
    const schema = structuredClone(SCHEMA)
    delete schema.components.button.colors.primary.pressed.$extensions['co.ordering.editor'].hidden
    const { rerender } = renderEditor({ schema, resolved: { components: { button: { colors: { danger: { pressed: '#A11D2E' } } } } } })
    openSection('Components')
    fireEvent.click(within(screen.getByRole('tablist', { name: 'Button parts' })).getByRole('tab', { name: 'Colors and styles' }))
    expect(within(rowOf('components.button.colors.danger')).getByRole('img', { name: /: Automatic \(#A11D2E\)$/i })).toBeInTheDocument()
    rerender({ resolved: {} })
    expect(within(rowOf('components.button.colors.danger')).queryByRole('img', { name: /Automatic/ })).toBeNull()
  })

  it('shows a read-only value as resolve serves it, named Automatic without one of its own, with nothing to edit or reset', () => {
    const schema = structuredClone(SCHEMA)
    const tone = schema.components.button.colors.primary.pressed
    tone.$value = null
    tone.$extensions['co.ordering.editor'] = { control: 'color', readonly: true, labels: { unset: { key: 'BUILDER_THEME_AUTOMATIC', default: 'Automatic' } } }
    const resolved = { components: { button: { colors: { primary: { pressed: '#DB4900' } } } } }
    const { setValue, rerender } = renderEditor({ schema, resolved })
    openSection('Components')
    fireEvent.click(within(screen.getByRole('tablist', { name: 'Button parts' })).getByRole('tab', { name: 'Colors and styles' }))
    const row = () => rowOf('components.button.colors.primary')
    expect(within(row()).getByRole('img', { name: /: Automatic \(#DB4900\)$/i })).toBeInTheDocument()
    expect(within(row()).getByRole('img', { name: /: Automatic \(#DB4900\)$/i })).toHaveClass('odc-te-readonly') // redesign B3b
    expect(within(row()).queryByRole('button', { name: /Pressed/ })).toBeNull()
    // Its own value shows, still not to change or reset
    rerender({ schema, resolved, current: { components: { button: { colors: { primary: { pressed: '#111111' } } } } } })
    expect(within(row()).getByRole('img', { name: /: #DB4900$/i })).toBeInTheDocument()
    expect(within(row()).queryByRole('button', { name: /Restore/ })).toBeNull()
    expect(setValue).not.toHaveBeenCalled()
  })

  it('says why a number or an image was refused: out of its range, or in a format it doesn’t take', () => {
    renderEditor({ fieldErrors: { 'tokens.color.primary': 'tokens.color.primary.out_of_range', 'tokens.color.secondary': 'tokens.color.secondary.format' } })
    expect(within(rowOf('tokens.color.primary')).getByRole('alert')).toHaveTextContent('This value is outside the range it takes. Choose another one.')
    expect(within(rowOf('tokens.color.secondary')).getByRole('alert')).toHaveTextContent('This image’s format isn’t taken here. Upload it in one of the formats below.')
  })

  it('marks a typography field, a number or an image refused where its control is', () => {
    renderEditor({
      fieldErrors: {
        'tokens.typography.h1.size': 'tokens.typography.h1.size.out_of_range',
        'images.logo': 'images.logo.format',
        'tokens.color.primary': 'tokens.color.primary.invalid'
      }
    })
    expect(within(rowOf('tokens.color.primary')).getByRole('alert')).toHaveTextContent('This value isn’t valid. Choose another one.')
    openSection('Typography')
    expect(within(rowOf('tokens.typography.h1')).getByRole('alert')).toHaveTextContent('This value is outside the range it takes. Choose another one.')
    openSection('Images')
    expect(within(rowOf('images.logo')).getByRole('alert')).toHaveTextContent('This image’s format isn’t taken here. Upload it in one of the formats below.')
  })

  it('says a number the theme saved out of its range was set to the closest limit, not dropped', () => {
    renderEditor({ invalid: [{ path: 'tokens.typography.h1.size', code: 'tokens.typography.h1.size.out_of_range' }] })
    openSection('Typography')
    const row = rowOf('tokens.typography.h1')
    expect(row.textContent).toContain('It was saved outside the range this version of the website takes and was set to the closest limit. It’s saved like that when you save.')
    expect(row.textContent).not.toContain('dropped when you save')
    expect(within(row).queryByRole('alert')).toBeNull()
  })

  it('takes the empty maps of a theme as objects', () => {
    renderEditor({ current: { modes: {}, tokens: {}, components: {}, pages: {}, platforms: {} }, edits: { modes: {} } })
    expect(rowOf('tokens.color.primary')).toBeInTheDocument()
  })

  it('marks what the theme saved that this version drops, until a change sets it', () => {
    const invalid = [{ path: 'tokens.color.primary', code: 'tokens.color.primary.invalid' }]
    const { rerender } = renderEditor({ invalid })
    expect(rowOf('tokens.color.primary').textContent).toContain('This value isn’t valid. Choose another one. It was saved before this version of the website and is dropped when you save.')
    rerender({ edits: { tokens: { color: { primary: '#00AA00' } } } })
    expect(rowOf('tokens.color.primary').textContent).not.toContain('dropped when you save')
  })

  it('knows which paths of the theme the editor shows', () => {
    expect(showsPath({ schema: SCHEMA }, 'tokens.color.primary')).toBe(true)
    expect(showsPath({ schema: SCHEMA }, 'tokens.typography.h1.size')).toBe(true)
    expect(showsPath({ schema: SCHEMA }, 'platforms.mobile_web.pages.checkout.footer')).toBe(true)
    expect(showsPath({ schema: SCHEMA }, 'tokens.color.gone')).toBe(false)
    expect(showsPath({ schema: SCHEMA }, 'modes.dark.color.primary')).toBe(false)
    expect(showsPath({ schema: SCHEMA }, 'site.name')).toBe(false)
  })

  it('marks a value the API refused', () => {
    renderEditor({ fieldErrors: { 'tokens.color.primary': 'tokens.color.primary.invalid' } })
    expect(within(rowOf('tokens.color.primary')).getByRole('alert')).toHaveTextContent('This value isn’t valid')
  })

  it('says why a color was refused: transparent where it can’t be, or following a color the theme no longer has', () => {
    renderEditor({ fieldErrors: { 'tokens.color.primary': 'tokens.color.primary.alpha', 'tokens.color.secondary': 'tokens.color.secondary.alias' } })
    expect(within(rowOf('tokens.color.primary')).getByRole('alert')).toHaveTextContent('This color can’t be transparent. Choose an opaque one.')
    expect(within(rowOf('tokens.color.secondary')).getByRole('alert')).toHaveTextContent('This value follows one the theme no longer has. Choose another one.')
  })

  it('shows what a component shows in its Base, on all screens and on phones, not in Visibility', () => {
    const { setValue, rerender } = renderEditor()
    openSection('Visibility')
    expect(screen.queryByRole('button', { name: 'User menu' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Store cards' })).toBeNull()
    expect(rowOf('visibility.smart_app_banner')).not.toBeNull()
    openSection('Components')
    fireEvent.click(screen.getByRole('button', { name: 'Sidebar menu' }))
    fireEvent.click(screen.getByRole('button', { name: 'What it shows' }))
    // Before the component's own rows
    expect(rowOf('visibility.menu.wallet').compareDocumentPosition(rowOf('components.sidebar_menu.base.title')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    fireEvent.click(within(rowOf('visibility.menu.wallet')).getByRole('switch'))
    expect(setValue).toHaveBeenCalledWith(['visibility', 'menu.wallet'], expect.any(Boolean))
    fireEvent.click(screen.getByRole('tab', { name: 'On phones' }))
    expect(screen.getByText(/What phones show/)).toBeInTheDocument()
    fireEvent.click(within(rowOf('visibility.menu.wallet')).getByRole('switch'))
    expect(setValue).toHaveBeenLastCalledWith(['platforms', 'mobile_web', 'visibility', 'menu.wallet'], expect.any(Boolean))
    // Marked changed in the list and on its screen
    const list = screen.getByRole('navigation', { name: 'Components' })
    expect(within(list).queryByText('Changed')).toBeNull()
    rerender({ edits: { platforms: { mobile_web: { visibility: { 'menu.wallet': false } } } } })
    expect(within(list).getByText('Changed')).toBeInTheDocument()
    expect(within(screen.getByRole('tab', { name: /On phones/ })).getByText('Changed')).toBeInTheDocument()
  })

  it('leaves a key a component’s card switches in that card, not in what the component shows', () => {
    const { setValue } = renderEditor()
    openSection('Components')
    fireEvent.click(screen.getByRole('button', { name: 'Store card' }))
    fireEvent.click(screen.getByRole('button', { name: 'What it shows' }))
    expect(rowOf('visibility.business_card.fee')).not.toBeNull()
    expect(rowOf('visibility.business_card.logo')).toBeNull()
    fireEvent.click(screen.getByRole('switch', { name: 'Show the logo' }))
    expect(setValue).toHaveBeenCalledWith(['visibility', 'business_card.logo'], expect.any(Boolean))
  })

  it('opens and resets a component with what it shows, and a card’s switch where the card is', () => {
    const sections = SCHEMA.editor.sections
    expect(locatePath(SCHEMA, sections, 'platforms.mobile_web.visibility.menu.wallet')).toEqual({ section: 'components', item: 'components.sidebar_menu' })
    expect(locatePath(SCHEMA, sections, 'tokens.motion_style.enabled')).toEqual({ section: 'motion', item: null })
    const reset = getResetSections(SCHEMA, { section: 'components', item: 'components.sidebar_menu' })
    expect(reset).toEqual(expect.arrayContaining(['components.sidebar_menu', 'platforms.mobile_web.components.sidebar_menu', 'visibility.menu.wallet', 'platforms.mobile_web.visibility.menu.wallet']))
    const visibility = getResetSections(SCHEMA, { section: 'visibility' })
    expect(visibility).toContain('visibility.smart_app_banner')
    expect(visibility.filter(path => /visibility\.(menu|business_card)\./.test(path))).toEqual([])
  })

  it('offers a component’s text style a custom one, starting as its level, without a family', async () => {
    const { setValue, rerender } = renderEditor()
    openSection('Components')
    fireEvent.click(screen.getByRole('button', { name: 'Sidebar menu' }))
    const select = within(rowOf('components.sidebar_menu.base.title')).getByRole('combobox')
    // redesign B3b (controls): Custom is an option of the P/Select listbox
    await pick(select, 'Custom')
    const h3 = SCHEMA.tokens.typography.h3.$value
    expect(setValue).toHaveBeenLastCalledWith(['components', 'sidebar_menu', 'base', 'title'], h3)
    rerender({ edits: { components: { sidebar_menu: { base: { title: h3 } } } } })
    const row = rowOf('components.sidebar_menu.base.title')
    // redesign B3b (controls): named by the label and its chosen option
    expect(chosenOf(within(row).getByRole('combobox', { name: 'Text style Custom' }))).toBe('Custom')
    // The type scale's fields, with their widest limits
    const size = within(row).getByRole('spinbutton', { name: 'Text style: Size' })
    expect(size).toHaveAttribute('max', '72')
    fireEvent.change(size, { target: { value: '22' } })
    expect(setValue).toHaveBeenLastCalledWith(['components', 'sidebar_menu', 'base', 'title'], { ...h3, size: 22 })
  })

  it('offers each text style only the weights its font has', async () => {
    renderEditor({ edits: { tokens: { font: { heading: 'lato' } } } })
    openSection('Typography')
    // redesign B3b (controls): the weights are the options of the P/Select listbox
    const heading = within(rowOf('tokens.typography.h1')).getByRole('combobox', { name: /Weight/ })
    const headingWeights = await optionNames(heading)
    expect(headingWeights.some(name => /200/.test(name))).toBe(false)
    expect(headingWeights.some(name => /300/.test(name))).toBe(true)
    const body = within(rowOf('tokens.typography.body')).getByRole('combobox', { name: /Weight/ })
    expect((await optionNames(body)).some(name => /200/.test(name))).toBe(true)
  })

  it('shows chosen a value the schema no longer offers: an option, a font, a text style of its own', () => {
    const schema = structuredClone(SCHEMA)
    delete schema.components.sidebar_menu.base.title.$extensions['co.ordering.editor'].custom
    renderEditor({
      schema,
      current: {
        tokens: { shadow_style: { direction: 'gone_way' }, layout: { mode: 'gone_mode' }, font: { heading: 'comic_sans' } },
        components: { sidebar_menu: { base: { title: { size: 22, line: 1.3, weight: 600 } } } }
      }
    })
    openSection('Typography')
    // redesign B3b (controls): the chosen option is the text of the P/Select trigger
    expect(chosenOf(within(rowOf('tokens.font.heading')).getByRole('combobox'))).toBe('Comic Sans')
    openSection('Shadows')
    expect(within(rowOf('tokens.shadow_style.direction')).getByRole('radio', { name: 'Gone way' })).toBeChecked()
    openSection('Layout')
    expect(within(rowOf('tokens.layout.mode')).getByRole('radio', { name: 'Gone mode' })).toBeChecked()
    openSection('Components')
    fireEvent.click(screen.getByRole('button', { name: /^Sidebar menu/ }))
    const select = within(rowOf('components.sidebar_menu.base.title')).getByRole('combobox')
    expect(chosenOf(select)).toBe('Custom')
  })

  it('only shows a value whose control the editor doesn’t have, or that a text field would save as text', () => {
    const schema = structuredClone(SCHEMA)
    schema.tokens.color.primary.$extensions['co.ordering.editor'].control = 'gradient'
    schema.tokens.typography.h1.$extensions['co.ordering.editor'].control = 'text'
    const { setValue } = renderEditor({ schema })
    const primary = rowOf('tokens.color.primary')
    expect(within(primary).queryByRole('textbox')).toBeNull()
    expect(within(primary).getByRole('img', { name: /^Primary: #/ })).toBeInTheDocument()
    openSection('Typography')
    expect(within(rowOf('tokens.typography.h1')).queryByRole('textbox')).toBeNull()
    expect(setValue).not.toHaveBeenCalled()
  })

  it('keeps each value of an ordered card between its neighbours', () => {
    renderEditor({ edits: { tokens: { size: { lg: 44 } } } })
    openSection('Sizes')
    const medium = within(rowOf('tokens.size.md')).getByRole('spinbutton')
    expect(medium).toHaveAttribute('min', '32')
    expect(medium).toHaveAttribute('max', '44')
    // Text styles in descending order: a heading's size between the next one's and the one before
    const ctx = { schema: SCHEMA, current: {}, edits: {} }
    const levels = ['display', 'h1', 'h2'].map(level => `tokens.typography.${level}`)
    const sizes = levels.map(path => SCHEMA.tokens.typography[path.split('.')[2]].$value.size)
    expect(orderBounds(ctx, levels, 'descending')['tokens.typography.h1']).toEqual({ min: sizes[2], max: sizes[0] })
  })

  it('names a page’s blocks with the sections node’s own, with their help', () => {
    renderEditor()
    openSection('Pages')
    expect(screen.getByText('Under the banner')).toBeInTheDocument()
    expect(screen.getByText('What shows below the banner.')).toBeInTheDocument()
  })

  it('takes a text up to its length and in its format, empty as unset, with its example', () => {
    const setValue = vi.fn()
    const site = { current: { site: { name: 'Burger Town' } }, edits: {}, fieldErrors: {}, errorCodes: [], scope: { mode: 'marketplace', businessId: null, franchiseId: null }, scopeOptions: {}, hasEdits: false, setValue, setScope: vi.fn(), setScopeMode: vi.fn(), loadScopeOptions: vi.fn(), save: vi.fn(), discard: vi.fn() }
    renderWithProviders(<SiteSettingsEditor schema={SCHEMA} site={site} />)
    const name = within(rowOf('site.name')).getByRole('textbox')
    expect(name).toHaveAttribute('maxLength', '60')
    expect(within(rowOf('site.name')).getByText('11/60')).toBeInTheDocument()
    fireEvent.change(name, { target: { value: '' } })
    expect(setValue).toHaveBeenLastCalledWith(['site', 'name'], null)
    expect(within(rowOf('site.description')).getByRole('textbox').tagName).toBe('TEXTAREA')
    const apple = within(rowOf('site.smart_banner.apple_id')).getByRole('textbox')
    expect(apple).toHaveAttribute('placeholder', '123456789')
    fireEvent.change(apple, { target: { value: 'abc' } })
    expect(within(rowOf('site.smart_banner.apple_id')).getByRole('alert')).toBeInTheDocument()
    expect(setValue).not.toHaveBeenCalledWith(['site', 'smart_banner', 'apple_id'], 'abc')
    fireEvent.change(apple, { target: { value: '1234567' } })
    expect(setValue).toHaveBeenLastCalledWith(['site', 'smart_banner', 'apple_id'], '1234567')
  })

  it('leaves out of the website’s settings a theme’s value, which they wouldn’t save', () => {
    const schema = {
      ...SCHEMA,
      editor: {
        ...SCHEMA.editor,
        sections: SCHEMA.editor.sections.map(section => section.key !== 'site'
          ? section
          : {
              ...section,
              groups: section.groups.map(group => group.key !== 'smart_banner' ? group : { ...group, toggle: { path: 'visibility.smart_app_banner' }, paths: [...group.paths, 'visibility.header.cart'] })
            })
      }
    }
    const site = { current: { site: {} }, edits: {}, fieldErrors: {}, errorCodes: [], scope: { mode: 'marketplace', businessId: null, franchiseId: null }, scopeOptions: {}, hasEdits: false, setValue: vi.fn(), setScope: vi.fn(), setScopeMode: vi.fn(), loadScopeOptions: vi.fn(), save: vi.fn(), discard: vi.fn() }
    renderWithProviders(<SiteSettingsEditor schema={schema} site={site} />)
    expect(rowOf('site.smart_banner.apple_id')).not.toBeNull()
    expect(rowOf('visibility.header.cart')).toBeNull()
    expect(screen.queryByRole('switch', { name: /download the app/ })).toBeNull()
  })

  it('edits the website’s home and footer HTML in the rich editor, where what it can’t keep stays whole under «Edit as HTML»', async () => {
    const schema = {
      ...SCHEMA,
      editor: {
        ...SCHEMA.editor,
        sections: SCHEMA.editor.sections.map(section => section.key !== 'site'
          ? section
          : { ...section, groups: section.groups.map(group => group.key !== 'content' ? group : { ...group, hidden: false }) })
      }
    }
    const setValue = vi.fn()
    const site = { current: { site: { home_html: '<p><b>Open</b> every day</p>', footer_html: '<div class="links">Contact</div>' } }, edits: {}, fieldErrors: {}, errorCodes: [], scope: { mode: 'marketplace', businessId: null, franchiseId: null }, scopeOptions: {}, hasEdits: false, setValue, setScope: vi.fn(), setScopeMode: vi.fn(), loadScopeOptions: vi.fn(), save: vi.fn(), discard: vi.fn() }
    renderWithProviders(<SiteSettingsEditor schema={schema} site={site} />)
    const home = await within(rowOf('site.home_html')).findByRole('textbox', { name: 'Home content' }, { timeout: 5000 })
    expect(home).toHaveAttribute('contenteditable', 'true')
    expect(home.querySelector('strong')).toHaveTextContent('Open')
    const footerRow = within(rowOf('site.footer_html'))
    expect(footerRow.getByRole('textbox', { name: 'Footer content' })).toHaveAttribute('contenteditable', 'true')
    expect(footerRow.getByRole('status')).toHaveTextContent('the visual editor can’t show')
    expect(setValue).not.toHaveBeenCalled()
    fireEvent.click(footerRow.getByRole('button', { name: 'Edit as HTML' }))
    const footer = await footerRow.findByRole('textbox', { name: 'Footer content (HTML)' })
    expect(footer).toHaveValue('<div class="links">Contact</div>')
    fireEvent.change(footer, { target: { value: '<div class="links">Call us</div>' } })
    expect(setValue).toHaveBeenLastCalledWith(['site', 'footer_html'], '<div class="links">Call us</div>')
  })

  it('says to keep what matters inside an image’s safe area', () => {
    expect(imageHints((_key, text) => text, ['png'], { safe: '3:1' })).toContain('Keep what matters in the middle 3:1')
  })

  it('writes a text style whole and without the family it resolves with', () => {
    const resolved = { tokens: { typography: { h1: { size: 32, line: 1.25, weight: 600, family: 'montserrat' } } } }
    const { setValue } = renderEditor({ resolved, current: { tokens: { typography: { body: { weight: 300 } } } } })
    openSection('Typography')
    fireEvent.change(within(rowOf('tokens.typography.h1')).getByRole('spinbutton', { name: 'Heading 1: Size' }), { target: { value: '33' } })
    expect(setValue).toHaveBeenLastCalledWith(['tokens', 'typography', 'h1'], { size: 33, line: 1.25, weight: 600 })
    // One that has only its weight takes the rest from its default
    fireEvent.change(within(rowOf('tokens.typography.body')).getByRole('spinbutton', { name: 'Text: Size' }), { target: { value: '15' } })
    expect(setValue).toHaveBeenLastCalledWith(['tokens', 'typography', 'body'], { size: 15, line: 1.71, weight: 300 })
  })

  it('shows a line height as a ratio of the size, with what it is in px, as typed until it leaves', () => {
    const { setValue, rerender } = renderEditor({ edits: { tokens: { typography: { h1: { size: 32, line: 1.5, weight: 600 } } } } })
    openSection('Typography')
    const row = rowOf('tokens.typography.h1')
    const line = within(row).getByRole('spinbutton', { name: 'Heading 1: Line height' })
    expect(line).toHaveDisplayValue('1.50')
    expect(line).toHaveAttribute('step', '0.01')
    expect(within(row).getByText('×')).toBeInTheDocument()
    expect(within(row).getByText('= 48 px')).toBeInTheDocument()
    fireEvent.change(line, { target: { value: '1.4' } })
    expect(setValue).toHaveBeenLastCalledWith(['tokens', 'typography', 'h1'], { size: 32, line: 1.4, weight: 600 })
    rerender({ edits: { tokens: { typography: { h1: { size: 32, line: 1.4, weight: 600 } } } } })
    expect(line).toHaveDisplayValue('1.4')
    fireEvent.blur(line)
    expect(line).toHaveDisplayValue('1.40')
    // Off the level's limits: said as ratios, not saved
    fireEvent.change(line, { target: { value: '1.8' } })
    expect(within(row).getByRole('alert')).toHaveTextContent('Use 1.00× to 1.60×.')
    expect(setValue).not.toHaveBeenCalledWith(['tokens', 'typography', 'h1'], expect.objectContaining({ line: 1.8 }))
  })
})

// redesign B3b (controls): helpers of the P/Select cases. A P/Select is a combobox
// that shows the chosen option and opens a listbox in the overlay host.
const chosenOf = (combobox) => combobox.querySelector('.odc-select-text').textContent
const pick = async (combobox, name) => {
  fireEvent.click(combobox)
  fireEvent.click(await screen.findByRole('option', { name }))
  await vi.waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
}
const optionNames = async (combobox) => {
  fireEvent.click(combobox)
  const names = within(await screen.findByRole('listbox')).getAllByRole('option').map(option => option.textContent)
  fireEvent.click(combobox)
  await vi.waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
  return names
}

// Screen designs shows only the screens the website paints (`co.ordering.applies_when` of the schema)
describe('Screen designs by website', () => {
  const ALL = ['Product window', 'Header', 'Account invitation', 'Access', 'Store list', 'Store page', 'Home page', 'Order page', 'Checkout', 'Profile', 'Addresses', 'Wallet', 'Promotions', 'My orders', 'Messages', 'Saved cards', 'Sessions', 'Favorites', 'Search', 'Verification', 'New password', 'Help', 'Content pages', 'Ordering home']
  const site = (mode, experience = 'ordering_only', trackingOnly = false) => ({ 'site.mode': mode, 'site.experience': experience, 'site.tracking_only': trackingOnly })
  const cards = () => [...document.querySelectorAll('.odc-te-card h3')].map(heading => heading.textContent)
  const open = (siteValues, extra = {}) => {
    const view = renderEditor({ schema: withScreens({ appliesWhen: true }), site: siteValues, ...extra })
    openSection('Screen designs')
    return view
  }
  const without = (...names) => ALL.filter(name => !names.includes(name))

  it('one store with a Full Website has the Home page, not the Ordering home, the Store list nor Search', () => {
    open(site('single_store', 'full_website'))
    expect(cards()).toEqual(without('Store list', 'Search', 'Ordering home'))
  })

  it('one store with Online Ordering Only has neither Home page, Ordering home, Store list nor Search', () => {
    open(site('single_store'))
    expect(cards()).toEqual(without('Home page', 'Store list', 'Search', 'Ordering home'))
  })

  it('a marketplace has the Ordering home and the Store list, never the Home page', () => {
    open(site('marketplace', 'full_website'))
    expect(cards()).toEqual(without('Home page'))
  })

  it('a franchise has the Ordering home and the Store list, and the Home page only with a Full Website', () => {
    open(site('franchise'))
    expect(cards()).toEqual(without('Home page'))
    cleanup()
    open(site('franchise', 'full_website'))
    expect(cards()).toEqual(ALL)
  })

  it('a tracking-only website has the Header and nothing else', () => {
    open(site('single_store', 'full_website', true))
    expect(cards()).toEqual(['Header'])
  })

  it('follows the website while the editor is open, and keeps the values of a screen it leaves out', () => {
    const edits = { components: { landing: { base: { template: 'magazine' } } } }
    const { setValue, rerender } = open(site('single_store', 'full_website'), { edits })
    expect(rowOf('components.landing.base.template')).not.toBeNull()
    rerender({ schema: withScreens({ appliesWhen: true }), site: site('single_store'), edits })
    expect(cards()).not.toContain('Home page')
    expect(rowOf('components.landing.base.template')).toBeNull()
    rerender({ schema: withScreens({ appliesWhen: true }), site: site('single_store', 'full_website'), edits })
    expect(cards()).toContain('Home page')
    // the one chosen is still the one chosen, and nothing was written on the way
    expect(within(rowOf('components.landing.base.template')).getByRole('radio', { name: /Restaurant magazine/ })).toHaveAttribute('aria-checked', 'true')
    expect(setValue).not.toHaveBeenCalled()
  })

  it('shows every screen when the website is not known or the schema declares no conditions', () => {
    renderEditor({ schema: withScreens({ appliesWhen: true }) })
    openSection('Screen designs')
    expect(cards()).toEqual(ALL)
    cleanup()
    renderEditor({ schema: withScreens(), site: site('single_store', 'ordering_only', true) })
    openSection('Screen designs')
    expect(cards()).toEqual(ALL)
  })

  it('a path whose screen the website does not have is not shown by the editor, so nothing links to it', () => {
    const schema = withScreens({ appliesWhen: true })
    const sections = schema.editor.sections
    const layout = 'components.business_listing_page.base.layout'
    expect(showsPath({ schema, site: site('marketplace') }, layout)).toBe(true)
    expect(showsPath({ schema, site: site('single_store') }, layout)).toBe(false)
    expect(locatePath(schema, sections, layout, site('single_store'))).toBeNull()
    expect(locatePath(schema, sections, layout)).toMatchObject({ section: 'screens' })
  })

  it('reads the conditions from the schema: a setting without a value takes its default, a group it does not name always applies', () => {
    const schema = withScreens({ appliesWhen: true })
    expect(appliesTo(schema, {}, 'screens', 'landing')).toBe(false)
    expect(appliesTo(schema, { 'site.mode': 'franchise', 'site.experience': 'full_website' }, 'screens', 'landing')).toBe(true)
    expect(appliesTo(schema, { 'site.mode': 'single_store' }, 'screens', 'header')).toBe(true)
    expect(appliesTo(schema, { 'site.mode': 'single_store' }, 'screens', 'unknown')).toBe(true)
    expect(appliesTo(schema, undefined, 'screens', 'landing')).toBe(true)
    expect(appliesTo(withScreens(), site('single_store'), 'screens', 'business_listing')).toBe(true)
  })

  it('reads a product’s website: its type from its store or franchise, the rest from its saved settings', () => {
    expect(siteValuesOf({ settings: { experience: 'full_website', tracking_only: false } })).toEqual({ 'site.mode': 'marketplace', 'site.experience': 'full_website', 'site.tracking_only': false })
    expect(siteValuesOf({ business_id: 5 })['site.mode']).toBe('single_store')
    expect(siteValuesOf({ business_id: 5, franchise_id: 9, settings: { mode: 'marketplace' } })['site.mode']).toBe('franchise')
    expect(siteValuesOf(undefined)).toBeUndefined()
  })
})
