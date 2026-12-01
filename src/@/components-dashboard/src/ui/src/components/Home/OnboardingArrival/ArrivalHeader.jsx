import React, { useRef, useState } from 'react'

import { useLanguage } from '../../../../../index'
import { Button, CopyButton, StatusBadge } from '../../Shared/Product'
import { Calendar, Globe, LockKeyhole } from '../../Shared/Icon'
import { MakePublicDialog, PasswordDialog, RevokeLinkDialog } from './PreviewDialogs'
import '../HomePage/home.css'
import './onboarding-arrival.css'

/**
 * Header of the arrival screen: the «Trial · your store is live» pill (the published store is enabled, so anyone with the link
 * can see the store and place real orders; only the test order is a test), the title, the two lines under it and the actions. The page
 * title (h1) is Home's greeting, so this one is an h2. «Share demo» copies the website link (P/CopyButton: Clipboard API,
 * then the selected-textarea fallback) and says so in a live line; when the browser refuses both, the line shows the link.
 * «Talk to a launch specialist» is a link that opens the booking page in a new tab, and is not drawn without one.
 * `marketplace` words the pill and the note for a marketplace and its sample stores.
 * «Show full Home» (`onDismiss`) leaves the arrival for good: the normal Home comes back and stays.
 * while the store is private (`privacy.private`, from `GET store_preview`) the pill is «Trial · private preview», the note says who can
 * see the store, «Make public» is the primary action (it asks first), «Talk to a launch specialist» is left to the Launch checklist, and a «Demo
 * link» line offers to revoke the link and to add or change the password, each behind its own dialog. `onPreview(body)` and `onRevoke()` are the
 * hook's and reject when api-core refuses. A public store (`privacy.private === false`, which includes api-core without the endpoint) gets the public header. While `privacy` is unread
 * (null) or could not be read (`unknown`) the header claims nothing: the plain «Trial» pill, no note, no «Talk to a launch specialist», no controls.
 */
