import React from 'react'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import { HtmlEditor } from '../../../../../components/HtmlEditor'
import { InsertImage } from '.'

vi.mock('../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback],
  ExamineClick: ({ children }) => children,
  DragAndDrop: ({ children, onDrop }) => (
    <div onDrop={event => onDrop(event.dataTransfer)}>{children}</div>
  )
}))

vi.mock('../../../../../contexts/ApiContext', () => ({ useApi: () => [{ root: '/api' }] }))
vi.mock('../../../../../contexts/SessionContext', () => ({ useSession: () => [{ token: 'token' }] }))
vi.mock('../../../../../contexts/LanguageContext', () => ({ useLanguage: () => [null, (_key, fallback) => fallback] }))
vi.mock('../../../../../contexts/ToastContext', () => ({
  ToastType: { Info: 'info', Success: 'success' },
  useToast: () => [null, { showToast: vi.fn() }]
}))

describe('InsertImage gallery confirmation', () => {
  afterEach(() => vi.unstubAllGlobals())

  it.each([
    ['success', { error: false, result: { id: 1, source: '/gallery/photo.png' } }],
    ['API error', { error: true, result: ['Upload failed'] }]
  ])('waits for file reading and the upload response (%s)', async (_, response) => {
    const file = new File(['image'], 'photo.png', { type: 'image/png' })
    const reader = { result: 'data:image/png;base64,aW1hZ2U=', readAsDataURL: vi.fn() }
    const { promise: responseBody, resolve: finishUpload } = Promise.withResolvers()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ json: async () => ({ result: [] }) })
      .mockResolvedValueOnce({ json: () => responseBody })
    vi.stubGlobal('FileReader', vi.fn(function () { return reader }))
    vi.stubGlobal('fetch', fetchMock)

    renderWithProviders(<HtmlEditor UIComponent={InsertImage} />)

    const dropFile = () => fireEvent.drop(screen.getByText('Put your image here'), { dataTransfer: { files: [file] } })
    dropFile()
    const dialog = await screen.findByRole('alertdialog', { name: 'Ordering' })
    const accept = within(dialog).getByRole('button', { name: 'Accept' })
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
    await waitFor(() => expect(cancel).toHaveFocus())
    expect(accept).toHaveAttribute('data-variant', 'primary')
    fireEvent.click(accept)
    fireEvent.click(accept)
    expect(reader.readAsDataURL).toHaveBeenCalledExactlyOnceWith(file)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(accept).toHaveAttribute('aria-busy', 'true')

    await act(async () => { reader.onload() })
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/files', expect.objectContaining({ method: 'POST' }))
    expect(dialog).toBeInTheDocument()
    expect(accept).toHaveAttribute('aria-busy', 'true')
    fireEvent.keyDown(accept, { key: 'Escape' })
    expect(dialog).toBeInTheDocument()

    await act(async () => { finishUpload(response) })
    await waitFor(() => expect(dialog).not.toBeInTheDocument())

    dropFile()
    const reopened = await screen.findByRole('alertdialog', { name: 'Ordering' })
    const cancelRetry = within(reopened).getByRole('button', { name: 'Cancel' })
    expect(cancelRetry).toBeEnabled()
    fireEvent.click(cancelRetry)
    await waitFor(() => expect(reopened).not.toBeInTheDocument())
  })

  it('keeps gallery deletion busy and preserves the image selection click', async () => {
    const image = { id: 17, source: '/gallery/photo.png' }
    const setSelectedImageUrl = vi.fn()
    let finishDeletion
    const handleDeleteImage = vi.fn(() => new Promise(resolve => { finishDeletion = resolve }))
    const { container } = renderWithProviders(
      <InsertImage
        imageListState={{ images: [image] }}
        insertImageState={{ loading: false, change: {} }}
        handleDeleteImage={handleDeleteImage}
        setSelectedImageUrl={setSelectedImageUrl}
      />
    )

    fireEvent.click(container.querySelector('svg.lucide-x'))
    expect(setSelectedImageUrl).toHaveBeenCalledExactlyOnceWith(image.source)
    expect(handleDeleteImage).not.toHaveBeenCalled()
    const dialog = await screen.findByRole('alertdialog', { name: 'Ordering' })
    expect(dialog).toHaveAccessibleDescription('Are you sure that you want to delete this image?')
    fireEvent.click(document.querySelector('.odc-overlay-backdrop'))
    expect(dialog).toBeInTheDocument()
    const accept = within(dialog).getByRole('button', { name: 'Accept' })
    expect(accept).toHaveAttribute('data-variant', 'danger')
    fireEvent.click(accept)
    fireEvent.click(accept)
    expect(accept).toHaveAttribute('aria-busy', 'true')
    expect(handleDeleteImage).toHaveBeenCalledExactlyOnceWith(image.id)
    await act(async () => finishDeletion())
    await waitFor(() => expect(dialog).not.toBeInTheDocument())
  })
})
