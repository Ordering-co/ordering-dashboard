import React from 'react'

import { useLanguage } from '../../../../../index'
import { ConfirmDialog } from '../../Shared/Product'
import { formatCount } from './campaignData'

// The confirmation of an audience of more than 10,000 customers: the API refuses it until it is asked again with `force: true`. There is NO
// cap: confirming sends the campaign to ALL of them, and the text says so with the real number. It takes the place of the confirmation of
// «Send now» or «Create and activate» (the form closes that one in the same step), never on top of it.
//
// @param {boolean}     props.open
// @param {number|null} [props.count]   The customers the audience reaches now, or null when it is not known (the text then says «all of them»).
// @param {string}      props.action    `send` (goes out now), `schedule` (goes out at its date) or `create` (a dynamic audience).
// @param {boolean}     [props.busy]    The request is in flight: neither button answers.
// @param {Function}    props.onConfirm «Send anyway»
// @param {Function}    props.onCancel

// Every word is a LITERAL t() call in a map of functions, so the key scanner sees it
const CONSEQUENCE = {
  send: (t) => t('CAMPAIGNS_FORCE_SEND', 'It goes out now and can\'t be undone.'),
  schedule: (t) => t('CAMPAIGNS_FORCE_SCHEDULE', 'It goes out at the scheduled time and can\'t be undone.'),
  create: (t) => t('CAMPAIGNS_FORCE_CREATE', 'It starts sending to them now, and to everyone who matches later. Sent messages can\'t be undone.')
}

// The figure goes in a node of its own (`odc-figure`); the text around it is the translation's
const withFigure = (template, figure) => {
  const [before, ...rest] = template.split('_count_')
  if (rest.length === 0) return template
  return (
    <>
      {before}
      <span className='odc-figure'>{figure}</span>
      {rest.join('_count_')}
    </>
  )
}

export const CampaignForceConfirm = ({ open = false, count, action = 'send', busy = false, onConfirm, onCancel }) => {
  const [languageState, t] = useLanguage()
  const locale = languageState?.language?.code
  const known = typeof count === 'number' && Number.isFinite(count) && count >= 0
  const shown = known ? formatCount(count, locale) : null
  const consequence = Object.prototype.hasOwnProperty.call(CONSEQUENCE, action) ? CONSEQUENCE[action] : CONSEQUENCE.send

  return (
    <ConfirmDialog
      open={open}
      title={known ? t('CAMPAIGNS_FORCE_TITLE', 'Send to _count_ customers?').replace('_count_', () => shown) : t('CAMPAIGNS_FORCE_TITLE_UNKNOWN', 'Send to a large audience?')}
      confirmLabel={t('CAMPAIGNS_FORCE_CONFIRM', 'Send anyway')}
      cancelLabel={t('CANCEL', 'Cancel')}
      closeLabel={t('CLOSE', 'Close')}
      tone='primary'
      busy={busy}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <p>
        {known
          ? withFigure(t('CAMPAIGNS_FORCE_BODY', 'This audience has more than 10,000 customers. The campaign will be sent to all _count_ of them.'), shown)
          : t('CAMPAIGNS_FORCE_BODY_UNKNOWN', 'This audience has more than 10,000 customers. The campaign will be sent to all of them.')}
      </p>
      <p>{consequence(t)}</p>
    </ConfirmDialog>
  )
}
