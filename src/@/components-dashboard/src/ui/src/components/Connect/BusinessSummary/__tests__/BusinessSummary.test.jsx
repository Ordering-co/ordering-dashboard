// redesign 5.1 copy: labels in sentence case (C14), approved with the catalog sync on 2026-10-06.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import theme from '~/theme.json'
import checkmateLogo from '~/assets/images/ItsaCheckmateLogo.png'
import deliverectLogo from '~/assets/images/deliverect.png'
import { POS_SETUP_CALL_PROVIDERS, POS_SETUP_CALL_URL } from '../../../../utils/connectAccess'

const state = vi.hoisted(() => ({ level: 2 }))

vi.mock('~components', () => ({
  useLanguage: () => [{ language: { code: 'en' } }, (_key, fallback) => fallback],
  useApi: () => [{ project: 'kosherkav' }],
  useConfig: () => [{ configs: {} }],
  useSession: () => [{ user: { level: state.level } }],
  useToast: () => [null, { showToast: vi.fn() }],
  ToastType: { Error: 'error' }
}))
vi.mock('posthog-js/react', () => ({
  useActiveFeatureFlags: () => []
}))
vi.mock('../../../../hooks/useWindowSize', () => ({
  useWindowSize: () => ({ width: 1200 })
}))

import { BusinessSummary } from '../index'

const renderSummary = (overrides = {}) => {
  const props = {
    businessState: { loading: false, business: { name: 'Test Store', third_party_integrations: [] } },
    integrationsList: { thirdPartyIntegrations: [] },
    formState: { changes: {} },
    handleInstallPosIntegration: vi.fn(async () => ({ installed: false, integration: null })),
    handleConnectBusiness: vi.fn(),
    handleSelectIntegration: vi.fn(),
    handleSelectedItem: vi.fn(),
    handleSync: vi.fn(),
    ...overrides
  }
  renderWithProviders(<BusinessSummary {...props} />, {
    theme: { ...theme, images: { general: { ItsaCheckmateLogo: checkmateLogo, deliverect: deliverectLogo } } }
  })
  return props
}

describe('POS setup calls', () => {
  beforeEach(() => {
    state.level = 2
  })

  it.each([0, 2])('shows no booking link and no setup-call card for level %s: neither Checkmate nor Deliverect', (level) => {
    state.level = level
    renderSummary()
    expect(screen.queryByRole('img', { name: 'Checkmate' })).not.toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Deliverect' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Contact admin' })).not.toBeInTheDocument()
    expect(document.querySelector('.connect-pos-wrapper')).not.toBeInTheDocument()
  })

  it('lists the API-provided Checkmate and Deliverect like any integration, with no setup-call entry', () => {
    const props = renderSummary({
      integrationsList: {
        thirdPartyIntegrations: [
          { id: 1, name: 'ItsaCheckmate', plugin_id: 1, plugin: { key: 'itsacheckmate_integration' } },
          { id: 2, name: 'Deliverect POS', plugin_root: 'deliverect_plugin', plugin_id: 2 }
        ]
      }
    })
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Contact admin' })).not.toBeInTheDocument()
    expect(screen.getByText('Deliverect POS')).toBeInTheDocument()
    const row = within(screen.getByText('ItsaCheckmate').closest('.connect-pos-wrapper'))
    fireEvent.click(row.getByRole('button', { name: 'Connect' }))
    expect(props.handleConnectBusiness).toHaveBeenCalledWith(1, { enabled: true }, expect.any(Function))
  })

  it('does not add or replace integrations in Sales channels', () => {
    const props = renderSummary({ fromSalesChannels: true, integrationsList: { thirdPartyIntegrations: [{ id: 2, name: 'Deliverect', plugin_id: 2 }] } })
    expect(screen.queryByRole('link', { name: /Connect (Checkmate|Deliverect)/ })).not.toBeInTheDocument()
    expect(screen.queryByText('Checkmate')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Connect' }))
    expect(props.handleConnectBusiness).toHaveBeenCalledWith(2, { enabled: true }, expect.any(Function))
  })
})

