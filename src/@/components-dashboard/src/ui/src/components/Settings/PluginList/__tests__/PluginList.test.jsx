/* eslint-disable import/first */
// Settings › Plugins on the Product pieces. The controller, the plugin-page hook and the plugin page dialog are stubs; the
// table, switch, menu, search, pagination and dialogs are the real ones. What it checks is what the page sends: the same calls and payloads.
import React from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const mocks = vi.hoisted(() => ({ showPluginPage: vi.fn() }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  useApi: () => [{ project: 'demo' }],
  PluginList: ({ UIComponent, ...props }) => <UIComponent {...props} />
}))

vi.mock('../../../../hooks/usePluginPage', () => ({
  useShowPluginPage: () => mocks.showPluginPage
}))

vi.mock('../../../Connect/PosMenu/PluginFrameDialog', () => ({
  PluginFrameDialog: ({ frame }) => (frame?.open ? <div data-testid='plugin-frame' /> : null)
}))

import { PluginList } from '../index'

const plugins = [
  { id: 1, name: 'Clover', enabled: true, root: '/clover', hooks: [1, 2], links: { general_settings: 'https://clover.test/settings' } },
  { id: 2, name: 'Stripe tools', enabled: false, root: '/stripe', hooks: [], links: {} }
]
const sysPlugins = [
  { id: 90, name: 'Loyalty', installed: false },
  { id: 91, name: 'Reports', installed: true }
]

const renderList = (overrides = {}) => {
  const props = {
    pluginListState: { loading: false, plugins, sysPlugins, error: null },
    isAddMode: false,
    setIsAddMode: vi.fn(),
    setNewUrl: vi.fn(),
    handleAddNewPlugin: vi.fn(),
    actionState: {},
    handleDeletePlugin: vi.fn(),
    handleUpdatePlugin: vi.fn(),
    handleInstallSysPlugin: vi.fn(),
    ...overrides
  }
  renderWithProviders(<PluginList {...props} />)
  return props
}

beforeEach(() => {
  mocks.showPluginPage.mockClear()
})

describe('Settings › Plugins on Product', () => {
  it('lists the plugins with their hooks and the system plugins apart', () => {
    renderList()
    expect(screen.getByRole('heading', { level: 1, name: 'Plugins' })).toBeInTheDocument()
    expect(screen.getByText('Clover (2 Hooks)')).toBeInTheDocument()
    expect(screen.getByText('Stripe tools (0 Hooks)')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'System Plugins' })).toBeInTheDocument()
    expect(screen.getByText('Installed')).toBeInTheDocument()
  })

  it('the Enable switch of each plugin sends its enabled state', async () => {
    const user = userEvent.setup()
    const { handleUpdatePlugin } = renderList()
    expect(screen.getByRole('switch', { name: 'Enable: Clover' })).toBeChecked()

    await user.click(screen.getByRole('switch', { name: 'Enable: Stripe tools' }))
    expect(handleUpdatePlugin).toHaveBeenCalledWith(2, { enabled: true })
    expect(mocks.showPluginPage).not.toHaveBeenCalled()
  })

  it('Update from the row menu sends the plugin root', async () => {
    const user = userEvent.setup()
    const { handleUpdatePlugin } = renderList()
    await user.click(screen.getByRole('button', { name: 'Actions for Clover' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Update' }))

    expect(handleUpdatePlugin).toHaveBeenCalledWith(1, { root: '/clover' })
    expect(mocks.showPluginPage).not.toHaveBeenCalled()
  })

  it('Delete asks first; Cancel keeps the plugin and Delete removes that one once', async () => {
    const user = userEvent.setup()
    const { handleDeletePlugin } = renderList()
    await user.click(screen.getByRole('button', { name: 'Actions for Clover' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))

    let dialog = await screen.findByRole('alertdialog', { name: 'Are you sure to delete this plugin?' })
    expect(handleDeletePlugin).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(handleDeletePlugin).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Actions for Stripe tools' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(handleDeletePlugin).toHaveBeenCalledTimes(1)
    expect(handleDeletePlugin).toHaveBeenCalledWith(2, expect.any(Function))
  })

  it('a row with a settings page opens it; one without does not', async () => {
    const user = userEvent.setup()
    renderList()
    await user.click(screen.getByText('Stripe tools (0 Hooks)'))
    expect(mocks.showPluginPage).not.toHaveBeenCalled()

    await user.click(screen.getByText('Clover (2 Hooks)'))
    expect(mocks.showPluginPage).toHaveBeenCalledWith(plugins[0], 'general_settings')
  })

  it('the search filters the plugins and says so when none matches', async () => {
    const user = userEvent.setup()
    renderList()
    const search = screen.getByRole('searchbox', { name: 'Search' })

    await user.type(search, 'clov')
    expect(screen.queryByText('Stripe tools (0 Hooks)')).not.toBeInTheDocument()
    expect(screen.getByText('Clover (2 Hooks)')).toBeInTheDocument()

    await user.clear(search)
    await user.type(search, 'zzz')
    expect(await screen.findByText('No results found')).toBeInTheDocument()
  })

  it('Add plugin turns the add mode on, and in add mode the URL and the add button send the new plugin', async () => {
    const user = userEvent.setup()
    const first = renderList()
    await user.click(screen.getByRole('button', { name: 'Add plugin' }))
    expect(first.setIsAddMode).toHaveBeenCalledWith(true)
    await user.click(screen.getByRole('button', { name: 'Add new plugin' }))
    expect(first.setIsAddMode).toHaveBeenCalledTimes(2)
  })

  it('in add mode the URL goes to setNewUrl and Add a new plugin calls handleAddNewPlugin', async () => {
    const user = userEvent.setup()
    const { setNewUrl, handleAddNewPlugin } = renderList({ isAddMode: true })

    await user.type(screen.getByRole('textbox', { name: 'Url' }), 'https://p.test')
    expect(setNewUrl).toHaveBeenLastCalledWith('https://p.test')
    await user.click(screen.getByRole('button', { name: 'Add a new plugin' }))
    expect(handleAddNewPlugin).toHaveBeenCalledWith(expect.any(Function))
  })

  it('Install sends the system plugin id; an installed one has no button', async () => {
    const user = userEvent.setup()
    const { handleInstallSysPlugin } = renderList()
    expect(screen.getAllByRole('button', { name: 'Install' })).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Install' }))
    expect(handleInstallSysPlugin).toHaveBeenCalledWith(90, expect.any(Function))
  })

  it('shows an action error in an alert', async () => {
    renderList({ actionState: { error: ['Something failed'] } })
    const alert = await screen.findByRole('alertdialog')
    expect(alert).toHaveTextContent('Something failed')
  })

  it('shows loading rows while the plugins load, with no foot', () => {
    renderList({ pluginListState: { loading: true, plugins: [], sysPlugins: [], error: null } })
    expect(screen.getAllByRole('table')[0]).toHaveAttribute('aria-busy', 'true')
    expect(screen.queryByRole('button', { name: 'Add new plugin' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument()
  })

  it('uses no legacy control', () => {
    renderList()
    expect(document.querySelector('.dropdown, .dropdown-toggle, .btn')).toBeNull()
  })
})
