/* eslint-disable import/first */
// redesign Product › Images on Product pieces. Covered: the tile's title field reports its change event with the
// photo id as before, delete goes through the row menu and the confirmation (accept deletes with the same id and type, cancel
// does not), and an error from the controller opens the alert.
import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const probe = vi.hoisted(() => ({ state: null, changes: null, handlers: {} }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  DragAndDrop: ({ children }) => <div>{children}</div>,
  ExamineClick: ({ children }) => <div>{children}</div>,
  ProductGallery: ({ UIComponent, ...props }) => (
    <UIComponent
      {...props}
      productGalleryState={probe.state}
      changesState={probe.changes}
      {...probe.handlers}
    />
  )
}))
vi.mock('../../../Shared', () => ({ ImageCrop: () => null }))

import { ProductGallery } from '../index'

beforeEach(() => {
  probe.state = { loading: false, photos: [{ id: 3, type: 1, title: 'Front', file: 'https://img.test/a.png' }], videos: [] }
  probe.changes = { changes: {}, error: null, loading: false }
  probe.handlers = {
    handleChangeImage: vi.fn(),
    handleChangeInput: vi.fn(),
    handleAddGalleryProduct: vi.fn(),
    handleDeteteProductGalleryItem: vi.fn(),
    handleChangeItem: vi.fn()
  }
})

const askDelete = async (user) => {
  await user.click(screen.getByRole('button', { name: 'More actions' }))
  await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
  return screen.findByRole('alertdialog')
}

describe('ProductGallery', () => {
  it('reports the title change of a tile with the photo id', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProductGallery />)
    await user.type(screen.getAllByLabelText('Title')[0], '!')
    const [event, id] = probe.handlers.handleChangeInput.mock.calls[0]
    expect(event.target.name).toBe('title')
    expect(event.target.value).toBe('Front!')
    expect(id).toBe(3)
  })

  it('deletes the image only after the confirmation is accepted, with the same id and type', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProductGallery />)
    const dialog = await askDelete(user)
    expect(dialog).toHaveTextContent('Are you sure that you want to delete this image?')
    expect(probe.handlers.handleDeteteProductGalleryItem).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Accept' }))
    expect(probe.handlers.handleDeteteProductGalleryItem).toHaveBeenCalledWith(3, 1)
  })

  it('cancelling the confirmation deletes nothing', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProductGallery />)
    await askDelete(user)
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(probe.handlers.handleDeteteProductGalleryItem).not.toHaveBeenCalled()
  })

  it('adds an image from the last tile', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProductGallery />)
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(probe.handlers.handleAddGalleryProduct).toHaveBeenCalledWith(1)
  })

  it('shows the error of the controller in the alert', async () => {
    probe.changes = { changes: {}, error: ['The image could not be saved'], loading: false }
    renderWithProviders(<ProductGallery />)
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('The image could not be saved')
  })
})