// No POS is set up through a call today (POS_SETUP_CALL_PROVIDERS is empty), but the mechanism stays in the product: one made-up
// provider in the real list for these tests, taken out after each of them. Its logo is any image the theme has.
describe('POS setup calls, with a setup-call provider in the list', () => {
  beforeEach(() => {
    state.level = 2
    POS_SETUP_CALL_PROVIDERS.push({ name: 'Callpos', logoKey: 'ItsaCheckmateLogo', aliases: ['callpos'] })
  })
  afterEach(() => {
    POS_SETUP_CALL_PROVIDERS.length = 0
  })

  it('shows the booking link with its logo for admins', () => {
    state.level = 0
    const props = renderSummary()
    expect(screen.getByRole('img', { name: 'Callpos' })).toHaveAttribute('src', checkmateLogo)
    const links = [screen.getByRole('link', { name: 'Connect Callpos' })]
    expect(screen.getAllByRole('link')).toHaveLength(1)
    links.forEach(link => {
      expect(link).toHaveAttribute('href', POS_SETUP_CALL_URL)
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noopener noreferrer')
      fireEvent.click(link)
    })
    expect(props.handleInstallPosIntegration).not.toHaveBeenCalled()
    expect(props.handleConnectBusiness).not.toHaveBeenCalled()
    expect(props.handleSelectIntegration).not.toHaveBeenCalled()
    expect(props.handleSync).not.toHaveBeenCalled()
  })

  it.each([2, undefined, 1])('shows only disabled Contact admin buttons for non-admin level %s', (level) => {
    state.level = level
    const props = renderSummary()
    expect(screen.getByRole('img', { name: 'Callpos' })).toHaveAttribute('src', checkmateLogo)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    const buttons = screen.getAllByRole('button', { name: 'Contact admin' })
    expect(buttons).toHaveLength(1)
    buttons.forEach(button => {
      expect(button).toBeDisabled()
      expect(button).not.toHaveAttribute('href')
      fireEvent.click(button)
    })
    expect(props.handleInstallPosIntegration).not.toHaveBeenCalled()
    expect(props.handleConnectBusiness).not.toHaveBeenCalled()
    expect(props.handleSelectIntegration).not.toHaveBeenCalled()
    expect(props.handleSync).not.toHaveBeenCalled()
  })

  it('replaces the API-provided setup entry of the provider without duplicates, and lists the rest like any integration', () => {
    renderSummary({
      integrationsList: {
        thirdPartyIntegrations: [
          { id: 1, name: 'Callpos POS', plugin_id: 1 },
          { id: 2, name: 'ItsaCheckmate', plugin_id: 2 },
          { id: 3, name: 'Deliverect POS', plugin_root: 'deliverect_plugin', plugin_id: 3 }
        ]
      },
      businessState: { business: { third_party_integrations: [{ third_party_integration_id: 1 }] } }
    })
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Contact admin' })).toHaveLength(1)
    expect(screen.queryByText('Callpos POS')).not.toBeInTheDocument()
    expect(screen.getByText('ItsaCheckmate')).toBeInTheDocument()
    expect(screen.getByText('Deliverect POS')).toBeInTheDocument()
  })

  it('does not add or replace integrations in Sales channels', () => {
    const props = renderSummary({ fromSalesChannels: true, integrationsList: { thirdPartyIntegrations: [{ id: 1, name: 'Callpos POS', plugin_id: 1 }] } })
    expect(screen.queryByRole('link', { name: 'Connect Callpos' })).not.toBeInTheDocument()
    expect(screen.queryByText('Callpos')).not.toBeInTheDocument()
    fireEvent.click(within(screen.getByText('Callpos POS').closest('.connect-pos-wrapper')).getByRole('button', { name: 'Connect' }))
    expect(props.handleConnectBusiness).toHaveBeenCalledWith(1, { enabled: true }, expect.any(Function))
  })
})

