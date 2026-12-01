/* eslint-disable import/first */
// the option's name editor is a Product Dialog now (it was a legacy Modal). Save still sends only the name through
// handleUpdateExtraState and closes it; an empty name still stops with the «Name is required» alert and sends nothing. The checkbox
// of each row still reports the product's options through handleProductExtraState.
import React from 'react'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import themeJson from '~/theme.json'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, text) => text],
  ProductExtras: ({ UIComponent, ...props }) => <UIComponent {...props} />
}))
vi.mock('../../../../utils', () => ({ addQueryToUrl: vi.fn(), removeQueryToUrl: vi.fn() }))
vi.mock('../../ProductExtraOptions', () => ({ ProductExtraOptions: () => null }))
vi.mock('../../SnoozeComponent', () => ({ SnoozeComponent: () => null }))

import { ProductExtras } from '../index'

const draw = () => {
  const props = {
    productState: { product: { extras: [] } },
    extrasState: { loading: false, extras: [{ id: 1, name: 'Toppings', rank: 1 }, { id: 2, name: 'Sauces', rank: 2 }] },
    setIsExtendExtraOpen: vi.fn(),
    handleProductExtraState: vi.fn(),
    handleUpdateExtraState: vi.fn().mockResolvedValue({ ok: true }),
    handleUpdateBusinessState: vi.fn(),
    handleChangeExtraInput: vi.fn(),
    handleOpenAddForm: vi.fn(),
    handleAddExtra: vi.fn(),
    handleDragStart: vi.fn(),
    hanldeDragOver: vi.fn(),
    handleDrop: vi.fn(),
    handleDragEnd: vi.fn(),
    setExtrasState: vi.fn(),
    business: { id: 3 }
  }
  renderWithProviders(<ProductExtras {...props} />, { initialEntries: ['/stores/list'], theme: { ...themeJson, images: {} } })
  return props
}

const openEdit = async (user, name = 'Toppings') => {
  await user.click(screen.getByRole('button', { name: `Edit ${name}` }))
  return screen.findByRole('dialog', { name: 'Product option' })
}

afterEach(cleanup)

describe('ProductExtras · edit name', () => {
  it('opens with the option name and saves only the new name, then closes', async () => {
    const user = userEvent.setup()
    const props = draw()
    const dialog = await openEdit(user)
    const field = within(dialog).getByRole('textbox', { name: 'Name' })
    expect(field).toHaveValue('Toppings')
    await user.clear(field)
    await user.type(field, 'Extras')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(props.handleUpdateExtraState).toHaveBeenCalledWith(1, { name: 'Extras' })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Product option' })).toBeNull())
  })

  it('an empty name sends nothing and says the name is required', async () => {
    const user = userEvent.setup()
    const props = draw()
    const dialog = await openEdit(user)
    await user.clear(within(dialog).getByRole('textbox', { name: 'Name' }))
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    const alert = await screen.findByRole('alertdialog', { name: 'Ordering' })
    expect(within(alert).getByText('Name is required')).toBeTruthy()
    expect(props.handleUpdateExtraState).not.toHaveBeenCalled()
    await user.click(within(alert).getByRole('button', { name: 'Accept' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })

  it('its X closes the editor without saving', async () => {
    const user = userEvent.setup()
    const props = draw()
    const dialog = await openEdit(user, 'Sauces')
    expect(within(dialog).getByRole('textbox', { name: 'Name' })).toHaveValue('Sauces')
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Product option' })).toBeNull())
    expect(props.handleUpdateExtraState).not.toHaveBeenCalled()
  })

  it('each checkbox adds or removes its option on the product', async () => {
    const user = userEvent.setup()
    const props = draw()
    await user.click(screen.getByRole('checkbox', { name: 'Sauces' }))
    await waitFor(() => expect(props.handleProductExtraState).toHaveBeenLastCalledWith([2]))
    await user.click(screen.getByRole('checkbox', { name: 'Sauces' }))
    await waitFor(() => expect(props.handleProductExtraState).toHaveBeenLastCalledWith([]))
  })
})
