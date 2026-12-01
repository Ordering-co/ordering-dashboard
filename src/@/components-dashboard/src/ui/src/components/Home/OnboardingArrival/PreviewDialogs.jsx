import React, { useEffect, useId, useRef, useState } from 'react'

import { useLanguage } from '../../../../../index'
import { Button, ConfirmDialog, Dialog, PasswordField } from '../../Shared/Product'
import './onboarding-arrival.css'

// api-core refuses a password outside this range.
const MIN_PASSWORD = 8
const MAX_PASSWORD = 64

/**
 * What a dialog of the private preview does: `run` is the hook's call (it rejects when api-core refuses); a success closes the dialog,
 * a failure keeps it open with `failed` set and nothing lost. The state is cleared each time the dialog opens.
 */
const useAttempt = (open, run, close) => {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => { if (open) { setBusy(false); setFailed(false) } }, [open])
  const attempt = async (...args) => {
    setBusy(true)
    setFailed(false)
    try {
      await run(...args)
      close()
    } catch {
      setFailed(true)
    } finally { setBusy(false) }
  }
  return { busy, failed, attempt }
}

const Failure = ({ children }) => <p className='odc-arrival-dialog-error' role='alert'>{children}</p>

/** «Make your store public?» The store stops being private for good: anyone can see it and order, and the demo link is no longer needed. */
export const MakePublicDialog = ({ open, onClose, onConfirm, returnFocus }) => {
  const [, t] = useLanguage()
  const { busy, failed, attempt } = useAttempt(open, () => onConfirm({ private: false }), onClose)
  return (
    <ConfirmDialog
      open={open}
      tone='primary'
      busy={busy}
      title={t('ONBOARDING_ARRIVAL_PUBLIC_TITLE', 'Make your store public?')}
      confirmLabel={t('ONBOARDING_ARRIVAL_PUBLIC_CONFIRM', 'Make public')}
      cancelLabel={t('CANCEL', 'Cancel')}
      closeLabel={t('CLOSE', 'Close')}
      returnFocus={returnFocus}
      preferReturnFocus
      onConfirm={() => attempt()}
      onCancel={onClose}
    >
      <p className='odc-arrival-dialog-text'>
        {t('ONBOARDING_ARRIVAL_PUBLIC_TEXT', 'Anyone will be able to see your store and place orders. The demo link will no longer be needed.')}
      </p>
      {failed && <Failure>{t('ONBOARDING_ARRIVAL_PUBLIC_ERROR', 'We could not make your store public. Try again.')}</Failure>}
    </ConfirmDialog>
  )
}

/** «Create a new demo link?» Links already shared stop working; the new one replaces them in this screen. */
export const RevokeLinkDialog = ({ open, onClose, onConfirm }) => {
  const [, t] = useLanguage()
  const { busy, failed, attempt } = useAttempt(open, onConfirm, onClose)
  return (
    <ConfirmDialog
      open={open}
      tone='primary'
      busy={busy}
      title={t('ONBOARDING_ARRIVAL_REVOKE_TITLE', 'Create a new demo link?')}
      confirmLabel={t('ONBOARDING_ARRIVAL_REVOKE_CONFIRM', 'Create new link')}
      cancelLabel={t('CANCEL', 'Cancel')}
      closeLabel={t('CLOSE', 'Close')}
      onConfirm={() => attempt()}
      onCancel={onClose}
    >
      <p className='odc-arrival-dialog-text'>
        {t('ONBOARDING_ARRIVAL_REVOKE_TEXT', 'The demo links you already shared will stop working. Share the new link instead.')}
      </p>
      {failed && <Failure>{t('ONBOARDING_ARRIVAL_REVOKE_ERROR', 'We could not create a new demo link. Try again.')}</Failure>}
    </ConfirmDialog>
  )
}

/**
 * «Add a password» / «Change password»: whoever has it can enter the private store from the store itself («I have a password»). With a
 * password already set, «Remove password» takes it away. The length (in characters, not UTF-16 units) is checked on Save and cleared as
 * soon as the text is valid again; a failed save or removal keeps what was typed.
 */
export const PasswordDialog = ({ open, hasPassword, onClose, onConfirm }) => {
  const [, t] = useLanguage()
  const formId = useId()
  const inputRef = useRef(null)
  const [password, setPassword] = useState('')
  const [invalid, setInvalid] = useState(false)
  const [action, setAction] = useState(null)
  // Save and Remove share one attempt, so starting either clears the failure the other left.
  const { busy, failed, attempt } = useAttempt(open, kind => onConfirm(kind === 'remove' ? { password: null } : { password }), onClose)
  useEffect(() => { if (open) { setPassword(''); setInvalid(false) } }, [open])
  const outOfRange = value => { const length = Array.from(value).length; return length < MIN_PASSWORD || length > MAX_PASSWORD }
  const run = kind => { setAction(kind); attempt(kind) }
  const submit = event => {
    event.preventDefault()
    if (busy) return
    if (outOfRange(password)) return setInvalid(true)
    run('save')
  }
  const title = hasPassword ? t('ONBOARDING_ARRIVAL_PASSWORD_CHANGE', 'Change password') : t('ONBOARDING_ARRIVAL_PASSWORD_ADD', 'Add a password')
  return (
    <Dialog
      open={open}
      size='sm'
      initialFocus={inputRef}
      title={title}
      closeLabel={t('CLOSE', 'Close')}
      closeDisabled={busy}
      onOpenChange={next => { if (!next) onClose() }}
      description={t('ONBOARDING_ARRIVAL_PASSWORD_TEXT', 'Anyone with the password can enter your private store from the store itself, with «I have a password».')}
      footer={(
        <>
          <Button disabled={busy} onClick={onClose}>{t('CANCEL', 'Cancel')}</Button>
          {hasPassword && (
            <Button busy={busy && action === 'remove'} disabled={busy && action !== 'remove'} onClick={() => run('remove')}>
              {t('ONBOARDING_ARRIVAL_PASSWORD_REMOVE', 'Remove password')}
            </Button>
          )}
          <Button type='submit' form={formId} variant='primary' busy={busy && action === 'save'} disabled={busy && action !== 'save'}>{t('SAVE', 'Save')}</Button>
        </>
      )}
    >
      <form id={formId} noValidate onSubmit={submit}>
        <PasswordField
          ref={inputRef}
          label={t('PASSWORD', 'Password')}
          hint={t('ONBOARDING_ARRIVAL_PASSWORD_HINT', 'Between 8 and 64 characters.')}
          error={invalid ? t('ONBOARDING_ARRIVAL_PASSWORD_INVALID', 'Use between 8 and 64 characters.') : undefined}
          showLabel={t('SHOW_PASSWORD', 'Show password')}
          hideLabel={t('HIDE_PASSWORD', 'Hide password')}
          autoComplete='new-password'
          value={password}
          readOnly={busy}
          onChange={value => { setPassword(value); if (invalid && !outOfRange(value)) setInvalid(false) }}
        />
        <p className='odc-arrival-text odc-arrival-dialog-note'>
          {t('ONBOARDING_ARRIVAL_PASSWORD_ACCESS', 'People who already entered keep access until you create a new demo link.')}
        </p>
        {failed && <Failure>{t('ONBOARDING_ARRIVAL_PASSWORD_ERROR', 'We could not update the password. Try again.')}</Failure>}
      </form>
    </Dialog>
  )
}
