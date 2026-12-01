import React, { useRef, useState } from 'react'
import QRCode from 'react-qr-code'
import { Button } from '../../Shared/Product/Button'
import { getProductDomains } from '../utils'

const size = 160

const appUrl = (product) => {
  const domain = getProductDomains(product)[0]?.domain
  if (!domain) return ''
  try {
    const host = new URL(`https://${domain.replace(/^https?:\/\//i, '')}`).host
    return `https://${host}/app`
  } catch {
    return ''
  }
}

const downloadBlob = (blob, format) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `app-qr.${format}`
  link.click()
  // The browser may read the object URL after dispatching click.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const svgBlob = (qr) => {
  const svg = qr.cloneNode(true)
  const modules = Number(svg.getAttribute('viewBox').split(' ')[2])
  // Leave the four clear modules QR readers expect on each edge.
  const bordered = modules + 8
  svg.setAttribute('viewBox', `-4 -4 ${bordered} ${bordered}`)
  svg.setAttribute('width', bordered * 16)
  svg.setAttribute('height', bordered * 16)
  const background = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
  background.setAttribute('x', '-4')
  background.setAttribute('y', '-4')
  background.setAttribute('width', bordered)
  background.setAttribute('height', bordered)
  background.setAttribute('fill', 'white')
  svg.prepend(background)
  return new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })
}

const pngBlob = async (svg) => {
  const url = URL.createObjectURL(svg)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    canvas.getContext('2d').drawImage(image, 0, 0)
    const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
    if (!png) throw new Error('PNG encoding failed')
    return png
  } finally {
    URL.revokeObjectURL(url)
  }
}

export const AppDownloadQr = ({ product, t }) => {
  const qr = useRef()
  const [error, setError] = useState(false)
  const url = appUrl(product)
  if (!url) return null

  const download = async (format) => {
    setError(false)
    try {
      const svg = svgBlob(qr.current)
      downloadBlob(format === 'svg' ? svg : await pngBlob(svg), format)
    } catch {
      setError(true)
    }
  }

  return (
    <div className='odc-bs-app-qr'>
      <QRCode ref={qr} value={url} size={size} level='M' role='img' aria-label={t('BUILDER_THEME_APP_QR', 'App download QR code')} />
      <a href={url} target='_blank' rel='noopener noreferrer'>{url}</a>
      <div className='odc-bs-actions'>
        <Button onClick={() => download('png')}>{t('BUILDER_THEME_APP_QR_PNG', 'Download PNG')}</Button>
        <Button onClick={() => download('svg')}>{t('BUILDER_THEME_APP_QR_SVG', 'Download SVG')}</Button>
      </div>
      {error && <p className='odc-bs-line' data-tone='danger' role='alert'>{t('BUILDER_DOWNLOAD_ERROR', 'We couldn’t download the file. Try again.')}</p>}
    </div>
  )
}