describe('POS integration actions', () => {
  it.each([
    { plugin_id: 9, plugin: { root: 'https://calendly.com', setup_url: '/pos/meet' } },
    { plugin_id: 9, plugin: { root: 'https://plugin.test', links: { setup: 'https://calendly.com/pos/meet' } } },
    { plugin_id: null, plugin_root: 'https://calendly.com/pos/meet' }
  ])('restricts other POS with Calendly setup metadata: %j', (metadata) => {
    state.level = 2
    const props = renderSummary({
      integrationsList: { thirdPartyIntegrations: [{ id: 9, name: 'Other POS', ...metadata }] },
      businessState: { business: { third_party_integrations: metadata.plugin_id ? [{ third_party_integration_id: 9 }] : [] } }
    })
    const row = within(screen.getByText('Other POS').closest('.connect-pos-wrapper'))
    const button = row.getByRole('button', { name: 'Contact admin' })
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(props.handleSync).not.toHaveBeenCalled()
    expect(props.handleInstallPosIntegration).not.toHaveBeenCalled()
    expect(props.handleConnectBusiness).not.toHaveBeenCalled()
  })

  it('preserves the admin setup action for other Calendly POS', async () => {
    state.level = 0
    const props = renderSummary({
      integrationsList: { thirdPartyIntegrations: [{ id: 9, name: 'Other POS', plugin_id: 9, plugin: { root: 'https://calendly.com', setup_url: '/pos/meet' } }] },
      businessState: { business: { third_party_integrations: [{ third_party_integration_id: 9 }] } }
    })
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Setup' })))
    expect(props.handleSync).toHaveBeenCalledWith('/pos/meet', 'https://calendly.com')
  })

  const integrationsList = {
    thirdPartyIntegrations: [
      { id: 3, name: 'Install POS', plugin_root: 'install-root' },
      { id: 4, name: 'Connect POS', plugin_id: 4 },
      { id: 5, name: 'Setup POS', plugin_id: 5, plugin: { setup_url: 'https://example.com/setup', root: 'existing', name: 'Existing' } }
    ]
  }
  const businessState = { business: { third_party_integrations: [{ third_party_integration_id: 5 }] } }

  it('keeps plugin setup open when the scrim is clicked and closes from the dialog button', async () => {
    state.level = 0
    const setupUrl = 'https://example.com/setup'
    const handleSync = vi.fn().mockResolvedValue(setupUrl)
    renderSummary({ integrationsList, businessState, handleSync })

    fireEvent.click(screen.getByRole('button', { name: 'Setup' }))
    const dialog = await screen.findByRole('dialog', { name: 'Existing' })
    const iframe = within(dialog).getByTitle('Existing')
    expect(iframe).toHaveAttribute('src', setupUrl)

    fireEvent.click(dialog.parentElement.querySelector('.odc-overlay-backdrop'))
    expect(screen.getByRole('dialog', { name: 'Existing' })).toBe(dialog)
    expect(within(dialog).getByTitle('Existing')).toBe(iframe)
    expect(handleSync).toHaveBeenCalledTimes(1)

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Existing' })).not.toBeInTheDocument())
  })

  it('gives an admin Install, Connect and Setup and never shows Contact Us', async () => {
    state.level = 0
    const props = renderSummary({ integrationsList, businessState })
    expect(screen.queryByText('Contact Us')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Contact administrator' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Install' }))
    expect(props.handleInstallPosIntegration).not.toHaveBeenCalled()
    expect(screen.getByRole('alertdialog', { name: 'Ordering' })).toHaveTextContent('This installs Install POS for the whole project and connects it to this store.')
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Accept' })))
    expect(props.handleInstallPosIntegration).toHaveBeenCalledWith(expect.objectContaining({ id: 3, plugin_root: 'install-root' }))
    fireEvent.click(within(screen.getByText('Connect POS').closest('.connect-pos-wrapper')).getByRole('button', { name: 'Connect' }))
    expect(props.handleConnectBusiness).toHaveBeenCalledWith(4, { enabled: true }, expect.any(Function))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Setup' })))
    expect(props.handleSync).toHaveBeenCalledWith('https://example.com/setup', 'existing')
  })

  it('installs a catalog POS, connects it to the store and opens its panel in one flow', async () => {
    state.level = 0
    const installed = { id: 430, key: 'square_pos_integration', name: 'Square', plugin_id: 2477, plugin: { root: 'https://square.test' } }
    const updateBusiness = vi.fn()
    const handleInstallPosIntegration = vi.fn(async () => ({ installed: true, integration: installed }))
    let finishConnection
    const handleConnectBusiness = vi.fn((id, data, callback) => new Promise(resolve => {
      finishConnection = () => { callback(); resolve() }
    }))
    const catalogSquare = { id: 'catalog:square_pos_integration', key: 'square_pos_integration', name: 'Square', plugin_id: null, plugin_root: 'https://square.test', source: 'catalog' }
    renderSummary({
      integrationsList: { thirdPartyIntegrations: [catalogSquare] },
      updateBusiness,
      handleInstallPosIntegration,
      handleConnectBusiness
    })

    fireEvent.click(screen.getByRole('button', { name: 'Install' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Ordering' })
    expect(dialog).toHaveTextContent('This installs Square for the whole project and connects it to this store.')
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
    await waitFor(() => expect(cancel).toHaveFocus())
    fireEvent.click(document.querySelector('.odc-overlay-backdrop'))
    expect(dialog).toBeInTheDocument()

    const accept = within(dialog).getByRole('button', { name: 'Accept' })
    expect(accept).toHaveAttribute('data-variant', 'primary')
    await act(async () => fireEvent.click(accept))
    expect(accept).toHaveAttribute('aria-busy', 'true')
    expect(cancel).toBeDisabled()
    fireEvent.click(accept)
    expect(handleInstallPosIntegration).toHaveBeenCalledExactlyOnceWith(catalogSquare)
    expect(handleConnectBusiness).toHaveBeenCalledWith(430, { enabled: true }, expect.any(Function))

    await act(async () => finishConnection())
    expect(updateBusiness).toHaveBeenCalledOnce()
    await waitFor(() => expect(dialog).not.toBeInTheDocument())
  })

  it('does not connect the store when the install fails or is still finishing', async () => {
    state.level = 0
    const handleConnectBusiness = vi.fn()
    const handleInstallPosIntegration = vi.fn()
      .mockResolvedValueOnce({ installed: false, integration: null })
      .mockResolvedValueOnce({ installed: true, integration: null })
    renderSummary({
      integrationsList: { thirdPartyIntegrations: [{ id: 3, key: 'clover_integration', name: 'Clover', plugin_root: 'https://clover.test' }] },
      handleInstallPosIntegration,
      handleConnectBusiness
    })

    for (let attempt = 0; attempt < 2; attempt++) {
      fireEvent.click(screen.getByRole('button', { name: 'Install' }))
      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Accept' })))
    }

    expect(handleInstallPosIntegration).toHaveBeenCalledTimes(2)
    expect(handleConnectBusiness).not.toHaveBeenCalled()
  })

  it('only installs when the store is already connected to another POS', async () => {
    state.level = 0
    const handleInstallPosIntegration = vi.fn(async () => ({ installed: true, integration: { id: 430, plugin_id: 2477 } }))
    const handleConnectBusiness = vi.fn()
    const square = { id: 'catalog:square_pos_integration', key: 'square_pos_integration', name: 'Square', type: 'pos', plugin_id: null, plugin_root: 'https://square.test' }
    renderSummary({
      integrationsList: { thirdPartyIntegrations: [{ id: 133, key: 'simphony_integration', name: 'Simphony', type: 'pos', plugin_id: 1 }, square] },
      businessState: { business: { third_party_integrations: [{ third_party_integration_id: 133 }] } },
      handleInstallPosIntegration,
      handleConnectBusiness
    })

    fireEvent.click(screen.getByRole('button', { name: 'Install' }))
    expect(screen.getByRole('alertdialog', { name: 'Ordering' })).toHaveTextContent('This installs Square for the whole project. This store stays connected to Simphony.')
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Accept' })))

    expect(handleInstallPosIntegration).toHaveBeenCalledWith(square)
    expect(handleConnectBusiness).not.toHaveBeenCalled()
  })

  it('still connects sales channels after installing even if the store has a POS', async () => {
    state.level = 0
    const channel = { id: 67, key: 'rappi_integration', name: 'Rappi', type: 'sales_channel', plugin_id: null, plugin_root: 'https://rappi.test' }
    const handleInstallPosIntegration = vi.fn(async () => ({ installed: true, integration: { ...channel, plugin_id: 9 } }))
    const handleConnectBusiness = vi.fn()
    renderSummary({
      fromSalesChannels: true,
      integrationsList: { thirdPartyIntegrations: [channel] },
      businessState: { business: { third_party_integrations: [{ third_party_integration_id: 133 }] } },
      handleInstallPosIntegration,
      handleConnectBusiness
    })

    fireEvent.click(screen.getByRole('button', { name: 'Install' }))
    expect(screen.getByRole('alertdialog', { name: 'Ordering' })).toHaveTextContent('This installs Rappi for the whole project and connects it to this store.')
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Accept' })))

    expect(handleConnectBusiness).toHaveBeenCalledWith(67, { enabled: true }, expect.any(Function))
  })

  it('shows Installing on the POS being installed and blocks the other buttons', () => {
    state.level = 0
    renderSummary({
      integrationsList: {
        thirdPartyIntegrations: [
          { id: 3, key: 'square_pos_integration', name: 'Square', plugin_root: 'https://square.test' },
          { id: 4, key: 'clover_integration', name: 'Clover', plugin_root: 'https://clover.test' }
        ]
      },
      installingPluginRoot: 'https://square.test'
    })

    expect(screen.getByRole('button', { name: 'Installing...' })).toBeDisabled()
    expect(within(screen.getByText('Clover').closest('.connect-pos-wrapper')).getByRole('button', { name: 'Install' })).toBeDisabled()
  })

  it.each([0, 2])('preserves non-Calendly links.setup for level %s', async (level) => {
    state.level = level
    const props = renderSummary({
      integrationsList: { thirdPartyIntegrations: [{ id: 298, name: 'Wansoft', plugin_id: 1717, plugin: { root: 'https://wansoft.test', setup_url: null, links: { setup: '/views/setup?b=1' } } }] },
      businessState: { business: { third_party_integrations: [{ third_party_integration_id: 298 }] } }
    })

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Setup' })))
    expect(props.handleSync).toHaveBeenCalledWith('/views/setup?b=1', 'https://wansoft.test')
  })

  it('lets a business owner Connect and Setup but asks the administrator to install missing plugins', async () => {
    state.level = 2
    const props = renderSummary({ integrationsList, businessState })
    expect(screen.queryByText('Contact Us')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Install' })).not.toBeInTheDocument()
    const contactAdmin = within(screen.getByText('Install POS').closest('.connect-pos-wrapper')).getByRole('button', { name: 'Contact administrator' })
    expect(contactAdmin).toBeDisabled()
    fireEvent.click(contactAdmin)
    expect(props.handleInstallPosIntegration).not.toHaveBeenCalled()
    fireEvent.click(within(screen.getByText('Connect POS').closest('.connect-pos-wrapper')).getByRole('button', { name: 'Connect' }))
    expect(props.handleConnectBusiness).toHaveBeenCalledWith(4, { enabled: true }, expect.any(Function))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Setup' })))
    expect(props.handleSync).toHaveBeenCalledWith('https://example.com/setup', 'existing')
  })
})

// P10: api-core has no automatic menu sync (no menu_type, auto_sync or schedule; only on-demand syncs), so the setup form
// that `isHideSetupForm = true` hid since 2025-05-06 was dead. These hold before and after deleting it: nothing a person sees changes.
describe('no automatic sync form (P10)', () => {
  it.each([0, 2])('never shows the menu sync options, the schedule, Sync now, Save or Delete for level %s', async (level) => {
    state.level = level
    const { handleSelectedItem } = renderSummary()
    for (const text of ['Menu Sync & Send Order', 'Menu Sync', 'Sync automatically', 'Daily', 'Weekly', 'Monthly', 'Manual only', 'Sync now', 'Disconnect', 'Save']) {
      expect(screen.queryByText(text)).not.toBeInTheDocument()
    }
    fireEvent.click(screen.getByRole('button', { name: 'Actions' }))
    const customFields = await screen.findByRole('menuitem', { name: 'Custom fields' })
    expect(screen.queryByRole('menuitem', { name: 'Delete' })).not.toBeInTheDocument()
    fireEvent.click(customFields)
    expect(handleSelectedItem).toHaveBeenCalledExactlyOnceWith('custom_fields')
  })
})
