// redesign content values, not design tokens. These are the inline styles of the two invoice PDFs
// (BusinessIntelligence/InvoiceBusinessPdf and InvoiceDriverPdf) and the <style> of the document built around them
// (downloadInvoicePdf.js). That HTML is serialised and POSTed to `${root}/pdf/html`, where the PDF service renders it: the
// document has no design-token variables, so a token here would travel as literal text (see invoicePdfTypographyBoundary.test.js).
// Changing a value changes the customer's invoice PDF, not the Dashboard's look. The UI literal guard does not reach this
// file on purpose (docs/REDESIGN_PLAYBOOK.md §5). Kept byte for byte as main built it (test: __tests__/invoicePdfContent.test.js).

// Shared by both PDFs: they declared the same object (diffed when it moved here).
export const invoicePdfStyles = {
  root: {
    fontFamily: 'Noto Sans Georgian, sans-serif',
    color: '#333'
  },
  table: {
    width: '100%',
    marginTop: '15px',
    marginBottom: '15px',
    borderCollapse: 'collapse',
    thead: {
      trFirst: {
        color: '#fff',
        fontWeight: 'bold',
        border: '1px solid #222434',
        backgroundColor: '#222434'
      },
      trLast: {
        color: '#fff',
        fontWeight: 'bold',
        border: '1px solid #393d57',
        backgroundColor: '#393d57'
      },
      th: {
        textAlign: 'center',
        fontSize: '16px'
      }
    },
    tbody: {
      tr: {
        td: {
          border: '1px solid #ccc',
          color: '#333',
          fontSize: '15px',
          padding: '3px 10px'
        },
        tdNumber: {
          border: '1px solid #ccc',
          color: '#333',
          fontSize: '15px',
          padding: '3px 10px',
          textAlign: 'right'
        }
      }
    },
    tfoot: {
      tr: {
        border: '1px solid #ccc',
        backgroundColor: '#ddd',
        td: {
          fontSize: '15px',
          border: '1px solid #ccc',
          textAlign: 'right',
          padding: '3px 10px'
        }
      }
    },
    number: {
      textAlign: 'right'
    }
  },
  notes: {
    padding: '10px',
    whiteSpace: 'normal',
    fontSize: '14px',
    backgroundColor: '#eee'
  },
  imageWrapper: {
    width: '150px',
    marginBottom: '15px'
  }
}

// The <style> of the document sent to the PDF service (downloadInvoicePdf.js buildInvoicePdfHtml).
export const INVOICE_PDF_DOCUMENT_STYLE = 'body{font-family:DejaVu Sans,sans-serif;color:#333}img{width:150px;height:auto;margin-bottom:15px}'
