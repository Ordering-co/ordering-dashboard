/* eslint-disable import/first */
// deleting a fee asks first (ConfirmDialog: Accept deletes it, Cancel and Close keep it), and every other message of the
// section is an alert with one Accept (AlertDialog). The controller is a stand-in that keeps `alertState` like the real one.
import React from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider } from 'styled-components'
import { describe, expect, it, vi } from 'vitest'

const probe = vi.hoisted(() => ({ handleDeleteTax: null, formState: { loading: false, changes: {} } }))

vi.mock('../../../../../../index', async (importOriginal) => {
  const ReactModule = await import('react')
  return {
    ...(await importOriginal()),
    useLanguage: () => [{}, (_key, text) => text],
    useSession: () => [{ user: { level: 0 }, token: 'x' }],
    useUtils: () => [{ parsePrice: value => String(value), optimizeImage: url => url }],
    ProductDetailsAdvanced: ({ UIComponent, ...props }) => {
      const [taxToEdit, setTaxToEdit] = ReactModule.useState({ action: null, payload: null })
      const [alertState, setAlertState] = ReactModule.useState({ open: false, content: [] })
      return ReactModule.createElement(UIComponent, {
        ...props,
        formState: probe.formState,
        productState: { product: {}, loading: false },
        business: { id: 1 },
        taxes: {},
        fees: { 'id:8': { id: 8, name: 'Service', fixed: 0, percentage: 5 } },
        taxToEdit,
        setTaxToEdit,
        formTaxChanges: {},
        setFormTaxChanges: vi.fn(),
        alertState,
        setAlertState,
        handleChangeTax: vi.fn(),
        handleSaveTax: vi.fn(),
        handleDeleteTax: (...args) => probe.handleDeleteTax(...args),
        handleClickProperty: vi.fn(),
        handleClickProperties: vi.fn(),
        handleUpdateClick: vi.fn()
      })
    }
  }
})
vi.mock('../../../../styles/Select/FirstSelect', () => ({
  Select: ({ onDelete }) => onDelete ? <button type='button' onClick={() => onDelete(8)}>delete the fee</button> : null
}))
vi.mock('../../../../styles/MultiSelect', () => ({ MultiSelect: () => null }))

import { ProductDetailsAdvanced } from '../index'

const renderSection = () => render(
  <ThemeProvider theme={{ colors: {}, fonts: {}, images: {} }}>
    <ProductDetailsAdvanced />
  </ThemeProvider>
)

describe('ProductDetailsAdvanced · confirmations and alerts', () => {
  it('asks before deleting a fee; Accept deletes it and closes', async () => {
    probe.handleDeleteTax = vi.fn()
    probe.formState = { loading: false, changes: {} }
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole('button', { name: 'delete the fee' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete fee' })
    expect(within(dialog).getByText('Are you sure do you want delete this fee?')).toBeTruthy()
    expect(probe.handleDeleteTax).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('button', { name: 'Accept' }))
    expect(probe.handleDeleteTax).toHaveBeenCalledTimes(1)
    expect(probe.handleDeleteTax).toHaveBeenCalledWith(8, 'fees')
    expect(screen.queryByRole('alertdialog', { name: 'Delete fee' })).toBeNull()
  })

  it('Cancel keeps the fee', async () => {
    probe.handleDeleteTax = vi.fn()
    probe.formState = { loading: false, changes: {} }
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole('button', { name: 'delete the fee' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete fee' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(probe.handleDeleteTax).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog', { name: 'Delete fee' })).toBeNull()
  })

  it('an error of the save is an alert with one Accept that only closes it', async () => {
    probe.handleDeleteTax = vi.fn()
    probe.formState = { loading: false, changes: {}, result: { error: true, result: ['The cost is not valid'] } }
    const user = userEvent.setup()
    renderSection()
    const dialog = await screen.findByRole('alertdialog', { name: 'Error' })
    expect(within(dialog).getByText('The cost is not valid')).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Accept' }))
    expect(probe.handleDeleteTax).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog', { name: 'Error' })).toBeNull()
  })
})
