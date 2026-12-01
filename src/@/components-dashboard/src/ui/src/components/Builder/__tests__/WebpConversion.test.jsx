import { afterEach, describe, expect, it, vi } from 'vitest'
import { convertWebpForUpload, rasterFormatsForRules, webpInputFormats, renderCrop } from '../ThemeSchemaEditor/imageResize'

const webp = () => new File(['webp-input'], 'logo.webp', { type: 'image/webp' })
const png = () => new File(['png-input'], 'logo.png', { type: 'image/png' })

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

const mockCanvas = (options = {}) => {
  const context = { drawImage: vi.fn(), fillRect: vi.fn(), getImageData: () => ({ data: [0, 0, 0, 0] }) }
  const canvas = { width: 0, height: 0, getContext: () => context, toBlob: (done, mime) => done(options.fail ? null : new Blob(['encoded-' + mime], { type: mime })) }
  vi.spyOn(document, 'createElement').mockReturnValue(canvas)
  vi.stubGlobal('Image', class { constructor () { this.naturalWidth = 40; this.naturalHeight = 30 } get src () { return '' } set src (value) { queueMicrotask(() => this.onload()) } })
  vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:test'), revokeObjectURL: vi.fn() })
  return { canvas, context }
}

describe('WebP upload conversion', () => {
  it('offers WebP only when PNG or JPG can be encoded', () => {
    expect(webpInputFormats(['png'])).toEqual(['png', 'webp'])
    expect(webpInputFormats(['jpeg'])).toEqual(['jpeg', 'webp'])
    expect(webpInputFormats(['svg', 'ico'])).toEqual(['svg', 'ico'])
  })

  it('intersects extension and MIME rules, including legacy fields', () => {
    expect(rasterFormatsForRules(null)).toEqual([])
    expect(rasterFormatsForRules({ mimetype: 'image/png' })).toEqual(['png'])
    expect(rasterFormatsForRules({ mimes: ['jpeg', 'png', 'gif'] })).toEqual(['png', 'jpg'])
    expect(rasterFormatsForRules({ extension: 'png,jpg', mimetype: 'image/jpeg' })).toEqual(['jpg'])
    expect(rasterFormatsForRules({ extension: 'png', mimetype: 'image/jpeg' })).toEqual([])
    expect(rasterFormatsForRules({ extension: 'json' })).toEqual([])
    expect(rasterFormatsForRules({ extension: 'svg,ico' })).toEqual([])
  })

  it('encodes WebP to PNG without resizing or painting over transparency', async () => {
    const { canvas, context } = mockCanvas()
    const output = await convertWebpForUpload(webp(), ['png'])
    expect(output).toMatchObject({ name: 'logo.png', type: 'image/png' })
    expect(output.size).toBe('encoded-image/png'.length)
    expect([canvas.width, canvas.height]).toEqual([40, 30])
    expect(context.drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0)
    expect(context.fillRect).not.toHaveBeenCalled()
  })

  it('encodes JPG on white when PNG is not allowed', async () => {
    const { context } = mockCanvas()
    const output = await convertWebpForUpload(webp(), ['jpg'])
    expect(output).toMatchObject({ name: 'logo.jpg', type: 'image/jpeg' })
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 40, 30)
    const jpeg = await convertWebpForUpload(webp(), ['jpg'], { extensions: ['jpeg'] })
    expect(jpeg).toMatchObject({ name: 'logo.jpeg', type: 'image/jpeg' })
  })

  it('passes existing formats through and reports encoder failures', async () => {
    const original = png()
    expect(await convertWebpForUpload(original, ['png'])).toBe(original)
    const input = webp()
    expect(await convertWebpForUpload(input, ['webp'])).toBe(input)
    expect(await convertWebpForUpload(input, ['svg'])).toBe(input)
    mockCanvas({ fail: true })
    await expect(convertWebpForUpload(input, ['png'])).rejects.toThrow('image.encode_failed')
  })

  it('never returns the WebP original from a PNG-only crop even if encoding is larger', async () => {
    mockCanvas()
    const input = webp()
    const result = await renderCrop({ file: input, image: { naturalWidth: 40, naturalHeight: 30 }, rect: { x: 0, y: 0, width: 40, height: 30 }, formats: ['png'] })
    expect(result.type).toBe('image/png')
    expect(result).not.toBe(input)
  })
})
