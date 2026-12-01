import React, { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ReferralProgram as ReferralProgramController } from '../../../../../components/Referrals'
import { returnableReward, uniqueSentences } from '../../../../../components/Referrals/activation'
import { useLanguage, useUtils } from '../../../../../index'
import { useInfoShare } from '../../../contexts/InfoShareContext'
import { addQueryToUrl, removeQueryToUrl } from '../../../utils'
import { Button, ConfirmDialog, EmptyState, IconButton, InlineNotice, PageHeader, Skeleton, SplitView, StatusBadge, Tabs } from '../../Shared/Product'
import { CircleAlert, Gift, Menu as MenuIcon, X } from '../../Shared/Icon'
import { ReferralConfiguration } from './ReferralConfiguration'
import { ReferralList } from './ReferralList'
import { ReferralPanel } from './ReferralPanel'
import './referrals-page.css'

const FIELD_ERRORS = new Set(['value', 'expires_in_days', 'reward_type', 'eligibility', 'value_kind', 'delivery_event', 'coupon_mode', 'max_discount_returns', 'inviter', 'invitee', 'percentage_above_100'])

const positiveInt = (text) => {
  const value = Number(text)
  return text != null && text !== '' && Number.isInteger(value) && value > 0 ? value : null
}

const ActivationAlert = ({ error, errorCodes, errorAction, dismissed, onDismiss, t }) => {
  const fieldOnly = errorCodes.length > 0 && errorCodes.every((code) => FIELD_ERRORS.has(String(code).split('.').pop()))
  if (fieldOnly) return null
  const lines = uniqueSentences(error)
  const key = `${errorAction || ''}|${error || ''}`
  if (!lines.length || dismissed === key) return null
  const title = errorAction === 'deactivate'
    ? t('REFERRAL_DEACTIVATE_FAILED', 'The referral program could not be deactivated')
    : t('REFERRAL_ACTIVATE_BLOCKED', 'Cannot activate referral program yet')
  return (
    <InlineNotice
      tone='danger'
      role='alert'
      icon={CircleAlert}
      className='odc-ref-alert'
      action={<IconButton icon={X} label={t('REFERRAL_DISMISS_ERROR', 'Dismiss')} variant='ghost' size='sm' onClick={() => onDismiss(key)} />}
    >
      <strong className='odc-ref-alert-title'>{title}</strong>
      {lines.length === 1
        ? <span className='odc-ref-alert-line'>{lines[0]}</span>
        : <ul className='odc-ref-alert-list'>{lines.map((line) => <li key={line}>{line}</li>)}</ul>}
    </InlineNotice>
  )
}

const ConfigSkeleton = () => (
  <div className='odc-ref-cards' aria-busy='true'>
    {[0, 1].map((card) => (
      <div key={card} className='odc-ref-card'>
        <Skeleton size='40%' />
        <Skeleton size='70%' />
        <Skeleton shape='box' block='var(--od-x-control-height)' />
        <Skeleton shape='box' block='var(--od-x-control-height)' />
      </div>
    ))}
  </div>
)

