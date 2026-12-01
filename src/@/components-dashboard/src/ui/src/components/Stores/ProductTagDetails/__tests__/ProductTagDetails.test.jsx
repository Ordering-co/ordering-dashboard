/* eslint-disable import/first */
// redesign Product › label panel on Product pieces. Covered: the name field reports its change event and the form
// still validates a required name with react-hook-form, Save adds or updates as before, and Delete (only for a saved label) goes
// through the menu and the confirmation: accept deletes, cancel does not.
import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const probe = vi.hoisted(() => ({ tag: null, formState: null, handlers: {}, typed: [] }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  useUtils: () => [{ optimizeImage: (url) => url }],
  DragAndDrop: ({ children }) => <div>{children}</div>,
  ExamineClick: ({ children }) => <div>{children}</div>,
  ProductTagDetails: ({ UIComponent, ...props }) => (
    <UIComponent
      {...props}
      tagState={{ tag: probe.tag }}
      formState={probe.formState}
      {...probe.handlers}
    />
  )
}))
vi.mock('../../../Shared', () => ({ ImageCrop: () => null }))

import { ProductTagDetails } from '../index'

beforeEach(() => {
  probe.tag = { id: 8, name: 'Vegan', image: null }
  probe.formState = { loading: false, changes: {}, error: null }
  probe.typed = []
  probe.handlers = {
    handlechangeImage: vi.fn(),
    // the field is controlled by the (mocked) controller, so read the event while it is being handled
    handleChangeInput: vi.fn(event => probe.typed.push([event.target.name, event.target.value])),
    handleUpdateProductTag: vi.fn(),
    handleDeleteProductTag: vi.fn(),
    handleAddProductTag: vi.fn(),
    handleChangeItem: vi.fn()
  }
})

describe('ProductTagDetails', () => {
  it('reports the change of the name with the event of the field (named name)', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProductTagDetails />)
    await user.type(screen.getByLabelText('Name'), '!')
    expect(probe.typed[0]).toEqual(['name', 'Vegan!'])
  })

  it('saves a changed saved label with the update, and a new one with the add', async () => {
    const user = userEvent.setup()
    probe.formState = { loading: false, changes: { name: 'Vegan!' }, error: null }
    const { unmount } = renderWithProviders(<ProductTagDetails />)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(probe.handlers.handleUpdateProductTag).toHaveBeenCalledTimes(1))
    expect(probe.handlers.handleAddProductTag).not.toHaveBeenCalled()
    unmount()

    probe.tag = null
    probe.formState = { loading: false, changes: { name: 'New' }, error: null }
    renderWithProviders(<ProductTagDetails />)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(probe.handlers.handleAddProductTag).toHaveBeenCalledTimes(1))
  })

  it('a label without a name opens the alert with the required message and saves nothing', async () => {
    const user = userEvent.setup()
    probe.tag = null
    probe.formState = { loading: false, changes: { image: 'data:image/png;base64,AA' }, error: null }
    renderWithProviders(<ProductTagDetails />)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Name is required')
    expect(probe.handlers.handleAddProductTag).not.toHaveBeenCalled()
  })

  it('offers Delete only for a saved label, and deletes after the confirmation is accepted', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProductTagDetails />)
    await user.click(screen.getByRole('button', { name: 'More actions' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('Are you sure that you want to delete this product tag?')
    expect(probe.handlers.handleDeleteProductTag).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Accept' }))
    expect(probe.handlers.handleDeleteProductTag).toHaveBeenCalledTimes(1)
  })

  it('cancelling the confirmation deletes nothing, and a new label has no Delete', async () => {
    const user = userEvent.setup()
    const { unmount } = renderWithProviders(<ProductTagDetails />)
    await user.click(screen.getByRole('button', { name: 'More actions' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    await screen.findByRole('alertdialog')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(probe.handlers.handleDeleteProductTag).not.toHaveBeenCalled()
    unmount()

    probe.tag = null
    renderWithProviders(<ProductTagDetails />)
    expect(screen.queryByRole('button', { name: 'More actions' })).not.toBeInTheDocument()
  })
})
