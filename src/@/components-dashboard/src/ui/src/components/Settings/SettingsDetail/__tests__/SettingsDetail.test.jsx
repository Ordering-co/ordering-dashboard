/* eslint-disable import/first */
// the Settings side panel draws Product pieces (IconButton, Button, Skeleton, Dialog). Behavior pinned here: the
// loading skeleton, the close and expand buttons, «All settings» opening the list, and the narrow-window dialog.
import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const mocks = vi.hoisted(() => ({ width: 1200 }))

vi.mock('../../../../../../index', () => ({ useLanguage: () => [{}, (_key, fallback) => fallback] }))
vi.mock('../../../../hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: mocks.width }) }))
vi.mock('../../../Shared', () => ({ NotFoundSource: () => null }))
vi.mock('../../SettingsList', () => ({ SettingsList: () => <div data-testid='settings-list' /> }))
vi.mock('../../EmailSetting', () => ({ EmailSetting: () => null }))
vi.mock('../../NotificationSetting', () => ({ NotificationSetting: () => null }))

import { SettingsDetail } from '../index'

const category = { id: 3, key: 'general', name: 'General', description: 'Basics', support_url: 'https://help.test' }
const setup = (props = {}) => renderWithProviders(
  <SettingsDetail open category={category} onClose={vi.fn()} onBasicSettingsRedirect={vi.fn()} {...props} />
)

describe('SettingsDetail', () => {
  it('shows a busy skeleton in the panel while the category has not arrived', () => {
    const { container } = setup({ category: null })
    expect(container.querySelector('[aria-busy="true"] .odc-skeleton')).not.toBeNull()
  })

  it('closes from its named button and calls onClose once', async () => {
    const onClose = vi.fn()
    setup({ onClose })
    await userEvent.click(screen.getAllByRole('button', { name: 'Close' })[0])
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('expands to the full width and back, with a button named after the next action', async () => {
    const { container } = setup()
    const panel = container.querySelector('#catDescription')
    await userEvent.click(screen.getByRole('button', { name: 'Expand' }))
    expect(panel.style.width).toBe('var(--app-width, 100vw)')
    await userEvent.click(screen.getByRole('button', { name: 'Collapse' }))
    expect(panel.style.width).toBe('var(--od-x-store-panel)')
  })

  it('«All settings» opens the settings list beside the panel on a wide window', async () => {
    mocks.width = 1200
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'All settings' }))
    expect(screen.getByTestId('settings-list')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('on a narrow window the list opens in a dialog that closes through onBasicSettingsRedirect', async () => {
    mocks.width = 800
    const onBasicSettingsRedirect = vi.fn()
    setup({ onBasicSettingsRedirect })
    await userEvent.click(screen.getByRole('button', { name: 'All settings' }))
    const dialog = await screen.findByRole('dialog', { name: 'General' })
    expect(dialog).toContainElement(screen.getByTestId('settings-list'))
    await userEvent.click(screen.getAllByRole('button', { name: 'Close' }).at(-1))
    expect(onBasicSettingsRedirect).toHaveBeenCalledWith({ category: 3 })
  })
})
