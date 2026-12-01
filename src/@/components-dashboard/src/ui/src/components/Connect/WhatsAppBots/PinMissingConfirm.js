import React from 'react'
import { useLanguage } from '../../../../../index'
import { Button, Dialog } from '../../Shared/Product'
import { TriangleAlert } from '../../Shared/Icon'
import { Warning } from './styles'

// A Dialog, not ConfirmDialog: «Continue» and «Change PIN» are two different answers, and leaving the dialog (Escape, the close
// button) is a third one (`onClose`), where ConfirmDialog sends Cancel, Escape and the close button to the same handler.
export const PinMissingConfirm = ({ open, onContinue, onChangePin, onClose }) => {
  const [, t] = useLanguage()

  return (
    <Dialog
      open={open}
      size='sm'
      title={t('WHATSAPP_NO_PIN_TITLE', 'No PIN entered')}
      closeLabel={t('CLOSE', 'Close')}
      scrimDismissible={false}
      onOpenChange={(next) => { if (!next) onClose?.() }}
      footer={(
        <>
          <Button onClick={onContinue}>{t('CONTINUE', 'Continue')}</Button>
          <Button variant='primary' onClick={onChangePin}>{t('WHATSAPP_CHANGE_PIN', 'Change PIN')}</Button>
        </>
      )}
    >
      <Warning>
        <TriangleAlert className='odc-icon' aria-hidden='true' />
        <span>
          {t('WHATSAPP_NO_PIN_MODAL', "If you don't add a two-step verification PIN, one will be generated automatically. If you already have a PIN for this phone number, you should add it first.")}
        </span>
      </Warning>
    </Dialog>
  )
}
