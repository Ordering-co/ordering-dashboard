/* eslint-disable import/first */
// redesign Product › Videos on Product pieces. Covered: the saved links and their delete, the confirmation
// (same callback as the legacy Confirm: accept deletes, cancel does not), the add field reports its change event as before,
// and a bad link opens the alert.
import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const probe = vi.hoisted(() => ({ state: null, changes: {}, handlers: {} }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  ProductGallery: ({ UIComponent, ...props }) => (
    <UIComponent
      {...props}
      productGalleryState={probe.state}
      changesState={{ changes: probe.changes, error: null, loading: false }}
      {...probe.handlers}
    />
  )
}))

import { ProductVideos } from '../index'

beforeEach(() => {
  probe.state = { loading: false, photos: [], videos: [{ id: 5, type: 2, video: 'https://youtu.be/aaaaaaaaaaa' }] }
  probe.changes = {}
  probe.handlers = {
    handleDeteteProductGalleryItem: vi.fn(),
    handleChangeInput: vi.fn(),
    handleAddGalleryProduct: vi.fn()
  }
})

describe('ProductVideos', () => {
  it('lists the saved links with a delete each', () => {
    renderWithProviders(<ProductVideos />)
    expect(screen.getByText('https://youtu.be/aaaaaaaaaaa')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
  })

  it('deletes only after the confirmation is accepted, with the same id and type', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProductVideos />)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('Are you sure that you want to delete this video url?')
    expect(probe.handlers.handleDeteteProductGalleryItem).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Accept' }))
    expect(probe.handlers.handleDeteteProductGalleryItem).toHaveBeenCalledWith(5, 2)
  })

  it('cancelling the confirmation deletes nothing', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProductVideos />)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await screen.findByRole('alertdialog')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(probe.handlers.handleDeteteProductGalleryItem).not.toHaveBeenCalled()
  })

  it('hands the change event of the add field to the controller (named video)', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProductVideos />)
    await user.type(screen.getByPlaceholderText('Youtube Video URL'), 'x')
    const [event, id] = probe.handlers.handleChangeInput.mock.calls[0]
    expect(event.target.name).toBe('video')
    expect(event.target.value).toBe('x')
    expect(id).toBeNull()
  })

  it('a link that is not a YouTube address opens the alert and adds nothing', async () => {
    const user = userEvent.setup()
    probe.changes = { video: 'not a link' }
    renderWithProviders(<ProductVideos />)
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('The video ID is not valid')
    expect(probe.handlers.handleAddGalleryProduct).not.toHaveBeenCalled()
  })
})
