/* eslint-disable import/first */
// redesign InsertLink, InsertVideo and InsertImage moved from the legacy Modal/Input/Checkbox/
// Alert/Confirm/react-loading-skeleton to Shared/Product's Dialog, TextField, Checkbox, AlertDialog,
// ConfirmDialog and Skeleton. These tests cover each dialog's own API (`open`, `onClose`) and the exact
// `editorContext.invoke` calls RichHtmlEditor relies on.
import React from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  DragAndDrop: ({ children }) => <div>{children}</div>,
  // Same contract as the real ExamineClick (MyProducts/AdvancedSettings/ImageBox.test.jsx): a hidden file
  // input whose change reaches `onFiles`.
  ExamineClick: ({ onFiles, childRef, children }) => (
    <div>
      <input
        type='file'
        data-testid='file-input'
        ref={(e) => childRef && childRef(e)}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => onFiles && onFiles(e.target.files)}
        style={{ display: 'none' }}
      />
      {children}
    </div>
  )
}))

import { InsertImage } from '../InsertImage'
import { InsertLink } from '../InsertLink'
import { InsertVideo } from '../InsertVideo'

afterEach(() => document.getElementById('app-modals')?.remove())

describe('InsertLink', () => {
  it('fills text, url and the new-window checkbox, and inserts the link with the exact args', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const handleRestoreEditor = vi.fn()
    const editorContext = { invoke: vi.fn() }
    render(<InsertLink open onClose={onClose} editorContext={editorContext} handleRestoreEditor={handleRestoreEditor} />)
    const dialog = await screen.findByRole('dialog', { name: 'Insert link' })
    const [text, url] = within(dialog).getAllByRole('textbox')
    await user.type(text, 'the menu')
    await user.type(url, '/menu')
    await user.click(within(dialog).getByRole('checkbox', { name: 'Open in a new window' }))
    await user.click(within(dialog).getByRole('button', { name: 'Insert' }))
    expect(handleRestoreEditor).toHaveBeenCalledOnce()
    expect(editorContext.invoke).toHaveBeenCalledWith('editor.createLink', {
      text: 'the menu',
      url: '/menu',
      isNewWindow: false,
      isButton: false
    })
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('falls back to "button" as the text and keeps isNewWindow true when isLinkButton is set and nothing is typed', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const editorContext = { invoke: vi.fn() }
    render(<InsertLink open onClose={onClose} editorContext={editorContext} handleRestoreEditor={() => {}} isLinkButton />)
    const dialog = await screen.findByRole('dialog', { name: 'Insert link' })
    await user.click(within(dialog).getByRole('button', { name: 'Insert' }))
    expect(editorContext.invoke).toHaveBeenCalledWith('editor.createLink', {
      text: 'button',
      url: '',
      isNewWindow: true,
      isButton: true
    })
  })

  it('draws nothing while closed', () => {
    render(<InsertLink open={false} onClose={() => {}} editorContext={{ invoke: vi.fn() }} handleRestoreEditor={() => {}} />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('InsertVideo', () => {
  it('pastes the same embedded iframe RichHtmlEditor expects, byte-identical (formatUrlVideo, not this dialog, owns the embed URL)', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const handleRestoreEditor = vi.fn()
    const editorContext = { invoke: vi.fn() }
    render(<InsertVideo open onClose={onClose} editorContext={editorContext} handleRestoreEditor={handleRestoreEditor} />)
    const dialog = await screen.findByRole('dialog', { name: 'Insert video' })
    // An 11-char id so formatUrlVideo accepts it (see utils/formatUrlVideo.js); its return value
    // (the full embed URL) is what this dialog's own `embed/` prefix wraps, unchanged from before.
    await user.type(within(dialog).getByRole('textbox', { name: 'Video url' }), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    await user.click(within(dialog).getByRole('button', { name: 'Insert' }))
    expect(handleRestoreEditor).toHaveBeenCalledOnce()
    expect(editorContext.invoke).toHaveBeenCalledWith(
      'editor.pasteHTML',
      '<iframe width="560" height="315" src="https://www.youtube-nocookie.com/embed/https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" frameborder="0" allow="autoplay; encrypted-media" allowfullscreen></iframe>'
    )
    expect(onClose).toHaveBeenCalledOnce()
  })
})

describe('InsertImage', () => {
  const baseProps = (overrides = {}) => ({
    open: true,
    onClose: vi.fn(),
    handleRestoreEditor: vi.fn(),
    editorContext: { invoke: vi.fn() },
    imageListState: { images: [{ id: 1, source: 'https://cdn.test/a.png' }] },
    insertImageState: { loading: false, change: {} },
    handleInsertImage: vi.fn(),
    handleDeleteImage: vi.fn(),
    selectedImageUrl: null,
    setSelectedImageUrl: vi.fn(),
    ...overrides
  })

  it('inserts the typed image URL with the exact arg', async () => {
    const user = userEvent.setup()
    const props = baseProps({ selectedImageUrl: 'https://cdn.test/b.png' })
    render(<InsertImage {...props} />)
    const dialog = await screen.findByRole('dialog', { name: 'Insert image' })
    await user.click(within(dialog).getByRole('button', { name: 'Insert' }))
    expect(props.handleRestoreEditor).toHaveBeenCalledOnce()
    expect(props.editorContext.invoke).toHaveBeenCalledWith('editor.insertImage', 'https://cdn.test/b.png')
    expect(props.onClose).toHaveBeenCalledOnce()
  })

  it('shows the alert instead of uploading a non-image file', async () => {
    const props = baseProps()
    render(<InsertImage {...props} />)
    const file = new File(['not an image'], 'notes.txt', { type: 'text/plain' })
    fireEvent.change(screen.getByTestId('file-input'), { target: { files: [file] } })
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Only images can be accepted')
    expect(props.handleInsertImage).not.toHaveBeenCalled()
  })

  it('asks for confirmation before uploading a dropped image, then uploads it on Accept', async () => {
    const user = userEvent.setup()
    const props = baseProps()
    render(<InsertImage {...props} />)
    const file = new File(['fake-bytes'], 'photo.png', { type: 'image/png' })
    fireEvent.change(screen.getByTestId('file-input'), { target: { files: [file] } })
    const confirm = await screen.findByRole('alertdialog', { name: 'Ordering' })
    expect(confirm).toHaveTextContent('Are you sure that you want to add this gallery image?')
    expect(props.handleInsertImage).not.toHaveBeenCalled()
    await user.click(within(confirm).getByRole('button', { name: 'Accept' }))
    expect(props.handleInsertImage).toHaveBeenCalledWith(file)
  })

  it('asks for confirmation before deleting an image, then deletes it on Accept', async () => {
    const user = userEvent.setup()
    const props = baseProps()
    render(<InsertImage {...props} />)
    const dialog = await screen.findByRole('dialog', { name: 'Insert image' })
    await user.click(within(dialog).getByRole('button', { name: /^Delete Insert image: 1/ }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Ordering' })
    expect(confirm).toHaveTextContent('Are you sure that you want to delete this image?')
    expect(props.handleDeleteImage).not.toHaveBeenCalled()
    await user.click(within(confirm).getByRole('button', { name: 'Accept' }))
    expect(props.handleDeleteImage).toHaveBeenCalledWith(1)
  })

  it('draws nothing while closed', () => {
    render(<InsertImage {...baseProps({ open: false })} />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
