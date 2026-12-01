import React, { useId } from 'react'

import { useLanguage } from '../../../../../index'
import { Button, StatusBadge } from '../../Shared/Product'
import { Check, ExternalLink } from '../../Shared/Icon'
import { withFigures } from '../HomePage/SetupGuide'
import '../HomePage/blocks.css'
import './onboarding-arrival.css'

const isPlainClick = (event) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

/**
 * «Launch checklist»: the rows of `buildChecklist`, with the Home setup guide's own look (progress line, bar,
 * rows). A row with a `path` is a link to a destination the person can open; `action: 'test-order'` takes them to the card
 * above and `action: 'book'` opens the booking page in a new tab. A row done in this release is the demo, the menu once it
 * is in, and the test order once one exists; the others have no persisted state, so they stay open.
 */
export const LaunchChecklist = ({ items, bookingUrl, onNavigate, onStartTestOrder }) => {
  const [, t] = useLanguage()
  const headingId = useId()

  const names = {
    built: t('ONBOARDING_ARRIVAL_CHECK_BUILT', 'Demo website built'),
    menu_done: t('ONBOARDING_ARRIVAL_CHECK_MENU_DONE', 'Menu imported'),
    menu_add: t('ONBOARDING_ARRIVAL_CHECK_MENU_ADD', 'Add your menu'),
    menu_waiting: t('ONBOARDING_ARRIVAL_CHECK_MENU_WAITING', 'Menu import in progress (our agent)'),
    test_order: t('ONBOARDING_ARRIVAL_CHECK_TEST_ORDER', 'Try a demo order'),
    payments: t('ONBOARDING_ARRIVAL_CHECK_PAYMENTS', 'Connect payments'),
    zones: t('ONBOARDING_ARRIVAL_CHECK_ZONES', 'Set delivery zones and fees'),
    team: t('ONBOARDING_ARRIVAL_CHECK_TEAM', 'Invite your team'),
    live: t('ONBOARDING_ARRIVAL_CHECK_LIVE', 'Go live')
  }
  const nameOf = (item) => {
    if (item.id === 'menu') return item.waiting ? names.menu_waiting : item.done ? names.menu_done : names.menu_add
    if (item.id === 'pos') {
      return item.posName
        ? t('ONBOARDING_ARRIVAL_CHECK_POS', 'Connect :pos:').replace(':pos:', item.posName)
        : t('ONBOARDING_ARRIVAL_CHECK_POS_OTHER', 'Connect your POS')
    }
    return names[item.id]
  }

  const done = items.filter(item => item.done).length
  const total = items.length
  const percent = total > 0 ? Math.round((done / total) * 100) : 0
  const progressText = t('HOME_SETUP_PROGRESS', ':done: of :total: done')
  const startLabel = t('HOME_SETUP_START', 'Start')

  return (
    <section className='odc-home-block odc-guide odc-arrival-card odc-arrival-checklist' data-slot='arrival-checklist' aria-labelledby={headingId}>
      <div className='odc-guide-head'>
        <h3 className='odc-home-block-title' id={headingId}>{t('ONBOARDING_ARRIVAL_CHECK_TITLE', 'Launch checklist')}</h3>
      </div>
      <p className='odc-guide-progress'>{withFigures(progressText, { done, total })}</p>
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
      <ol className='odc-guide-steps'>
        {items.map(item => {
          const name = nameOf(item)
          const label = `${startLabel} ${name}`
          let action = null
          if (!item.done && item.waiting) {
            action = <StatusBadge family='pending' label={t('ONBOARDING_ARRIVAL_WAITING_MENU', 'Waiting for menu')} />
          } else if (!item.done && item.path) {
            action = (
              <a
                className='odc-btn odc-guide-action'
                href={item.path}
                aria-label={label}
                data-variant='secondary'
                data-size='md'
                onClick={(event) => {
                  if (event.defaultPrevented || !isPlainClick(event) || !onNavigate) return
                  event.preventDefault()
                  onNavigate(item.path)
                }}
              >
                {startLabel}
              </a>
            )
          } else if (!item.done && item.action === 'test-order') {
            action = <Button className='odc-guide-action' aria-label={label} onClick={onStartTestOrder}>{startLabel}</Button>
          } else if (!item.done && item.action === 'book' && bookingUrl) {
            action = (
              <a className='odc-btn odc-guide-action' href={bookingUrl} target='_blank' rel='noopener noreferrer' data-variant='secondary' data-size='md'>
                {t('ONBOARDING_ARRIVAL_PLAN_LAUNCH', 'Plan launch')}
                <ExternalLink className='odc-icon' />
              </a>
            )
          }
          return (
            <li key={item.id} className='odc-guide-step' data-step={item.id} data-done={item.done ? '' : undefined}>
              {item.done
                ? (
                  <span className='odc-guide-mark' data-done=''>
                    <Check className='odc-icon' />
                    <span className='odc-sr-only'>{t('HOME_SETUP_DONE', 'Done')}</span>
                  </span>
                  )
                : <span className='odc-guide-mark' data-waiting={item.waiting ? '' : undefined} aria-hidden='true' />}
              <span className='odc-guide-text'>
                <span className='odc-guide-title'>{name}</span>
              </span>
              {action}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
