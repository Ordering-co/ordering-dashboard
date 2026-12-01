/* eslint-disable import/first */
// (point 3): inside the hub, SettingsList draws the «Applies in» line under the rows whose key a product declares, and
// under no other. The real controller drives the real UI; only the API call, the contexts and a few heavy leaves are replaced.
import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { within } from '@testing-library/react'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import theme from '~/theme.json'
import { createDashboardTheme } from '~/brand/adapter'

const translate = (key, fallback) => fallback ?? key

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, translate],
  useConfig: () => [{ configs: {} }, { refreshConfigs: vi.fn() }],
  SettingsList: () => null
}))
vi.mock('../../../../../../contexts/SessionContext', () => ({ useSession: () => [{ loading: false, token: 'token' }] }))
vi.mock('../../../../../../contexts/ApiContext', () => ({ useApi: () => [{ setAccessToken: () => ({ configs: () => ({ save: async () => ({ content: { error: false, result: {} } }) }) }) }] }))
vi.mock('../../../../../../contexts/ToastContext', () => ({
  useToast: () => [{}, { showToast: vi.fn() }],
  ToastType: { Info: 'info', Success: 'success', Error: 'error' }
}))
vi.mock('../../../../../../contexts/LanguageContext', () => ({ useLanguage: () => [{}, translate] }))
vi.mock('../../../../../../contexts/ConfigContext', () => ({ useConfig: () => [{ configs: {} }, { refreshConfigs: vi.fn() }] }))
vi.mock('../../../Shared', () => ({ ColorPicker: () => null, NotFoundSource: () => null }))
vi.mock('../../SettingsSelectUI', () => ({ SettingsSelectUI: () => null }))
vi.mock('../../SettingsImage', () => ({ SettingsImage: () => null }))
vi.mock('../HubImageField', () => ({ HubImageField: () => null }))

import { SettingsList as Controller } from '../../../../../../components/SettingsList'
import { SettingsHubFormContext } from '../../SettingsHubForm/SettingsHubFormContext'
import { SettingsSupportContext } from '../../../../../../contexts/SettingsSupportContext'
import { readSettingsDeclaration } from '../../../../../../utils/settingsSupport'
import { SettingsListUI } from '../index'

const dashboardTheme = createDashboardTheme(theme)
const yesNo = [{ text: 'Yes', value: '1' }, { text: 'No', value: '0' }]

const website = readSettingsDeclaration({
  site: {
    $extensions: {
      'co.ordering.settings': {
        version: 1,
        settings: [
          { key: 'guest_checkout_enabled', support: 'full' },
          { key: 'max_days_preorder', support: 'partial', note_key: 'SETTING_SUPPORT_NOTE_WEB_MAX_DAYS_FALLBACK', note: 'Used only when the order type has no window of its own.' },
          { key: 'reservation_enabled', support: 'partial', note_key: 'SETTING_SUPPORT_NOTE_WEB_RESERVE_BUTTON_ONLY', note: 'Only shows or hides the Reserve button.' }
        ]
      }
    }
  }
})
const products = [
  { id: 'builder:marketplace_website', kind: 'builder', productType: 'marketplace_website', declaration: website },
  { id: 'builder:kiosk_app', kind: 'builder', productType: 'kiosk_app', declaration: null }
]

const configs = [
  { id: 1, key: 'guest_checkout_enabled', name: 'Guest checkout', description: 'Let customers check out without an account.', type: 2, value: '1', options: yesNo },
  { id: 2, key: 'reservation_enabled', name: 'Reservation enabled', description: 'Turn reservations on.', type: 3, value: '1', options: yesNo },
  { id: 3, key: 'invoice_footer', name: 'Invoice footer', description: 'Printed under the total.', type: 1, value: 'Thanks' }
]

const renderList = ({ value = { products }, hub = { product: true, report: vi.fn() } } = {}) => renderWithProviders(
  <SettingsSupportContext.Provider value={value}>
    <SettingsHubFormContext.Provider value={hub}>
      <Controller category={{ id: 1, key: 'cat', configs }} UIComponent={SettingsListUI} configOptionsToHide={[]} isRemoveGeneralTitle />
    </SettingsHubFormContext.Provider>
  </SettingsSupportContext.Provider>,
  { theme: dashboardTheme }
)

const rowOf = (key) => document.getElementById(`settings-focus-${key}`)

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
})

describe('SettingsListUI · Applies in', () => {
  it('draws the line under the declared keys only', () => {
    renderList()
    expect(within(rowOf('guest_checkout_enabled')).getByRole('list', { name: 'Applies in' })).toBeInTheDocument()
    expect(within(rowOf('reservation_enabled')).getByRole('list', { name: 'Applies in' })).toBeInTheDocument()
    expect(within(rowOf('invoice_footer')).queryByText('Applies in')).toBeNull()
    expect(document.querySelectorAll('.odc-applies')).toHaveLength(2)
  })

  it('says what each product declares for that key', () => {
    renderList()
    const guest = within(rowOf('guest_checkout_enabled'))
    expect(guest.getByText('Marketplace website').closest('.odc-applies-chip')).toHaveAttribute('data-state', 'full')
    expect(guest.getByRole('button', { name: 'Kiosk app Not declared' })).toBeInTheDocument()
    const reservation = within(rowOf('reservation_enabled'))
    expect(reservation.getByRole('button', { name: 'Marketplace website Partial' })).toBeInTheDocument()
  })

  it('keeps the control of the row working next to the line', () => {
    renderList()
    expect(within(rowOf('guest_checkout_enabled')).getByRole('switch')).toHaveAttribute('aria-checked', 'true')
  })

  it('draws no line when nothing is declared, outside the hub, or without the provider', () => {
    const empty = renderList({ value: { products: [] } })
    expect(document.querySelectorAll('.odc-applies')).toHaveLength(0)
    empty.unmount()

    const outside = renderList({ hub: null })
    expect(document.querySelectorAll('.odc-applies')).toHaveLength(0)
    outside.unmount()

    renderWithProviders(
      <SettingsHubFormContext.Provider value={{ product: true, report: vi.fn() }}>
        <Controller category={{ id: 1, key: 'cat', configs }} UIComponent={SettingsListUI} configOptionsToHide={[]} isRemoveGeneralTitle />
      </SettingsHubFormContext.Provider>,
      { theme: dashboardTheme }
    )
    expect(document.querySelectorAll('.odc-applies')).toHaveLength(0)
  })

  it('also draws it under a setting that a custom block renders (the preorder window)', () => {
    const blockConfigs = [{ id: 9, key: 'max_days_preorder', name: 'Max days preorder', type: 1, value: '30' }]
    renderWithProviders(
      <SettingsSupportContext.Provider value={{ products }}>
        <SettingsHubFormContext.Provider value={{ product: true, report: vi.fn() }}>
          <Controller category={{ id: 2, key: 'pro_preorder', configs: blockConfigs }} UIComponent={SettingsListUI} configOptionsToHide={[]} isRemoveGeneralTitle />
        </SettingsHubFormContext.Provider>
      </SettingsSupportContext.Provider>,
      { theme: dashboardTheme }
    )
    expect(within(rowOf('max_days_preorder')).getByRole('button', { name: 'Marketplace website Partial' })).toBeInTheDocument()
  })
})
