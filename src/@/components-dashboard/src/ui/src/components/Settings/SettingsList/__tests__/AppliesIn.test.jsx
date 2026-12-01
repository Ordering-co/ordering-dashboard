/* eslint-disable import/first */
// (point 3): the «Applies in» line under a setting: chips per product, the popover on a desktop, the sheet on a phone.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const mocks = vi.hoisted(() => ({ dictionary: {} }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (key, fallback) => mocks.dictionary[key] ?? fallback ?? key]
}))

import { SettingsSupportContext } from '../../../../../../contexts/SettingsSupportContext'
import { readSettingsDeclaration } from '../../../../../../utils/settingsSupport'
import { AppliesIn } from '../AppliesIn'

const originalMatchMedia = window.matchMedia

const declaration = (settings) => readSettingsDeclaration({
  site: { $extensions: { 'co.ordering.settings': { version: 1, settings } } }
})

const websiteSupport = declaration([
  { key: 'guest_checkout_enabled', support: 'full' },
  { key: 'order_types_allowed', support: 'partial', note_key: 'SETTING_SUPPORT_NOTE_WEB_SEAT_DELIVERY', note: 'Seat delivery is never offered, even if you allow it.' },
  { key: 'driver_tip_options', support: 'none', note: 'Tips are not offered here.' }
])

const products = [
  { id: 'builder:marketplace_website', kind: 'builder', productType: 'marketplace_website', declaration: websiteSupport },
  { id: 'builder:kiosk_app', kind: 'builder', productType: 'kiosk_app', declaration: null },
  { id: 'legacy:website', kind: 'legacy', code: 'website', name: 'Website', declaration: null }
]

const renderLine = (settingKey, { value = { products }, name = 'Order types' } = {}) => render(
  <SettingsSupportContext.Provider value={value}>
    <AppliesIn settingKey={settingKey} settingName={name} />
  </SettingsSupportContext.Provider>
)

const setPhone = (matches) => {
  window.matchMedia = vi.fn().mockImplementation(query => ({
    matches,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  }))
}

beforeEach(() => {
  mocks.dictionary = {}
  setPhone(false)
})

afterEach(() => {
  window.matchMedia = originalMatchMedia
  document.getElementById('app-modals')?.remove()
})

