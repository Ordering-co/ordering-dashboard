import React from 'react'
import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HtmlEditor } from './index'

const { showToast } = vi.hoisted(() => ({ showToast: vi.fn() }))

vi.mock('../../contexts/ApiContext', () => ({ useApi: () => [{ root: '/api' }] }))
vi.mock('../../contexts/SessionContext', () => ({ useSession: () => [{ token: 'token' }] }))
vi.mock('../../contexts/LanguageContext', () => ({ useLanguage: () => [null, (key, fallback) => fallback] }))
vi.mock('../../contexts/ToastContext', () => ({
  ToastType: { Info: 'info', Success: 'success' },
  useToast: () => [null, { showToast }]
}))

describe('HtmlEditor image upload', () => {
  const source = 'data:image/png;base64,AAAA'
  const file = new File(['image'], 'image.png', { type: 'image/png' })
  const existingImage = { id: 1, source: '/existing.png' }
  const uploadedImage = { id: 2, source: '/uploaded.png' }
  let reader, fetchMock, editor

  beforeEach(async () => {
    showToast.mockClear()
    reader = { result: source, readAsDataURL: vi.fn() }
    vi.stubGlobal('FileReader', vi.fn(function () { return reader }))
    fetchMock = vi.fn().mockResolvedValueOnce({ json: async () => ({ result: [existingImage] }) })
    vi.stubGlobal('fetch', fetchMock)
    const UIComponent = props => {
      editor = props
      return null
    }
    await act(async () => { render(<HtmlEditor UIComponent={UIComponent} />) })
  })

  afterEach(() => vi.unstubAllGlobals())

  it('waits for the reader and the POST response body, then selects the added image', async () => {
    let finishPost, finishBody, upload
    fetchMock.mockReturnValueOnce(new Promise(resolve => { finishPost = resolve }))
    const body = new Promise(resolve => { finishBody = resolve })
    const finished = vi.fn()

    act(() => { upload = editor.handleInsertImage(file).then(finished) })
    expect(reader.readAsDataURL).toHaveBeenCalledExactlyOnceWith(file)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(finished).not.toHaveBeenCalled()

    await act(async () => { reader.onload() })
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/files', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token' },
      body: JSON.stringify({ source, type: 1 })
    })
    expect(editor.insertImageState).toEqual({ loading: true, change: { source, type: 1 }, error: null })
    expect(finished).not.toHaveBeenCalled()

    await act(async () => { finishPost({ json: () => body }) })
    expect(finished).not.toHaveBeenCalled()
    await act(async () => {
      finishBody({ error: false, result: uploadedImage })
      await upload
    })

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(showToast.mock.calls).toEqual([['info', 'Loading'], ['success', 'Business gallery image added']])
    expect(editor.insertImageState).toEqual({ loading: false, change: {}, error: null })
    expect(editor.imageListState.images).toEqual([existingImage, uploadedImage])
    expect(editor.selectedImageUrl).toBe(uploadedImage.source)
  })

  it.each([
    ['read error', 'Read failed', reader => { reader.error = new Error('Read failed'); reader.onerror() }],
    ['abort', 'Image read aborted', reader => reader.onabort()],
    ['synchronous error', 'Invalid file', reader => reader.readAsDataURL.mockImplementation(() => { throw new Error('Invalid file') })]
  ])('settles without a POST after %s', async (scenario, message, failRead) => {
    await act(async () => {
      if (scenario === 'synchronous error') failRead(reader)
      const upload = editor.handleInsertImage(file)
      if (scenario !== 'synchronous error') failRead(reader)
      await expect(upload).resolves.toBeUndefined()
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(showToast).not.toHaveBeenCalled()
    expect(editor.insertImageState).toEqual({ loading: false, change: {}, error: [message] })
  })

  it.each([
    ['API error', 'Upload rejected', fetch => fetch.mockResolvedValueOnce({ json: async () => ({ error: true, result: ['Upload rejected'] }) })],
    ['network error', 'Connection lost', fetch => fetch.mockRejectedValueOnce(new Error('Connection lost'))]
  ])('settles and retains the payload after an %s', async (_, message, failPost) => {
    failPost(fetchMock)
    await act(async () => {
      const upload = editor.handleInsertImage(file)
      reader.onload()
      await expect(upload).resolves.toBeUndefined()
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(showToast.mock.calls).toEqual([['info', 'Loading']])
    expect(editor.insertImageState).toEqual({ loading: false, change: { source, type: 1 }, error: [message] })
    expect(editor.imageListState.images).toEqual([existingImage])
    expect(editor.selectedImageUrl).toBeNull()
  })
})
