import React, { useEffect, useRef, useState } from 'react'

import { useLanguage, useApi, useSession } from '../../../../../index'
import { Button, CopyButton, EmptyState, SecretField, Skeleton, StatusBadge } from '../../Shared/Product'
import { Globe, LockKeyhole } from '../../Shared/Icon'
import { MakePublicDialog, PasswordDialog, RevokeLinkDialog } from '../../Home/OnboardingArrival/PreviewDialogs'
import { getStorePreviewLink, storePreviewHttpsLabel, useStorePreview } from '../../../hooks/useStorePreview'
import { useBuilderSites } from '../../../contexts/BuilderSitesContext'
import { createOnboardingApi } from '../../../../../utils/storeOnboardingApi'
import { findOnboardingWebsiteUrl } from '../../../../../utils/storeOnboardingBuilderSite'
import { ONBOARDING_A_SOURCE } from '../../../../../utils/storeOnboarding'
import './store-visibility.css'

const BUSINESS_PATH = '/business?params=id,external_id&page_size=2'

/**
 * The link of the website the onboarding made, read only (it never creates one): only for a project with a single store that came from the
 * onboarding, as the arrival does. `undefined` while it is being looked up; null for anything else or a failure.
 */
const useDemoSiteUrl = enabled => {
  const [ordering] = useApi()
  const [{ token }] = useSession()
  const [url, setUrl] = useState(undefined)
  useEffect(() => {
    setUrl(undefined) // a url found for another project, token or moment is not this one's
    if (!enabled || !ordering?.root || !token) return undefined
    const controller = new AbortController()
    const api = createOnboardingApi({ root: ordering.root, token, signal: controller.signal })
    ;(async () => {
      let found = null
      try {
        const rows = await api.list(BUSINESS_PATH)
        if (rows.length === 1 && String(rows[0].external_id || '').startsWith(`${ONBOARDING_A_SOURCE}:`)) {
          found = await findOnboardingWebsiteUrl({ request: api.request, businessId: rows[0].id })
        }
      } catch {}
      if (!controller.signal.aborted) setUrl(found || null)
    })()
    return () => controller.abort()
  }, [enabled, ordering?.root, token])
  return url
}

// a project the onboarding link does not cover (a franchise with more stores, or a website made in the Builder) shares its
// published website: the one that is not of a single store, else the first. A tracking-only site is not a storefront.
const useBuilderSiteUrl = () => {
  const published = (useBuilderSites().sites || []).filter(site => site.published && site.url && site.settings?.tracking_only !== true)
  return (published.find(site => !site.business_id) || published[0])?.url || null
}

/**
 * «Who can see your store»: the permanent control of the store's privacy, for when the arrival is gone. Private: the pill, who
 * can see the store, «Make public» and the demo link (copy it, revoke it, add or change the password), each behind the arrival's own dialogs.
 * the owner's password, hidden until «Show», with «Copy password»; one saved before it could be read asks to be changed once.
 * Public: the state and nothing to do. A project whose api-core has no store_preview (404) says it is not available; a read that fails
 * says so with «Try again». It draws no title: the Settings hub and Home's block draw their own. `preview` is the
 * `useStorePreview()` of a caller that already reads it.
 */
