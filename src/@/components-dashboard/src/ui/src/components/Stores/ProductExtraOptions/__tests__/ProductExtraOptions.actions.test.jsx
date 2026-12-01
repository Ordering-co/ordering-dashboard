/* eslint-disable import/first */
// the option panel on Product pieces. The actions menu, the delete confirmation, the close button and the dialogs
// (option detail, custom fields, external id) keep the callbacks they had. The controller and the forms inside the dialogs are stand-ins.
import React from 'react'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import themeJson from '~/theme.json'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, text) => text],
  ProductExtraOptions: ({ UIComponent, ...props }) => <UIComponent {...props} />
}))
vi.mock('../../../Shared', () => ({ ImageCrop: () => null }))
vi.mock('../../ProductExtraMetaFields', () => ({ ProductExtraMetaFields: () => <div data-testid='meta-fields' /> }))
vi.mock('../../ProductExtraOptionDetails', () => ({ ProductExtraOptionDetails: () => <div data-testid='option-details' /> }))
vi.mock('../../ProductOptionExternalId', () => ({ ProductOptionExternalId: () => <div data-testid='external-id' /> }))

import { ProductExtraOptions } from '../index'

const EXTRA = {
  id: 7,
  name: 'Toppings',
  options: [{ id: 1, name: 'Cheese', rank: 1, min: 0, max: 2 }, { id: 2, name: 'Ham', rank: 2, min: 1, max: 1 }]
}

const draw = (over = {}) => {
  const props = {
    open: true,
    onClose: vi.fn(),
    extraState: { loading: false, extra: EXTRA },
    changesState: {},
    addChangesState: { name: '', min: 1, max: 1 },
    business: { id: 3 },
    curOption: false,
    openModal: {},
    setOpenModal: vi.fn(),
    setCurOption: vi.fn(),
    handleOpenModal: vi.fn(),
    handleDeleteExtra: vi.fn(),
    handleDuplicateExtra: vi.fn(),
    handleChangeExtraName: vi.fn(),
    handleChangeAddOption: vi.fn(),
    handleAddOption: vi.fn(),
    ...over
  }
  renderWithProviders(<ProductExtraOptions {...props} />, { initialEntries: ['/stores/list'], theme: { ...themeJson, images: {} } })
  return props
}

const pickAction = async (user, name) => {
  await user.click(screen.getByRole('button', { name: 'More actions' }))
  await user.click(await screen.findByRole('menuitem', { name }))
}

afterEach(cleanup)

describe('ProductExtraOptions', () => {
  it('lists the options and opens one with a click', async () => {
    const user = userEvent.setup()
    const props = draw()
    expect(screen.getByText('Cheese')).toBeTruthy()
    await user.click(screen.getByText('Ham'))
    expect(props.handleOpenModal).toHaveBeenCalledWith(EXTRA.options[1], 'edit')
  })

  it('closes with its own button and duplicates from the actions menu', async () => {
    const user = userEvent.setup()
    const props = draw()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(props.onClose).toHaveBeenCalledTimes(1)
    await pickAction(user, 'Duplicate')
    expect(props.handleDuplicateExtra).toHaveBeenCalledTimes(1)
  })

  it('asks before deleting: Accept runs the same delete, Cancel does not', async () => {
    const user = userEvent.setup()
    const props = draw()
    await pickAction(user, 'Delete')
    const confirm = await screen.findByRole('alertdialog', { name: 'Ordering' })
    expect(within(confirm).getByText('Are you sure that you want to delete this extra?')).toBeTruthy()
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(props.handleDeleteExtra).not.toHaveBeenCalled()

    await pickAction(user, 'Delete')
    await user.click(within(await screen.findByRole('alertdialog', { name: 'Ordering' })).getByRole('button', { name: 'Accept' }))
    expect(props.handleDeleteExtra).toHaveBeenCalledTimes(1)
  })

  it('opens the custom fields and the external id from the menu', async () => {
    const user = userEvent.setup()
    const props = draw()
    await pickAction(user, 'Custom Fields')
    expect(props.setOpenModal).toHaveBeenLastCalledWith({ metaField: true })
    await pickAction(user, 'External ID')
    expect(props.setOpenModal).toHaveBeenLastCalledWith({ externalId: true })
  })

  it('shows each dialog named after what it holds, and its X closes it', async () => {
    const user = userEvent.setup()
    const props = draw({ openModal: { edit: true, metaField: true, externalId: true }, curOption: EXTRA.options[0] })
    expect(await screen.findByTestId('option-details')).toBeTruthy()
    expect(screen.getByTestId('meta-fields')).toBeTruthy()
    expect(screen.getByTestId('external-id')).toBeTruthy()
    const fields = screen.getByRole('dialog', { name: 'Custom Fields', hidden: true })
    await user.click(within(fields).getByRole('button', { name: 'Close', hidden: true }))
    expect(props.setOpenModal).toHaveBeenCalledWith({ edit: true, metaField: false, externalId: true })
    expect(screen.getByRole('dialog', { name: 'Product option', hidden: true })).toBeTruthy()
    expect(screen.getByRole('dialog', { name: 'Product extra', hidden: true })).toBeTruthy()
  })

  it('adds an option with Enter from the add row, with the min and max it shows', async () => {
    const user = userEvent.setup()
    const props = draw()
    await user.type(screen.getByPlaceholderText('Write a name'), 'Bacon{Enter}')
    await waitFor(() => expect(props.handleAddOption).toHaveBeenCalledWith({ name: 'Bacon', min: 1, max: 1 }))
  })
})
