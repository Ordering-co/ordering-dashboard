import React, { useId, useRef, useState } from 'react'

import { FORM_RECIPIENT_LIMIT, formRecipientEmail, isFormRecipientEmail } from '../../../../../components/Builder/formRecipients'
import { Button, Checkbox, Status, TextField } from '../../Shared/Product'

const errorMessage = (code, t) => {
  switch (code) {
    case 'email': return t('BUILDER_FORM_RECIPIENT_EMAIL_INVALID', 'Enter a valid email address.')
    case 'duplicate': return t('BUILDER_FORM_RECIPIENT_DUPLICATE', 'This email is already in the list.')
    case 'form_recipients.invalid': return t('BUILDER_FORM_RECIPIENTS_INVALID', 'Use the store email or add up to 10 different, valid email addresses.')
    default: return null
  }
}

const StoreEmail = ({ store, retry, t }) => {
  const email = store?.email
  if (email) return <p className='odc-bs-recipient-email'>{email}</p>
  if (store?.loading) return <p className='odc-bs-line' role='status'>{t('LOADING', 'Loading')}</p>
  if (store?.error) {
    return (
      <div className='odc-bs-item'>
        <p className='odc-bs-line' role='status'>{t('BUILDER_FORM_STORE_EMAIL_ERROR', 'Could not load the store email.')}</p>
        <Button type='button' onClick={retry}>{t('BUILDER_RETRY', 'Try again')}</Button>
      </div>
    )
  }
  return <p className='odc-bs-line odc-bs-muted'>{t('BUILDER_FORM_STORE_EMAIL_MISSING', 'No store email is available for this website.')}</p>
}

export const FormRecipients = ({ value, savedEmails, statuses, onChange, error, disabled, store, reloadStore, t }) => {
  const id = useId()
  const input = useRef(null)
  const [entry, setEntry] = useState('')
  const [entryError, setEntryError] = useState(null)
  const { include_store: includeStore, emails } = value
  const full = emails.length >= FORM_RECIPIENT_LIMIT

  const addEmail = (event) => {
    event.preventDefault()
    if (full || disabled) return
    const email = formRecipientEmail(entry)
    const invalid = !isFormRecipientEmail(email) ? 'email' : emails.some(value => formRecipientEmail(value) === email) ? 'duplicate' : null
    setEntryError(invalid)
    if (invalid) {
      input.current?.focus()
      return
    }
    onChange({ include_store: includeStore, emails: [...emails, email] })
    setEntry('')
    if (emails.length + 1 < FORM_RECIPIENT_LIMIT) input.current?.focus()
  }

  const removeEmail = (email) => {
    setEntryError(null)
    onChange({ include_store: includeStore, emails: emails.filter(value => value !== email) })
  }

  return (
    <section className='odc-te-card' aria-labelledby={id}>
      <header className='odc-te-card-head'>
        <h3 id={id}>{t('BUILDER_FORM_RECIPIENTS', 'Form recipients')}</h3>
        <p>{t('BUILDER_FORM_RECIPIENT_INVITATION', 'When you save, new recipients are invited by email. They receive form messages after they confirm.')}</p>
      </header>
      <div className='odc-bs-recipients'>
        <div>
          <Checkbox
            checked={includeStore}
            disabled={disabled}
            onCheckedChange={enabled => onChange({ include_store: enabled, emails })}
          >
            {t('BUILDER_FORM_INCLUDE_STORE', 'Send to the store email')}
          </Checkbox>
          <StoreEmail store={store} retry={reloadStore} t={t} />
        </div>
        <ul className='odc-bs-recipient-list'>
          {emails.map(email => {
            const address = formRecipientEmail(email)
            const status = statuses[address] ?? (savedEmails.includes(address) ? 'pending' : null)
            return (
              <li key={email} className='odc-bs-recipient-row'>
                <span className='odc-bs-recipient-email'>{email}</span>
                {status === 'confirmed'
                  ? <Status family='done' label={t('BUILDER_FORM_RECIPIENT_CONFIRMED', 'Confirmed')} />
                  : status === 'pending'
                    ? <Status family='pending' label={t('BUILDER_FORM_RECIPIENT_PENDING', 'Pending confirmation')} />
                    : <span className='odc-bs-line odc-bs-muted'>{t('BUILDER_FORM_RECIPIENT_NEW', 'Invited on save')}</span>}
                <Button
                  type='button'
                  variant='ghost'
                  disabled={disabled}
                  aria-label={t('BUILDER_FORM_RECIPIENT_REMOVE', 'Remove _email_').replace('_email_', email)}
                  onClick={() => removeEmail(email)}
                >{t('REMOVE', 'Remove')}</Button>
              </li>
            )
          })}
        </ul>
        <form noValidate onSubmit={addEmail} className='odc-bs-recipients'>
          <TextField
            ref={input}
            label={t('BUILDER_FORM_RECIPIENT_EMAIL', 'Additional email')}
            type='email'
            autoComplete='off'
            value={entry}
            onChange={value => { setEntry(value); setEntryError(null) }}
            error={errorMessage(entryError || error, t)}
            disabled={disabled || full}
          />
          <div className='odc-bs-item'>
            <Button type='submit' disabled={disabled || full || !entry.trim()}>{t('BUILDER_FORM_RECIPIENT_ADD', 'Add email')}</Button>
            {full && <span className='odc-bs-line'>{t('BUILDER_FORM_RECIPIENT_LIMIT', 'You can add up to 10 emails.')}</span>}
          </div>
        </form>
      </div>
    </section>
  )
}
