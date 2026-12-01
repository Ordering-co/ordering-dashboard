import React from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '../../../../../index'
import { Button } from '../../Shared/Product'
import { X as CloseIcon } from '../../Shared/Icon'
import './campaign-contact.css'

// redesign the pieces the four «Contacto» tabs (email, SMS, push, popup) share, so they read as one.

/** The window of an email or a popup: three dots on a bar and the body. `kind='popup'` dims the page behind it. */
export const WindowPreview = ({ kind, children }) => (
  <div className='odc-ccontact-window'>
    <div className='odc-ccontact-window-bar' aria-hidden='true'>
      <span />
      <span />
      <span />
    </div>
    <div className='odc-ccontact-window-body' data-kind={kind}>
      {children}
    </div>
  </div>
)

/** What the customer's phone shows for a push or an SMS: the title and the message in a bubble. */
export const PhonePreview = ({ title, body }) => {
  const theme = useTheme()
  return (
    <div className='odc-ccontact-phone'>
      <div className='odc-ccontact-phone-screen' style={{ backgroundImage: `url(${theme.images.general.mobileHalfMask})` }}>
        <div className='odc-ccontact-phone-body'>
          <div className='odc-ccontact-phone-bubble'>
            <h2>{title}</h2>
            <p>{body}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

/** The popup the customer sees: title with a close glyph, the message and «Done». A facsimile, so the glyph is not a control. */
export const PopupPreview = ({ title, body }) => {
  const [, t] = useLanguage()
  return (
    <WindowPreview kind='popup'>
      <div className='odc-ccontact-popup'>
        <div className='odc-ccontact-popup-head'>
          <h2>{title}</h2>
          <CloseIcon aria-hidden='true' />
        </div>
        <p>{body}</p>
        <div className='odc-ccontact-popup-foot'>
          <Button variant='primary'>{t('DONE', 'Done')}</Button>
        </div>
      </div>
    </WindowPreview>
  )
}

/**
 * The tab of a channel whose setup is not finished: the support button, the link to the setup guide (`linkText`, opening `url`)
 * and, below, what the editor passes as children (its settings, or the skeleton while they load).
 */
export const SetupGate = ({ url, linkText, children }) => {
  const [, t] = useLanguage()
  return (
    <div className='odc-ccontact-gate'>
      <div className='odc-ccontact-help'>
        <p>{t('IF_YOU_NEED_HELP_WITH_SETUP_CONTACT_SUPPORT_TEAM', 'If you need help with your setup, contact our support team.')}</p>
        <Button onClick={() => window.open('https://www.ordering.co/contact/', '_blank', 'noopener,noreferrer')}>{t('TECH_SUPPORT', 'Tech Support')}</Button>
      </div>
      <Button variant='link' onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}>{linkText}</Button>
      {children}
    </div>
  )
}

/** The save foot of the tab: one primary, «Add» on a new campaign and «Save» on an existing one. */
export const SaveFoot = ({ isAddMode, loading, onSave }) => {
  const [, t] = useLanguage()
  return (
    <div className='odc-ccontact-foot'>
      <Button variant='primary' onClick={onSave} disabled={loading} busy={!!loading}>
        {isAddMode ? t('ADD', 'Add') : t('SAVE', 'Save')}
      </Button>
    </div>
  )
}
