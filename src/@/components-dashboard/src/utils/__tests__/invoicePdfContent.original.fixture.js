// The `styles` of InvoiceBusinessPdf / InvoiceDriverPdf (identical in both) and the <style> of buildInvoicePdfHtml, as main built
// them. Only a reference for invoicePdfContent.test.js.

export const styles = {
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

export const DOCUMENT_STYLE = 'body{font-family:DejaVu Sans,sans-serif;color:#333}img{width:150px;height:auto;margin-bottom:15px}'