export const StoreVisibility = ({ preview: given }) => {
  const [, t] = useLanguage()
  const own = useStorePreview(!given)
  const preview = given || own
  const { status, privacy } = preview
  const siteUrl = useDemoSiteUrl(status === 'private')
  const builderUrl = useBuilderSiteUrl()
  const [dialog, setDialog] = useState(null)
  const [published, setPublished] = useState(false)
  const [share, setShare] = useState(null)
  const rootRef = useRef(null)
  // no fallback while the onboarding site is still being looked up: a link copied then would change under the owner
  const { url: link, requiresHttps } = getStorePreviewLink(siteUrl === null ? builderUrl : siteUrl, privacy)

  if (status === 'loading') {
    return (
      <div className='odc-root odc-store-visibility' aria-busy='true' data-slot='settings-store-visibility'>
        <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
        <Skeleton size='30%' />
        <Skeleton size='60%' />
      </div>
    )
  }

  if (status === 'unavailable') {
    return (
      <div className='odc-root' data-slot='settings-store-visibility'>
        <EmptyState
          icon={LockKeyhole}
          title={t('STORE_VISIBILITY_UNAVAILABLE', 'Not available for this project')}
          description={t('STORE_VISIBILITY_UNAVAILABLE_TEXT', 'This project cannot be switched between private and public yet.')}
        />
      </div>
    )
  }

  if (status === 'unknown') {
    return (
      <div className='odc-root' data-slot='settings-store-visibility'>
        <EmptyState
          tone='error'
          title={t('STORE_VISIBILITY_ERROR', 'We could not load who can see your store.')}
          description={t('STORE_VISIBILITY_ERROR_TEXT', 'Nothing was changed. Try again in a moment.')}
          action={<Button onClick={preview.retry}>{t('TRY_AGAIN', 'Try again')}</Button>}
        />
      </div>
    )
  }

  const isPrivate = status === 'private'
  const password = privacy.password
  const failedText = t('ONBOARDING_ARRIVAL_SHARE_FAILED', 'Could not copy the link. Copy it from here:')
  return (
    <div className='odc-root odc-store-visibility' tabIndex={-1} ref={rootRef} data-slot='settings-store-visibility'>
      {isPrivate
        ? (
          <span className='odc-badge' data-family='pending' data-slot='store-visibility-pill'>
            <LockKeyhole className='odc-icon' />
            <span>{t('STORE_VISIBILITY_PILL_PRIVATE', 'Private preview')}</span>
          </span>
          )
        : <StatusBadge family='progress' label={t('STORE_VISIBILITY_PILL_PUBLIC', 'Public')} data-slot='store-visibility-pill' />}

      <p className='odc-store-visibility-text'>
        {isPrivate
          ? t('ONBOARDING_ARRIVAL_PRIVATE_NOTE', 'Only you and people with the demo link or the password can see your store and order. Make it public when you are ready for real customers.')
          : t('STORE_VISIBILITY_PUBLIC_TEXT', 'Anyone with the link can see your store and order.')}
      </p>

      {isPrivate && (
        <>
          <Button variant='primary' icon={Globe} onClick={() => setDialog('public')}>{t('ONBOARDING_ARRIVAL_PUBLIC', 'Make public')}</Button>
          <p className='odc-store-visibility-links' data-slot='store-visibility-links'>
            <span>{t('ONBOARDING_ARRIVAL_DEMO_LINK', 'Demo link:')}</span>
            {link && (
              <>
                <CopyButton
                  text={link}
                  variant='link'
                  label={t('STORE_VISIBILITY_COPY_LINK', 'Copy link')}
                  copyLabel={t('STORE_VISIBILITY_COPY_LINK', 'Copy link')}
                  copiedLabel={t('ONBOARDING_ARRIVAL_SHARE_DONE', 'Copied')}
                  failedLabel={failedText}
                  announce={false}
                  onResult={setShare}
                />
                <span aria-hidden='true'>·</span>
              </>
            )}
            <Button variant='link' onClick={() => setDialog('revoke')}>{t('ONBOARDING_ARRIVAL_REVOKE', 'Revoke and create a new one')}</Button>
            <span aria-hidden='true'>·</span>
            <Button variant='link' onClick={() => setDialog('password')}>
              {preview.hasPassword ? t('ONBOARDING_ARRIVAL_PASSWORD_CHANGE', 'Change password') : t('ONBOARDING_ARRIVAL_PASSWORD_ADD', 'Add a password')}
            </Button>
          </p>
          {requiresHttps && <p className='odc-store-visibility-text'>{storePreviewHttpsLabel(t)}</p>}
          {password && (
            <div className='odc-store-visibility-password' data-slot='store-visibility-password'>
              <SecretField
                readOnly
                label={t('STORE_VISIBILITY_PASSWORD', 'Preview password')}
                value={password}
                showLabel={t('SHOW', 'Show')}
                hideLabel={t('HIDE', 'Hide')}
                endingLabel={() => null} // a password is short: not even its last characters show while hidden
              />
              <CopyButton
                text={password}
                variant='link'
                label={t('STORE_VISIBILITY_COPY_PASSWORD', 'Copy password')}
                copyLabel={t('STORE_VISIBILITY_COPY_PASSWORD', 'Copy password')}
                copiedLabel={t('ONBOARDING_ARRIVAL_SHARE_DONE', 'Copied')}
                failedLabel={t('STORE_VISIBILITY_COPY_PASSWORD_FAILED', 'Could not copy the password. Show it and copy it by hand.')}
              />
            </div>
          )}
          {preview.hasPassword && password === null && (
            <p className='odc-store-visibility-text' data-slot='store-visibility-password-unreadable'>
              {t('STORE_VISIBILITY_PASSWORD_UNREADABLE', 'This password was saved before it could be shown. Change it once to be able to see it here.')}
            </p>
          )}
        </>
      )}

      <p className='odc-store-visibility-status' role='status'>
        {share === 'copied' && t('ONBOARDING_ARRIVAL_SHARE_COPIED', 'Demo link copied')}
        {share === 'failed' && <>{failedText} <bdi dir='ltr' className='odc-mono odc-store-visibility-url'>{link}</bdi></>}
        {published && t('ONBOARDING_ARRIVAL_PUBLIC_DONE', 'Your store is public. Anyone can see it and place orders.')}
      </p>

      <MakePublicDialog
        open={dialog === 'public'}
        returnFocus={rootRef}
        onClose={() => setDialog(null)}
        onConfirm={async body => { await preview.update(body); setShare(null); setPublished(true) }}
      />
      <RevokeLinkDialog open={dialog === 'revoke'} onClose={() => setDialog(null)} onConfirm={async () => { await preview.revoke(); setShare(null) }} />
      <PasswordDialog open={dialog === 'password'} hasPassword={preview.hasPassword} onClose={() => setDialog(null)} onConfirm={preview.update} />
    </div>
  )
}
