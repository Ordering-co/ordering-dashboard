import React, { useId, useRef } from 'react'

import { useLanguage } from '../../../../../index'
import { Button, InlineNotice, Skeleton } from '../../Shared/Product'
import { withFigures } from '../HomePage/SetupGuide'
import '../HomePage/blocks.css'
import './onboarding-arrival.css'

// the codes of useOnboardingArrival that repeat themselves on another request: a Retry button would only show the same answer
const PERMANENT = ['unauthorized', 'forbidden', 'bad_response', 'storage_unavailable', 'invalid_session', 'store_inactive']
const STORES_PATH = '/stores/list'
const isPlainClick = (event) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

/** The shape of the arrival screen while it loads, so the real one lands on the same boxes. */
const ArrivalSkeleton = () => (
  <div className='odc-arrival' aria-hidden='true'>
    <div className='odc-arrival-head'>
      <div className='odc-arrival-head-text'>
        <Skeleton size='calc(var(--od-x-control-height) * 4)' block='var(--od-x-badge-height)' shape='box' />
        <Skeleton size='60%' block='var(--od-x-type-title-size)' />
        <Skeleton size='80%' />
      </div>
      <div className='odc-arrival-actions'>
        <Skeleton size='calc(var(--od-x-control-height) * 4)' block='var(--od-x-control-height)' shape='box' />
        <Skeleton size='calc(var(--od-x-control-height) * 6)' block='var(--od-x-control-height)' shape='box' />
      </div>
    </div>
    <div className='odc-arrival-grid'>
      {[0, 1, 2, 3].map(index => (
        <div key={index} className='odc-home-block odc-arrival-card'>
          <Skeleton size='40%' block='var(--od-x-type-section-size)' />
          <Skeleton size='100%' />
          <Skeleton size='85%' />
          <Skeleton size='100%' block='calc(var(--od-x-control-height) * 3)' shape='box' />
        </div>
      ))}
    </div>
  </div>
)

/**
 * The arrival area while the hook has no screen to show yet: `loading` is a skeleton, `applying` is the
 * «Preparing your store» card with its progress, and `error` is a notice with Retry that sits above the normal Home (the
 * caller keeps it). One `<section>` for the three, so a retry can park the focus on it: the button that was pressed goes
 * away when the skeleton takes its place.
 */
export const ArrivalPending = ({ status, progress, error, onRetry, canOpen, onNavigate }) => {
  const [, t] = useLanguage()
  const headingId = useId()
  const rootRef = useRef(null)

  const total = Number(progress?.total) || 0
  const done = Math.min(total, Math.max(0, Number(progress?.done) || 0))
  const percent = total > 0 ? Math.round((done / total) * 100) : 0
  const progressText = t('HOME_SETUP_PROGRESS', ':done: of :total: done')

  const handleRetry = () => {
    rootRef.current?.focus()
    onRetry?.()
  }

  return (
    <section
      ref={rootRef}
      className='odc-arrival-pending'
      data-slot='home-onboarding-pending'
      data-status={status}
      aria-labelledby={headingId}
      aria-busy={status === 'loading' ? 'true' : undefined}
      tabIndex={-1}
    >
      <h2 className='odc-sr-only' id={headingId}>{t('ONBOARDING_ARRIVAL_REGION', 'Your demo')}</h2>

      {status === 'loading' && (
        <>
          {/* a marketplace waits for its agent for minutes (stage `stores`): the step is in words, not only a skeleton */}
          {progress?.stage === 'stores' && progress.label
            ? <p className='odc-arrival-text' role='status' aria-live='polite'>{progress.label}</p>
            : <p className='odc-sr-only' role='status'>{t('ONBOARDING_ARRIVAL_LOADING', 'Loading your store')}</p>}
          <ArrivalSkeleton />
        </>
      )}

      {status === 'applying' && (
        <div className='odc-home-block odc-arrival-card odc-arrival-applying'>
          <h3 className='odc-home-block-title'>{t('ONBOARDING_ARRIVAL_PREPARING_TITLE', 'Preparing your store')}</h3>
          <p className='odc-arrival-text'>
            {t('ONBOARDING_ARRIVAL_PREPARING_TEXT', 'We are setting up your store, menu and website. Keep this page open.')}
          </p>
          {total > 0 && (
            <div
              className='odc-guide-bar'
              role='progressbar'
              aria-labelledby={headingId}
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={done}
              aria-valuetext={progressText.replace(':done:', done).replace(':total:', total)}
              style={{ '--odc-guide-progress': `${percent}%` }}
            >
              <span className='odc-guide-bar-fill' />
            </div>
          )}
          {/* what the person hears while it runs: the step in words, then the count */}
          <p className='odc-arrival-text' role='status' aria-live='polite'>
            {progress?.label}
            {progress?.label && total > 0 ? ' · ' : ''}
            {total > 0 && withFigures(progressText, { done, total })}
          </p>
        </div>
      )}

      {status === 'error' && (
        <InlineNotice
          tone='danger'
          role='alert'
          // the hook says which failures are worth another try; for the others a button would only repeat the answer
          action={error === 'store_inactive'
            ? canOpen?.(STORES_PATH) && (
              <a
                className='odc-btn'
                data-variant='secondary'
                data-size='md'
                href={STORES_PATH}
                onClick={(event) => {
                  if (event.defaultPrevented || !isPlainClick(event) || !onNavigate) return
                  event.preventDefault()
                  onNavigate(STORES_PATH)
                }}
              >
                {t('STORES', 'Stores')}
              </a>
            )
            : PERMANENT.includes(error) ? undefined : <Button onClick={handleRetry}>{t('TRY_AGAIN', 'Try again')}</Button>}
        >
          {error === 'apply_failed'
            ? t('ONBOARDING_ARRIVAL_ERROR_APPLY', 'We could not finish preparing your store. The rest of your Home works as usual.')
            : error === 'store_inactive'
              ? t('ONBOARDING_ARRIVAL_STORE_INACTIVE', 'Your store is not active yet. Open Stores to finish setting it up.')
              : t('ONBOARDING_ARRIVAL_ERROR', 'We could not load your store. The rest of your Home works as usual.')}
        </InlineNotice>
      )}
    </section>
  )
}