describe('AppliesIn · desktop', () => {
  it('lists the products, Not supported and Partial first, then Not declared, then Supported', () => {
    renderLine('order_types_allowed')
    const list = screen.getByRole('list', { name: 'Applies in' })
    const items = within(list).getAllByRole('listitem').map(item => item.textContent)
    expect(items).toEqual([
      'Marketplace website Partial',
      'Kiosk app Not declared',
      'Website Not declared'
    ])
  })

  it('shows a Supported product as quiet text, not a button', () => {
    renderLine('guest_checkout_enabled')
    const supported = screen.getByText('Marketplace website').closest('.odc-applies-chip')
    expect(supported).toHaveAttribute('data-state', 'full')
    expect(supported.tagName).toBe('SPAN')
    expect(screen.queryByRole('button', { name: /Marketplace website/ })).toBeNull()
    // the other two products say nothing about this key
    expect(screen.getByRole('button', { name: 'Kiosk app Not declared' })).toBeInTheDocument()
  })

  it('opens the note of a Partial product in a popover and Escape closes it with the focus back on the chip', async () => {
    const user = userEvent.setup()
    renderLine('order_types_allowed')
    const chip = screen.getByRole('button', { name: 'Marketplace website Partial' })
    expect(chip).toHaveAttribute('aria-expanded', 'false')

    await user.click(chip)
    const popup = await screen.findByRole('dialog', { name: 'Marketplace website · Partial', hidden: true })
    expect(chip).toHaveAttribute('aria-expanded', 'true')
    expect(within(popup).getByText('Marketplace website · Partial')).toBeInTheDocument()
    expect(within(popup).getByText('Seat delivery is never offered, even if you allow it.')).toBeInTheDocument()
    expect(within(popup).getByText('Declared by Marketplace website.')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Marketplace website · Partial', hidden: true })).toBeNull())
    expect(chip).toHaveAttribute('aria-expanded', 'false')
    expect(chip).toHaveFocus()
  })

  it('says a Not declared product does not declare it, without a «Declared by» foot', async () => {
    const user = userEvent.setup()
    renderLine('order_types_allowed')
    await user.click(screen.getByRole('button', { name: 'Website Not declared' }))
    const popup = await screen.findByRole('dialog', { name: 'Website · Not declared', hidden: true })
    expect(within(popup).getByText('This product doesn’t declare it, so the Dashboard can’t tell.')).toBeInTheDocument()
    expect(within(popup).queryByText(/Declared by/)).toBeNull()
  })

  it('shows a Not supported note and uses the translation of the note key when there is one', async () => {
    mocks.dictionary = { SETTING_SUPPORT_NOTE_WEB_SEAT_DELIVERY: 'La entrega en el asiento nunca se ofrece.' }
    const user = userEvent.setup()
    const view = renderLine('driver_tip_options')
    expect(view.container.querySelector('.odc-applies-chip[data-state="none"]')).toHaveTextContent('Marketplace website Not supported')
    await user.click(screen.getByRole('button', { name: 'Marketplace website Not supported' }))
    expect(await screen.findByText('Tips are not offered here.')).toBeInTheDocument()
    await user.keyboard('{Escape}')

    view.unmount()
    renderLine('order_types_allowed')
    await user.click(screen.getByRole('button', { name: 'Marketplace website Partial' }))
    expect(await screen.findByText('La entrega en el asiento nunca se ofrece.')).toBeInTheDocument()
  })

  it('renders nothing when no product declares the key, or without the provider', () => {
    const view = renderLine('wallet_cash_enabled')
    expect(view.container).toBeEmptyDOMElement()
    view.unmount()
    const bare = render(<AppliesIn settingKey='order_types_allowed' settingName='Order types' />)
    expect(bare.container).toBeEmptyDOMElement()
    bare.unmount()
    const empty = renderLine('order_types_allowed', { value: { products: [] } })
    expect(empty.container).toBeEmptyDOMElement()
  })

  it('has no Details button on a desktop', () => {
    renderLine('order_types_allowed')
    expect(screen.queryByRole('button', { name: 'Details' })).toBeNull()
  })
})

describe('AppliesIn · phone', () => {
  beforeEach(() => setPhone(true))

  it('wraps the chips as plain text: no popover trigger, a Details button instead', () => {
    renderLine('order_types_allowed')
    expect(screen.queryByRole('button', { name: /Partial|Not declared/ })).toBeNull()
    expect(screen.getByText('Marketplace website').closest('.odc-applies-chip').tagName).toBe('SPAN')
    expect(screen.getByRole('button', { name: 'Details' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('opens a sheet with every product and what it says, and Escape returns the focus to Details', async () => {
    const user = userEvent.setup()
    renderLine('order_types_allowed')
    const details = screen.getByRole('button', { name: 'Details' })
    await user.click(details)

    const sheet = await screen.findByRole('dialog', { name: 'Order types', hidden: true })
    expect(details).toHaveAttribute('aria-expanded', 'true')
    expect(within(sheet).getByText('Where it applies')).toBeInTheDocument()
    const rows = within(sheet).getAllByRole('listitem')
    expect(rows).toHaveLength(3)
    expect(rows[0]).toHaveTextContent('Marketplace website')
    expect(rows[0]).toHaveTextContent('Partial')
    expect(rows[0]).toHaveTextContent('Seat delivery is never offered, even if you allow it.')
    expect(rows[1]).toHaveTextContent('Kiosk app')
    expect(rows[1]).toHaveTextContent('This product doesn’t declare it, so the Dashboard can’t tell.')

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Order types', hidden: true })).toBeNull())
    expect(details).toHaveFocus()
  })
})
