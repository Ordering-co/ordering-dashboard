// The invoice PDFs' styles and the document <style> must come out byte for byte as main built them (they were inline in
// InvoiceBusinessPdf / InvoiceDriverPdf / downloadInvoicePdf.js). invoicePdfContent.original.fixture.js is that original, only a reference.
import { describe, it, expect } from 'vitest'
import { invoicePdfStyles, INVOICE_PDF_DOCUMENT_STYLE } from '../invoicePdfContent'
import { styles, DOCUMENT_STYLE } from './invoicePdfContent.original.fixture'
import { buildInvoicePdfHtml } from '../../ui/src/components/BusinessIntelligence/downloadInvoicePdf'

describe('invoice PDF content', () => {
  it('keeps the styles of both PDFs identical to main', () => {
    expect(invoicePdfStyles).toEqual(styles)
    expect(JSON.stringify(invoicePdfStyles)).toBe(JSON.stringify(styles))
  })
  it('keeps the document <style> identical to main', () => {
    expect(INVOICE_PDF_DOCUMENT_STYLE).toBe(DOCUMENT_STYLE)
  })
  it('builds the same document as main', () => {
    expect(buildInvoicePdfHtml({ bodyHtml: '<p>x</p>', logoSrc: '' })).toBe(
      `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>${DOCUMENT_STYLE}</style></head><body><p>x</p></body></html>`
    )
  })
})
