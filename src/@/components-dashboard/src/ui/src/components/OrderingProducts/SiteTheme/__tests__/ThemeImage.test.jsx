/* eslint-disable import/first */
// redesign the upload errors open the Product AlertDialog and a valid file opens the Product Dialog with the crop
// (they were the legacy Alert and Modal). The flow is the one of main: JPG/WEBP, 2 MB, crop.
import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  useToast: () => [{}, { showToast: () => {} }],
  ToastType: { Info: 'info', Success: 'success', Error: 'error' },
  DragAndDrop: ({ children }) => <div>{children}</div>,
  ExamineClick: ({ children, onFiles }) => (
    <div><input type='file' data-testid='file' hidden onChange={event => onFiles(event.target.files)} />{children}</div>
  )
}))
vi.mock('../../../Shared', () => ({
  ImageCrop: ({ photo }) => <div data-testid='image-crop'>{photo}</div>
}))

import { ThemeImage } from '../ThemeImage'

const setup = () => {
  render(<ThemeImage valueObject='' handleAddThemeGallery={vi.fn()} handleChangeValue={vi.fn()} />)
  return userEvent.setup({ applyAccept: false })
}

describe('ThemeImage · upload', () => {
  it('a type that is not JPG or WEBP opens the alert with the message and no crop', async () => {
    const user = setup()
    await user.upload(screen.getByTestId('file'), new File(['x'], 'a.png', { type: 'image/png' }))
    const alert = await screen.findByRole('alertdialog', { name: 'Ordering products' })
    expect(alert).toHaveTextContent('Only JPG and WEBP images can be accepted')
    expect(screen.queryByTestId('image-crop')).toBeNull()
  })

  it('a valid file opens the crop dialog with the image', async () => {
    const user = setup()
    await user.upload(screen.getByTestId('file'), new File(['x'], 'a.jpg', { type: 'image/jpeg' }))
    const dialog = await screen.findByRole('dialog', { name: 'Image crop' })
    expect(dialog).toContainElement(await screen.findByTestId('image-crop'))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
})