export const ArrivalHeader = ({ titleId, name, websiteUrl, bookingUrl, privacy, onPreview, onRevoke, onDismiss, marketplace = false }) => {
  const [, t] = useLanguage()
  const [share, setShare] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [published, setPublished] = useState(false)
  const publishedRef = useRef(null)
  const isPrivate = privacy?.private === true && Boolean(onPreview && onRevoke)
  const isPublic = privacy?.private === false

  const title = t('ONBOARDING_ARRIVAL_TITLE', ':name: is ready to try').replace(':name:', name || t('ONBOARDING_ARRIVAL_YOUR_STORE', 'Your store'))
  const shareLabel = t('ONBOARDING_ARRIVAL_SHARE', 'Share demo')
  const failedText = t('ONBOARDING_ARRIVAL_SHARE_FAILED', 'Could not copy the link. Copy it from here:')

  return (
    <header className='odc-arrival-head' data-slot='arrival-head'>
      <div className='odc-arrival-head-text'>
        {isPrivate
          ? (
            <span className='odc-badge' data-family='pending' data-slot='arrival-pill-private'>
              <LockKeyhole className='odc-icon' />
              <span>{t('ONBOARDING_ARRIVAL_PILL_PRIVATE', 'Trial · private preview')}</span>
            </span>
            )
          : isPublic
            ? <StatusBadge family='progress' label={marketplace ? t('ONBOARDING_ARRIVAL_PILL_LIVE_MARKETPLACE', 'Trial · your marketplace is live') : t('ONBOARDING_ARRIVAL_PILL_LIVE', 'Trial · your store is live')} />
            : <StatusBadge family='progress' label={t('ONBOARDING_ARRIVAL_PILL_TRIAL', 'Trial')} />}
        <h2 className='odc-home-title' id={titleId}>{title}</h2>
        <p className='odc-arrival-subtitle'>
          {t('ONBOARDING_ARRIVAL_SUBTITLE', 'Try a demo order, share the demo with your team, and finish the launch checklist when you are ready.')}
        </p>
        {(isPrivate || isPublic) && (
          <p className='odc-arrival-subtitle'>
            {isPrivate
              ? t('ONBOARDING_ARRIVAL_PRIVATE_NOTE', 'Only you and people with the demo link or the password can see your store and order. Make it public when you are ready for real customers.')
              : marketplace
                ? t('ONBOARDING_ARRIVAL_LIVE_NOTE_MARKETPLACE', 'Anyone with the link can see your marketplace and its sample stores. Only the demo order below is a test.')
                : t('ONBOARDING_ARRIVAL_LIVE_NOTE', 'Anyone with the link can see your store and place real orders. Only the demo order below is a test.')}
          </p>
        )}
        {isPrivate && (
          <p className='odc-arrival-demo-link' data-slot='arrival-demo-link'>
            <span>{t('ONBOARDING_ARRIVAL_DEMO_LINK', 'Demo link:')}</span>
            <Button variant='link' onClick={() => setDialog('revoke')}>{t('ONBOARDING_ARRIVAL_REVOKE', 'Revoke and create a new one')}</Button>
            <span aria-hidden='true'>·</span>
            <Button variant='link' onClick={() => setDialog('password')}>
              {privacy.hasPassword ? t('ONBOARDING_ARRIVAL_PASSWORD_CHANGE', 'Change password') : t('ONBOARDING_ARRIVAL_PASSWORD_ADD', 'Add a password')}
            </Button>
          </p>
        )}
      </div>
      <div className='odc-arrival-actions'>
        <CopyButton
          text={websiteUrl}
          label={shareLabel}
          copyLabel={shareLabel}
          copiedLabel={t('ONBOARDING_ARRIVAL_SHARE_DONE', 'Copied')}
          failedLabel={failedText}
          announce={false}
          onResult={setShare}
        />
        {isPrivate && <Button variant='primary' icon={Globe} onClick={() => setDialog('public')}>{t('ONBOARDING_ARRIVAL_PUBLIC', 'Make public')}</Button>}
        {bookingUrl && isPublic && (
          <a className='odc-btn' data-variant='primary' data-size='md' href={bookingUrl} target='_blank' rel='noopener noreferrer'>
            <Calendar className='odc-icon' />
            {t('ONBOARDING_ARRIVAL_BOOK', 'Talk to a launch specialist')}
          </a>
        )}
        {onDismiss && <Button variant='ghost' onClick={onDismiss}>{t('ONBOARDING_ARRIVAL_SHOW_HOME', 'Show full Home')}</Button>}
      </div>
      <p className='odc-arrival-share-status' role='status'>
        {share === 'copied' && t('ONBOARDING_ARRIVAL_SHARE_COPIED', 'Demo link copied')}
        {share === 'failed' && (
          <>
            {failedText} <bdi dir='ltr' className='odc-mono odc-arrival-url'>{websiteUrl}</bdi>
          </>
        )}
      </p>
      <p className='odc-arrival-share-status' role='status' tabIndex={-1} ref={publishedRef}>
        {published && t('ONBOARDING_ARRIVAL_PUBLIC_DONE', 'Your store is public. Anyone can see it and place orders.')}
      </p>
      {onPreview && onRevoke && (
        <>
          <MakePublicDialog
            open={dialog === 'public'}
            returnFocus={publishedRef}
            onClose={() => setDialog(null)}
            onConfirm={async body => { await onPreview(body); setPublished(true) }}
          />
          <RevokeLinkDialog open={dialog === 'revoke'} onClose={() => setDialog(null)} onConfirm={onRevoke} />
          <PasswordDialog open={dialog === 'password'} hasPassword={privacy?.hasPassword === true} onClose={() => setDialog(null)} onConfirm={onPreview} />
        </>
      )}
    </header>
  )
}
