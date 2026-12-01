import React, { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { SettingsModules } from '../index'

const state = vi.hoisted(() => ({
  configId: vi.fn(),
  save: vi.fn(),
  refresh: vi.fn(),
  showToast: vi.fn(),
  level: 0,
  configState: {},
  refreshConfigs: null
}))

vi.mock('~components/contexts/ApiContext', () => ({
  useApi: () => [{ setAccessToken: () => ({ configs: state.configId }) }]
}))
vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ token: 'test-token', user: { level: state.level } }]
}))
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [state.configState, { refreshConfigs: state.refreshConfigs }]
}))
vi.mock('~components/contexts/LanguageContext', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback]
}))
vi.mock('~components/contexts/ToastContext', () => ({
  ToastType: { Error: 'ERROR' },
  useToast: () => [null, { showToast: state.showToast }]
}))

const config = (value) => ({ school_module_enabled: { id: 77, value } })

const ModulesWithConfigs = ({ initialConfigs, loading }) => {
  const [configs, setConfigs] = useState(initialConfigs)
  state.configState = { configs, loading }
  state.refreshConfigs = async () => {
    setConfigs(await state.refresh())
  }
  return <SettingsModules />
}

const renderModules = (initialConfigs = config('0'), loading = false) => render(
  <MemoryRouter>
    <ModulesWithConfigs initialConfigs={initialConfigs} loading={loading} />
  </MemoryRouter>
)

beforeEach(() => {
  vi.resetAllMocks()
  state.level = 0
  state.configId.mockReturnValue({ save: state.save })
  state.save.mockResolvedValue({ content: { error: false } })
})

afterEach(cleanup)

describe('Settings Modules', () => {
  it('shows Schools as disabled and opens its route after enabling and refreshing the config', async () => {
    state.refresh.mockResolvedValue(config('1'))
    renderModules()
    expect(screen.getByRole('heading', { name: 'Schools' })).toBeInTheDocument()
    expect(screen.getByText(/school meal programs/)).toBeInTheDocument()
    expect(screen.getByText('Disabled')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Open Schools' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Enable school module' }))

    expect(state.configId).toHaveBeenCalledWith(77)
    expect(state.save).toHaveBeenCalledExactlyOnceWith({ value: '1' })
    expect(state.refresh).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole('link', { name: 'Open Schools' })).toHaveAttribute('href', '/schools')
    expect(screen.getByText('Enabled')).toBeInTheDocument()
  })

  it('confirms that data is kept before disabling Schools', async () => {
    state.refresh.mockResolvedValue(config('0'))
    renderModules(config('1'))
    expect(screen.getByRole('link', { name: 'Open Schools' })).toHaveAttribute('href', '/schools')
    await userEvent.click(screen.getByRole('button', { name: 'Disable school module' }))

    const dialog = within(screen.getByRole('alertdialog'))
    expect(dialog.getByText(/keep their data/)).toBeInTheDocument()
    expect(state.save).not.toHaveBeenCalled()
    await userEvent.click(dialog.getByRole('button', { name: 'Disable module' }))

    expect(state.save).toHaveBeenCalledExactlyOnceWith({ value: '0' })
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Open Schools' })).not.toBeInTheDocument())
    expect(screen.getByText('Disabled')).toBeInTheDocument()
  })

  it.each([{}, { school_module_enabled: { value: '0' } }])('explains when there is no editable config row', (configs) => {
    renderModules(configs)
    expect(screen.getByText(/missing the School module setting/)).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('does not show a toggle to a business owner', () => {
    state.level = 2
    renderModules(config('1'))
    expect(screen.getByText('Enabled')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('waits for config loading before showing the module state', () => {
    renderModules({}, true)
    expect(screen.getByRole('status')).toHaveTextContent('Loading')
    expect(screen.queryByText(/missing the School module setting/)).not.toBeInTheDocument()
  })
})