export const ReferralProgramUI = (props) => {
  const [, translate] = useLanguage()
  const [{ parseDate }] = useUtils()
  const t = props.t || translate
  const [{ isCollapse }, { handleMenuCollapse }] = useInfoShare()
  const {
    tab, onTab, program, tiers, referrals = [], pagination, page, pageSize = 10, onPage, onPageSize = () => {}, selectedId, detail,
    reason, onReason, search, onSearch, status = '', onStatus = () => {}, loading, pending = null, dirty = false, error, listError = null, onRetry = () => {}, errorCodes = [], errorAction = null,
    onChangeProgram, onChangeParticipant, onChangeTier, onChangeTierGrant = () => {}, onAddTier, onRemoveTier,
    onSave, onStartDraft = () => {}, onActivate, onDeactivate = () => {}, onSelect, onClose = () => {}, onReturn
  } = props
  const [dismissedError, setDismissedError] = useState('')
  const [confirmDeactivate, setConfirmDeactivate] = useState(false)
  const location = useLocation()
  const active = program?.status === 'active'
  const configuring = tab === 'configuration'
  const openReferral = (id) => {
    if (selectedId === id && detail) return
    if (id != null) addQueryToUrl({ id })
    onSelect(id)
  }
  const closeReferral = () => {
    removeQueryToUrl(['id'])
    onClose()
  }
  // ?id= opens that referral on mount (the controller loads it, even off the current page).
  // Applied once: addQueryToUrl / removeQueryToUrl use replaceState, which the router does not
  // see, so the same ?id= must not open the panel again after it is closed.
  useEffect(() => {
    const id = positiveInt(new URLSearchParams(location.search).get('id'))
    if (id == null) return
    onTab?.('rewards')
    onSelect?.(id)
  }, [])

  const pageTitle = (
    <PageHeader
      className='odc-ref-head'
      leading={isCollapse ? <IconButton icon={MenuIcon} label={t('OPEN_MENU', 'Open menu')} onClick={() => handleMenuCollapse(false)} /> : undefined}
      title={t('REFERRAL_PROGRAM', 'Referral program')}
    />
  )

  if (loading && !program) {
    return (
      <div className='odc-ref-page'>
        <div className='odc-root odc-ref-frame'>
          {pageTitle}
            <div aria-busy='true' aria-label={t('REFERRAL_LOADING', 'Loading referrals')}>
            <Skeleton shape='box' size='40%' block='var(--od-x-control-height)' />
          </div>
        </div>
      </div>
    )
  }

  if (!loading && !program && !error && !listError) {
    return (
      <div className='odc-ref-page'>
        <div className='odc-root odc-ref-frame'>
          {pageTitle}
          <EmptyState
            icon={Gift}
            title={t('REFERRAL_NONE', 'No referral program yet')}
            description={t('REFERRAL_NONE_HINT', 'Rewards and referrals show up here once a draft exists.')}
            action={(
              <Button onClick={onStartDraft} busy={pending === 'draft'}>
                {t('REFERRAL_START_DRAFT', 'Start a draft')}
              </Button>
            )}
          />
        </div>
      </div>
    )
  }

  const header = (
    <PageHeader
      className='odc-ref-head'
      leading={isCollapse ? <IconButton icon={MenuIcon} label={t('OPEN_MENU', 'Open menu')} onClick={() => handleMenuCollapse(false)} /> : undefined}
      title={t('REFERRAL_PROGRAM', 'Referral program')}
      status={program
        ? <StatusBadge family={active ? 'done' : 'pending'} label={active ? t('ACTIVE', 'Active') : t('DRAFT', 'Draft')} />
        : undefined}
      actions={configuring
        ? (
          <Button onClick={onSave} busy={pending === 'save'} disabled={!program || !dirty}>
            {active ? t('SAVE', 'Save') : t('REFERRAL_SAVE_DRAFT', 'Save draft')}
          </Button>
          )
        : undefined}
      primaryAction={!configuring
        ? undefined
        : active
          ? <Button variant='danger' onClick={() => setConfirmDeactivate(true)} disabled={!program}>{t('REFERRAL_DEACTIVATE', 'Deactivate')}</Button>
          : <Button variant='primary' onClick={onActivate} busy={pending === 'activate'} disabled={!program}>{t('REFERRAL_ACTIVATE', 'Activate')}</Button>}
    />
  )

  const tabs = (
    <Tabs
      label={t('REFERRAL_PROGRAM', 'Referral program')}
      value={tab}
      onValueChange={onTab}
      items={[
        { value: 'configuration', label: t('REFERRAL_CONFIGURATION', 'Configuration') },
        ...(program ? [{ value: 'rewards', label: t('REFERRAL_REWARDS_TAB', 'Referrals & rewards') }] : [])
      ]}
    />
  )

  const frame = (body) => (
    <div className='odc-root odc-ref-frame'>
      {header}
      {tabs}
      {body}
    </div>
  )

  const deactivateDialog = (
    <ConfirmDialog
      open={confirmDeactivate}
      title={t('REFERRAL_DEACTIVATE_TITLE', 'Deactivate the referral program?')}
      confirmLabel={t('REFERRAL_DEACTIVATE', 'Deactivate')}
      cancelLabel={t('CANCEL', 'Cancel')}
      closeLabel={t('CLOSE', 'Close')}
      busy={pending === 'deactivate'}
      onConfirm={() => {
        setConfirmDeactivate(false)
        onDeactivate()
      }}
      onCancel={() => setConfirmDeactivate(false)}
    >
      {t('REFERRAL_DEACTIVATE_CONFIRM', 'New checkouts will stop applying this referral discount. Rewards already delivered stay.')}
    </ConfirmDialog>
  )

  if (tab === 'rewards') {
    const panelOpen = Boolean(detail || selectedId)
    return (
      <SplitView
        className='odc-ref-split'
        open={panelOpen}
        onClose={closeReferral}
        panelLabel={t('REFERRAL_PROGRAM', 'Referral program')}
        resizeLabel={t('REFERRAL_RESIZE_PANEL', 'Resize the referral panel')}
        storageKey='odc-referral-panel'
        list={frame(
          <>
            {error && <InlineNotice tone='danger'>{uniqueSentences(error).join(' ')}</InlineNotice>}
            <ReferralList
              t={t}
              parseDate={parseDate}
              loading={loading}
              error={listError}
              onRetry={onRetry}
              referrals={referrals}
              search={search}
              onSearch={onSearch}
              status={status}
              onStatus={onStatus}
              pagination={pagination}
              page={page}
              pageSize={pageSize}
              onPage={onPage}
              onPageSize={onPageSize}
              selectedId={selectedId}
              onOpen={openReferral}
            />
          </>
        )}
        panel={panelOpen && (
          <ReferralPanel
            t={t}
            parseDate={parseDate}
            referrals={referrals}
            selectedId={selectedId}
            detail={detail}
            program={program}
            reward={returnableReward(detail?.rewards)}
            reason={reason}
            onReason={onReason}
            saving={pending === 'return'}
            errorCodes={errorCodes}
            onReturn={onReturn}
            onOpen={openReferral}
            onClose={closeReferral}
          />
        )}
      />
    )
  }

  return (
    <div className='odc-ref-page'>
      {frame(
        <>
          <ActivationAlert error={error} errorCodes={errorCodes} errorAction={errorAction} dismissed={dismissedError} onDismiss={setDismissedError} t={t} />
          {loading && <ConfigSkeleton />}
          {!loading && program && (
            <ReferralConfiguration
              t={t}
              program={program}
              tiers={tiers}
              errorCodes={errorCodes}
              onChangeProgram={onChangeProgram}
              onChangeParticipant={onChangeParticipant}
              onChangeTier={onChangeTier}
              onChangeTierGrant={onChangeTierGrant}
              onAddTier={onAddTier}
              onRemoveTier={onRemoveTier}
            />
          )}
        </>
      )}
      {deactivateDialog}
    </div>
  )
}

export const ReferralProgramPage = (props) => (
  <ReferralProgramController {...props} UIComponent={ReferralProgramUI} />
)
