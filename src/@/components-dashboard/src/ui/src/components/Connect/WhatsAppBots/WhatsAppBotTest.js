import React from 'react'
import QRCode from 'react-qr-code'
import { whatsAppTestUrlFromPhone } from '../../../../../components/WhatsAppBotsList/botConnection'
import { useLanguage } from '../../../../../index'
import { Dialog } from '../../Shared/Product'
import { ExternalLink } from '../../Shared/Icon'
import { Hint, QrBlock, QrFrame, TestModalBody, TestPhone } from './styles'

// The QR is drawn on a 180-unit grid (its resolution for scanning); the frame, not this number, sets how big it shows.
const QR_SIZE = 180

/**
 * Test chat for one bot, opened from the list. The link is the number
 * digits only.
 */
export const WhatsAppBotTest = ({ open, phone, onClose }) => {
  const [, t] = useLanguage()
  const url = whatsAppTestUrlFromPhone(phone)
  if (!open || !url) return null

  return (
    <Dialog
      open
      size='sm'
      title={t('WHATSAPP_TEST_AGENT', 'Test WhatsApp Agent')}
      closeLabel={t('CLOSE', 'Close')}
      onOpenChange={(next) => { if (!next) onClose() }}
    >
      <TestModalBody>
        <Hint>{t('WHATSAPP_TEST_HINT', 'Open this WhatsApp chat in your desktop browser, or scan the QR code from your phone.')}</Hint>
        <TestPhone>
          <span>{t('PHONE', 'Phone')}:</span> {phone}
        </TestPhone>
        {/* the Product button look on a link: it opens WhatsApp in a new tab, so it is an anchor, not a button */}
        <a className='odc-btn' data-variant='primary' data-size='lg' href={url} target='_blank' rel='noopener noreferrer'>
          <ExternalLink className='odc-icon' aria-hidden='true' />
          {t('WHATSAPP_TEST_OPEN_LINK', 'Open WhatsApp Link')}
        </a>
        <QrBlock>
          <Hint>{t('WHATSAPP_TEST_QR_HINT', 'Scan this QR code in WhatsApp to test the same link from your phone.')}</Hint>
          <QrFrame>
            <QRCode value={url} size={QR_SIZE} title={t('WHATSAPP_TEST_QR', 'QR code of the WhatsApp test link')} />
          </QrFrame>
        </QrBlock>
      </TestModalBody>
    </Dialog>
  )
}
