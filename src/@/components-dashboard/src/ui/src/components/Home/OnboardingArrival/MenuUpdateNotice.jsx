import React, { useRef, useState } from 'react'

import { useLanguage } from '../../../../../index'
import { Button, IconButton, InlineNotice } from '../../Shared/Product'
import { CircleCheck, Info, LoaderCircle, X } from '../../Shared/Icon'
import { withFigures } from '../HomePage/SetupGuide'
import '../HomePage/blocks.css'
import './onboarding-arrival.css'

const PRODUCTS_PATH = '/stores/products'
const isPlainClick = (event) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
// The close is remembered per import (an id Convex gives each late menu), so a later menu shows its own notice.
const closedKey = (importId) => `ordering:onboarding-menu-notice-closed:${importId}`
const readClosed = (importId) => { try { return localStorage.getItem(closedKey(importId)) === '1' } catch { return false } }

/**
 * The late menu (contract v1.1) while it is added to the store and after. `menuUpdate` is the hook's:
 * `applying` is a polite live line with the count, `done` is a success notice with a link to the products page and a close
 * button, and `error` is a danger notice with Retry. `skipped` (the store already had a menu, so the emailed one was not added) is the
 * same notice in the info tone, with the same link and close. `pending` (the store already has a menu and a new one arrived by email) asks
 * the owner: add it to the store or dismiss it. Nothing is drawn without a `menuUpdate`.
 */
export const MenuUpdateNotice = ({ menuUpdate, canOpen, onNavigate, onRetry, onAdd, onDismiss }) => {
  const [, t] = useLanguage()
  const [closedHere, setClosedHere] = useState(false)
  const rootRef = useRef(null)
  if (!menuUpdate) return null

  // One stable box around the states of the notice, drawn only while one shows (an empty box would add a gap). Retry takes the notice to
  // `applying`, which replaces the button that was pressed, so the focus waits on the box (as in ArrivalPending).
  const focusBox = (action) => () => {
    rootRef.current?.focus()
    action()
  }
  const handleRetry = focusBox(() => onRetry())
  const box = (notice) => (
    <div className='odc-arrival-menu-update' data-slot='arrival-menu-update' ref={rootRef} tabIndex={-1}>{notice}</div>
  )

  if (menuUpdate.status === 'applying') {
    const total = Number(menuUpdate.total) || 0
    const done = Math.min(total, Math.max(0, Number(menuUpdate.done) || 0))
    return box(
      <div className='odc-arrival-notice' data-tone='info' data-slot='arrival-menu-applying' role='status' aria-live='polite' aria-atomic='true'>
        <LoaderCircle className='odc-icon odc-arrival-notice-icon odc-arrival-spin' />
        <p className='odc-arrival-notice-title'>
          {withFigures(t('ONBOARDING_ARRIVAL_MENU_APPLYING', 'Adding your menu… :done: of :total:'), { done, total })}
        </p>
      </div>
    )
  }

  if (menuUpdate.status === 'error') {
    return box(
      <InlineNotice
        tone='danger'
        role='alert'
        data-slot='arrival-menu-error'
        action={onRetry && <Button size='sm' onClick={handleRetry}>{t('TRY_AGAIN', 'Try again')}</Button>}
      >
        {t('ONBOARDING_ARRIVAL_MENU_ERROR', 'We could not add your menu yet. Nothing is duplicated when you try again.')}
      </InlineNotice>
    )
  }

  if (menuUpdate.status === 'pending' && onAdd && onDismiss) {
    const figures = { ':categories:': menuUpdate.categories, ':products:': menuUpdate.products, ':review:': menuUpdate.reviewCount }
    return box(
      <div className='odc-arrival-notice' data-tone='info' data-slot='arrival-menu-new' role='status'>
        <div className='odc-arrival-notice-main'>
          <Info className='odc-icon odc-arrival-notice-icon' />
          <p className='odc-arrival-notice-title'>
            {t('ONBOARDING_ARRIVAL_MENU_NEW', 'A new menu arrived by email. Categories: :categories:, products: :products:, to review: :review:.').replace(/:(categories|products|review):/g, match => Number(figures[match]) || 0)}
          </p>
        </div>
        <div className='odc-arrival-notice-actions'>
          <Button variant='primary' size='sm' onClick={focusBox(onAdd)}>{t('ONBOARDING_ARRIVAL_MENU_ADD', 'Add to my store')}</Button>
          <Button size='sm' onClick={focusBox(onDismiss)}>{t('ONBOARDING_ARRIVAL_MENU_DISMISS', 'Dismiss')}</Button>
        </div>
      </div>
    )
  }

  const skipped = menuUpdate.status === 'skipped'
  if ((menuUpdate.status !== 'done' && !skipped) || closedHere || readClosed(menuUpdate.importId)) return null
  const count = Number(menuUpdate.reviewCount) || 0
  const message = skipped
    ? t('ONBOARDING_ARRIVAL_MENU_SKIPPED', 'Your emailed menu arrived, but your store already had a menu. We did not add it, so nothing is duplicated.')
    : count === 0
      ? t('ONBOARDING_ARRIVAL_MENU_READY', 'Your menu is ready.')
      : count === 1
        ? t('ONBOARDING_ARRIVAL_MENU_READY_REVIEW_ONE', 'Your menu is ready: review 1 flagged product.')
        : t('ONBOARDING_ARRIVAL_MENU_READY_REVIEW', 'Your menu is ready: review :count: flagged products.').replace(':count:', count)
  const close = () => {
    try { localStorage.setItem(closedKey(menuUpdate.importId), '1') } catch {}
    setClosedHere(true)
  }
  return box(
    <div className='odc-arrival-notice' data-tone={skipped ? 'info' : 'success'} data-slot={skipped ? 'arrival-menu-skipped' : 'arrival-menu-ready'} role='status'>
      <div className='odc-arrival-notice-main'>
        {skipped ? <Info className='odc-icon odc-arrival-notice-icon' /> : <CircleCheck className='odc-icon odc-arrival-notice-icon' />}
        <p className='odc-arrival-notice-title'>{message}</p>
      </div>
      <div className='odc-arrival-notice-actions'>
        {canOpen?.(PRODUCTS_PATH) && (
          <a
            className='odc-btn'
            data-variant='secondary'
            data-size='md'
            href={PRODUCTS_PATH}
            onClick={(event) => {
              if (event.defaultPrevented || !isPlainClick(event) || !onNavigate) return
              event.preventDefault()
              onNavigate(PRODUCTS_PATH)
            }}
          >
            {t('ONBOARDING_ARRIVAL_MENU_REVIEW', 'Review products')}
          </a>
        )}
        <IconButton icon={X} label={t('ONBOARDING_ARRIVAL_MENU_CLOSE', 'Close')} onClick={close} />
      </div>
    </div>
  )
}
