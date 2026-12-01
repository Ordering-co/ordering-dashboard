import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

// The controller is replaced by a shell that renders the UI with the props the real one passes.
const runtime = vi.hoisted(() => ({ actionState: {} }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  ApiKeysList: ({ UIComponent, ...props }) => <UIComponent {...props} actionState={runtime.actionState} />
}))

import { BacCredomatic } from '../index'

describe('BacCredomatic panel', () => {
  afterEach(() => {
    runtime.actionState = {}
    vi.restoreAllMocks()
  })

  it('closes through onClose from the sheet', async () => {
    const onClose = vi.fn()
    renderWithProviders(<BacCredomatic onClose={onClose} />, { initialEntries: ['/settings?id=1'] })
    await userEvent.click(await screen.findByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('opens the more info dialog with the id kept, and opens the links in a new tab', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    renderWithProviders(<BacCredomatic onClose={vi.fn()} />, { initialEntries: ['/settings?id=1'] })
    await userEvent.click(await screen.findByRole('button', { name: 'All settings' }))
    expect(await screen.findByRole('dialog', { name: 'More Info' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Contact us' }))
    expect(open).toHaveBeenCalledWith('https://www.ordering.co/contact/', '_blank', 'noopener,noreferrer')
  })

  it('shows the API error in an alert', async () => {
    runtime.actionState = { error: ['Boom'] }
    renderWithProviders(<BacCredomatic onClose={vi.fn()} />, { initialEntries: ['/settings?id=1'] })
    expect(await screen.findByText('Boom')).toBeInTheDocument()
  })
})
