import React, { useState } from 'react'

import { ChevronDown, CircleAlert, CircleCheck, LoaderCircle, Sparkles, TriangleAlert } from '../../Shared/Icon'
import { Button, InlineNotice, Skeleton, StatusBadge, TextField } from '../../Shared/Product'
import '../../Shared/Product/timeline.css' // the fold of «Import history» is the timeline's (odc-feed-*)
import { historyStatus, hostOf, isOlderVersion } from './reviewModel'

/** What the owner typed as an address: `https://` is added when it is missing; null when it is no public web address. */
export const normalizeSiteUrl = (text) => {
  const raw = String(text || '').trim()
  if (!raw) return null
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`)
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname.includes('.') ? url.href : null
  } catch (err) {
    return null
  }
}

/** Another import is allowed again: the service says when (`nextImportAt`), once, for the last one. */
const canImportAgain = (nextImportAt) => !nextImportAt || Date.now() >= Date.parse(nextImportAt)

// an applied import stays in view with «Reimport»; `other` is the owner choosing a different address
const modeOf = (importState, other) => {
  const { loading, record } = importState
  if (loading) return 'loading'
  if (record?.status === 'running') return 'running'
  if (record?.status === 'ready') return 'ready'
  if (record?.status === 'applied' && !other) return 'applied'
  return 'form'
}

/** The past imports of the site, folded: when, how it ended, with which importer and how much of it was applied. */
const ImportHistory = ({ t, history, when }) => (
  <details className='odc-feed-details odc-wimp-history'>
    <summary className='odc-feed-summary'>
      <ChevronDown className='odc-icon odc-feed-chevron' aria-hidden='true' />
      {t('BUILDER_IMPORT_HISTORY', 'Import history')}
    </summary>
    <ul className='odc-wimp-history-list'>
      {history.map(entry => {
        const status = historyStatus(entry.status, t)
        return (
          <li key={entry.id} className='odc-wimp-history-row'>
            <span className='odc-wimp-history-date'>{when(entry.createdAt)}</span>
            <StatusBadge family={status.family} label={status.label} />
            <span>{t('BUILDER_IMPORT_VERSION', 'Version _version_').replace('_version_', entry.importerVersion || '1.0.0')}</span>
            {(entry.status === 'applied' || entry.status === 'ready') && (
              <span>{t('BUILDER_IMPORT_HISTORY_APPLIED', '_applied_ of _total_ applied').replace('_applied_', entry.appliedCount || 0).replace('_total_', entry.itemCount || 0)}</span>
            )}
          </li>
        )
      })}
    </ul>
  </details>
)

const STARTING_ERRORS = {
  denied: (t) => t('BUILDER_IMPORT_ERROR_DENIED', 'Your session can’t import this site. Sign in again or ask a project owner.'),
  failed: (t) => t('BUILDER_IMPORT_ERROR_START', 'We couldn’t start the import. Try again in a moment.')
}

/**
 * The banner of a Full Website: paste the old site’s address, follow the reading, and open the review. One state at a
 * time (`data-mode`): form, running, ready, applied. The network is the BuilderSiteImport controller’s; this only draws.
 */
export const ImportBanner = ({ t, importState, starting, formatDate, needsStore, languageReady, onStart, onReview, onGoToSettings, onRetryPoll }) => {
  const { record, nextImportAt, pollError, importsLeft } = importState
  const history = importState.history || []
  const [draft, setDraft] = useState(null)
  const [invalid, setInvalid] = useState(false)
  const [other, setOther] = useState(false)
  const mode = modeOf(importState, other)
  const url = draft ?? ((mode === 'form' && record?.url) || '')
  const when = (value) => (formatDate ? formatDate(value) : value) // the Builder's own date format (date-iso-guard)
  const items = record?.items || []
  const canAgain = canImportAgain(nextImportAt)
  // An import made by an older importer than the service's: worth running again (a record without a version is 1.0.0)
  const improved = (mode === 'applied' || (mode === 'form' && !other)) && !!record?.url && ['applied', 'failed'].includes(record.status) && isOlderVersion(record.importerVersion, importState.importerVersion)
  const reimport = () => onStart(record.url)

  const submit = async (event) => {
    event.preventDefault()
    const address = normalizeSiteUrl(url)
    if (!address) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    setDraft(address)
    await onStart(address)
  }

  if (mode === 'loading') {
    return (
      <div className='odc-wimp-banner' data-mode='loading' aria-busy='true'>
        <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
        <Skeleton shape='box' block='calc(var(--od-space-10) + var(--od-space-6))' />
      </div>
    )
  }

  const notices = []
  if (starting.error === 'rate_limited') {
    notices.push(
      <InlineNotice key='rate' tone='warning' icon={TriangleAlert}>
        {starting.retryAt
          ? t('BUILDER_IMPORT_RATE_LIMITED', 'This site already had an import in the last 24 hours. You can import again after _date_.').replace('_date_', when(starting.retryAt))
          : t('BUILDER_IMPORT_RATE_LIMITED_SOON', 'This site already had an import in the last 24 hours. Try again tomorrow.')}
      </InlineNotice>
    )
  } else if (STARTING_ERRORS[starting.error]) {
    notices.push(<InlineNotice key='start' tone='danger' icon={CircleAlert}>{STARTING_ERRORS[starting.error](t)}</InlineNotice>)
  }
  if (mode === 'form' && record?.status === 'failed') {
    notices.push(
      <InlineNotice key='failed' tone='danger' icon={CircleAlert}>
        {record.error === 'no_source_read'
          ? t('BUILDER_IMPORT_NO_SOURCE', 'We couldn’t read that address. Check it and try again.')
          : t('BUILDER_IMPORT_FAILED', 'We couldn’t read that site. Check the address is public and opens in a browser, then try again.')}
      </InlineNotice>
    )
  }

  let mark = Sparkles
  let title = t('BUILDER_IMPORT_TITLE', 'Import your current website')
  let help = t('BUILDER_IMPORT_HELP', 'Paste your old site’s address. We read it and Google, Yelp and OpenTable, and you choose what to keep.')
  let action = null

  if (mode === 'running') {
    mark = LoaderCircle
    title = t('BUILDER_IMPORT_RUNNING', 'Reading your site…')
    help = t('BUILDER_IMPORT_RUNNING_HELP', 'We’re reading _site_ and looking for your restaurant on Google, Yelp and OpenTable. You can keep working; this takes a minute or two.').replace('_site_', hostOf(record.url))
    // The import keeps running at the service: only the following of it stopped, so there is no new import to offer (it would be a 429)
    if (pollError === 'session') {
      mark = TriangleAlert
      title = t('BUILDER_IMPORT_SESSION_EXPIRED', 'Your session expired')
      help = t('BUILDER_IMPORT_SESSION_EXPIRED_HELP', 'Sign in again to follow the import. It keeps running.')
    } else if (pollError) {
      mark = TriangleAlert
      title = t('BUILDER_IMPORT_UNREACHABLE', 'We can’t reach the import right now')
      help = t('BUILDER_IMPORT_UNREACHABLE_HELP', 'It keeps running. Try again in a moment.')
      action = <Button variant='primary' onClick={onRetryPoll}>{t('BUILDER_RETRY', 'Try again')}</Button>
    }
  } else if (mode === 'ready') {
    mark = CircleCheck
    const count = items.length
    title = count === 0
      ? t('BUILDER_IMPORT_FOUND_NONE', 'We found nothing to bring over')
      : count === 1
        ? t('BUILDER_IMPORT_FOUND_ONE', 'We found 1 thing to bring over')
        : t('BUILDER_IMPORT_FOUND_OTHER', 'We found _count_ things to bring over').replace('_count_', count)
    help = count === 0
      ? t('BUILDER_IMPORT_FOUND_NONE_HELP', 'Nothing in _site_ is new to this website. You can add pages by hand in the Pages tab.').replace('_site_', hostOf(record.url))
      : t('BUILDER_IMPORT_FOUND_HELP', 'From _site_ and the places that match your restaurant. Nothing changes until you review it and apply.').replace('_site_', hostOf(record.url))
    if (count > 0) action = <Button variant='primary' onClick={() => onReview(record.id)}>{t('BUILDER_IMPORT_REVIEW', 'Review')}</Button>
  } else if (mode === 'applied') {
    mark = CircleCheck
    title = t('BUILDER_IMPORT_APPLIED', 'Imported from _site_').replace('_site_', hostOf(record.url))
    help = [
      !canAgain && t('BUILDER_IMPORT_APPLIED_HELP', 'You can import again after _date_.').replace('_date_', when(nextImportAt)),
      canAgain && improved && t('BUILDER_IMPORT_NEW_VERSION_HELP', 'We’ve improved the importer since this import. Run it again to catch what it missed.'),
      canAgain && importsLeft === 1 && t('BUILDER_IMPORT_ONE_LEFT', '1 import left today.')
    ].filter(Boolean).join(' ')
    action = (
      <Button variant={improved && canAgain ? 'primary' : 'secondary'} busy={starting.busy} disabled={!canAgain} onClick={reimport}>
        {improved && canAgain ? t('BUILDER_IMPORT_REIMPORT_NEW', 'Reimport with the improved importer') : t('BUILDER_IMPORT_REIMPORT', 'Reimport')}
      </Button>
    )
  }

  return (
    <section className='odc-wimp-banner' data-mode={mode} aria-labelledby='builder-import-title'>
      <span className='odc-wimp-mark' aria-hidden='true'>
        {React.createElement(mark, { className: mode === 'running' && !pollError ? 'odc-icon odc-wimp-spin' : 'odc-icon' })}
      </span>
      <div className='odc-wimp-body'>
        <h2 id='builder-import-title' className='odc-wimp-title'>{title}</h2>
        {help && <p className='odc-wimp-help' role={mode === 'running' ? 'status' : undefined}>{help}</p>}
        {notices.length > 0 && <div className='odc-wimp-notices'>{notices}</div>}
        {mode === 'form' && improved && (
          <InlineNotice
            tone='info'
            live={false}
            action={<Button size='sm' busy={starting.busy} onClick={reimport}>{t('BUILDER_IMPORT_REIMPORT_NEW', 'Reimport with the improved importer')}</Button>}
          >
            {t('BUILDER_IMPORT_NEW_VERSION_HELP', 'We’ve improved the importer since this import. Run it again to catch what it missed.')}
          </InlineNotice>
        )}
        {mode === 'applied' && canAgain && (
          <Button className='odc-wimp-other' variant='link' size='sm' onClick={() => setOther(true)}>{t('BUILDER_IMPORT_ANOTHER_ADDRESS', 'Use another address')}</Button>
        )}
        {mode === 'form' && needsStore && (
          <InlineNotice
            tone='info'
            live={false}
            action={onGoToSettings && <Button variant='link' size='sm' onClick={onGoToSettings}>{t('BUILDER_IMPORT_OPEN_SETTINGS', 'Open Website settings')}</Button>}
          >
            {t('BUILDER_IMPORT_NEEDS_STORE', 'Choose this website’s store first, so we know which restaurant to look for.')}
          </InlineNotice>
        )}
        {mode === 'form' && !needsStore && (
          <form className='odc-wimp-form' onSubmit={submit} noValidate>
            <TextField
              fieldClassName='odc-wimp-url'
              aria-label={t('BUILDER_IMPORT_URL', 'Your current website’s address')}
              type='url'
              inputMode='url'
              autoComplete='url'
              placeholder='https://yourrestaurant.com'
              value={url}
              error={invalid || starting.error === 'invalid_url' ? t('BUILDER_IMPORT_URL_INVALID', 'Enter the address of a public website, like https://yourrestaurant.com') : undefined}
              onChange={(value) => { setDraft(value); setInvalid(false) }}
            />
            <Button type='submit' variant='primary' busy={starting.busy} disabled={!languageReady}>
              {record?.status === 'failed' ? t('BUILDER_RETRY', 'Try again') : t('BUILDER_IMPORT_ACTION', 'Import')}
            </Button>
          </form>
        )}
        {mode !== 'running' && history.length > 1 && <ImportHistory t={t} history={history} when={when} />}
      </div>
      {action && <div className='odc-wimp-action'>{action}</div>}
    </section>
  )
}
