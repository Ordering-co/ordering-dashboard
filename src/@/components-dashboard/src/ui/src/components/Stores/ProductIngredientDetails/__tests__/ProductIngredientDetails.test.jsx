/* eslint-disable import/first */
// redesign Product › ingredient panel on Product pieces. Covered: the name field reports its change event, Save and
// Enter add (new) or update (saved) as before, Delete goes through the menu and the confirmation (accept deletes, cancel does not),
// and `embedded` (inside the dialog of a narrow window) leaves the title and the close button to the dialog.
import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const probe = vi.hoisted(() => ({ add: false, changes: {}, handlers: {}, typed: [] }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  ProductIngredient: ({ UIComponent, ...props }) => (
    <UIComponent
      {...props}
      isAddMode={probe.add}
      ingredientState={{ loading: false, ingredient: probe.add ? null : { id: 4, name: 'Salt' } }}
      changesState={probe.changes}
      {...probe.handlers}
    />
  )
}))

import { ProductIngredientDetails } from '../index'

beforeEach(() => {
  probe.add = false
  probe.changes = {}
  probe.typed = []
  probe.handlers = {
    // the field is controlled by the (mocked) controller, so read the event while it is being handled
    handleChangeInput: vi.fn(event => probe.typed.push([event.target.name, event.target.value])),
    handleDeleteIngredient: vi.fn(),
    handleAddIngredient: vi.fn(),
    handleUpdateIngredient: vi.fn()
  }
})

describe('ProductIngredientDetails', () => {
  it('shows the name as title and field, and reports the change with the event of the field', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProductIngredientDetails />)
    expect(screen.getByRole('heading', { name: 'Salt' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('Name'), '!')
    expect(probe.typed[0]).toEqual(['name', 'Salt!'])
  })

  it('Save updates a saved ingredient and Add creates a new one', async () => {
    const user = userEvent.setup()
    probe.changes = { name: 'Salt!' }
    const { unmount } = renderWithProviders(<ProductIngredientDetails />)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(probe.handlers.handleUpdateIngredient).toHaveBeenCalledTimes(1)
    unmount()

    probe.add = true
    probe.changes = { name: 'Pepper' }
    renderWithProviders(<ProductIngredientDetails />)
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(probe.handlers.handleAddIngredient).toHaveBeenCalledTimes(1)
  })

  it('Enter in the name saves when there is a change, and does nothing without one', async () => {
    renderWithProviders(<ProductIngredientDetails />)
    fireEvent.keyDown(screen.getByLabelText('Name'), { key: 'Enter', keyCode: 13 })
    expect(probe.handlers.handleUpdateIngredient).not.toHaveBeenCalled()
  })

  it('Enter in the name updates when the ingredient has a change', () => {
    probe.changes = { name: 'Salt!' }
    renderWithProviders(<ProductIngredientDetails />)
    fireEvent.keyDown(screen.getByLabelText('Name'), { key: 'Enter', keyCode: 13 })
    expect(probe.handlers.handleUpdateIngredient).toHaveBeenCalledTimes(1)
  })

  it('deletes only after the confirmation is accepted', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProductIngredientDetails />)
    await user.click(screen.getByRole('button', { name: 'More actions' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Are you sure to delete this Ingredient?')
    expect(probe.handlers.handleDeleteIngredient).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Accept' }))
    expect(probe.handlers.handleDeleteIngredient).toHaveBeenCalledTimes(1)
  })

  it('cancelling the confirmation deletes nothing', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProductIngredientDetails />)
    await user.click(screen.getByRole('button', { name: 'More actions' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    await screen.findByRole('alertdialog')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(probe.handlers.handleDeleteIngredient).not.toHaveBeenCalled()
  })

  it('closes with its own button, and embedded leaves the title and the close button to the dialog', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const { unmount } = renderWithProviders(<ProductIngredientDetails onClose={onClose} />)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    unmount()

    renderWithProviders(<ProductIngredientDetails onClose={onClose} embedded />)
    expect(screen.queryByRole('heading', { name: 'Salt' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More actions' })).toBeInTheDocument()
  })
})
