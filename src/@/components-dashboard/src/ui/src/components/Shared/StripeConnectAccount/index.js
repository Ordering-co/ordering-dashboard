import React, { useRef, useState } from 'react'
import { CircleCheck, CircleMinus } from '../Icon'
import {
  useLanguage,
  useToast,
  ToastType,
  StripeConnectAccount as StripeConnectAccountController
} from '../../../../../index'
import { getApiMessageDefault, translateApiMessage } from '../../../../../utils/translateApiMessage'
import { Button, Dialog, Skeleton, InlineNotice, StatusBadge } from '../Product'
import {
  AccountActions,
  AccountBadge,
  AccountBadges,
  AccountCard,
  AccountCheck,
  AccountChecks,
  AccountError,
  AccountHeader,
  AccountHelp,
  AccountId,
  AccountTitle
} from './styles'

/**
 * Where an account stands: `ready` once the platform can send it money,
 * `pending` while Stripe still wants something from its owner.
 */
export const getStripeConnectAccountStatus = (account) => {
  if (!account) return 'none'
  if (account.transfers_enabled) return 'ready'
  return account.details_submitted ? 'review' : 'pending'
}

// redesign Status/StatusBadge has no neutral family, so the «none» (not connected) status keeps
// the local tokenized AccountBadge (also used for «Test mode», which is not a status at all). «review» (submitted, not ready)
// keeps the pending tone it had: Product's review family means a status regression and adds its icon.
const STATUS_TO_FAMILY = { ready: 'done', pending: 'pending', review: 'pending' }

const StripeConnectAccountUI = (props) => {
  const {
    ownerType,
    accountState,
    actionState,
    handleOpenStripe,
    handleGetStripeLink,
    handleDisconnect
  } = props

  const [, t] = useLanguage()
  const cancelRef = useRef(null)
  const [, { showToast }] = useToast()
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const alertMessages = [alertState.content].flat(2).filter(message => typeof message === 'string' && message)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [blockedUrl, setBlockedUrl] = useState(null)

  const account = accountState.account
  const status = getStripeConnectAccountStatus(account)
  const statusCopy = {
    none: t('STRIPE_CONNECT_ACCOUNT_STATUS_NONE', 'Not connected'),
    pending: t('STRIPE_CONNECT_ACCOUNT_STATUS_PENDING', 'Details pending'),
    review: t('STRIPE_CONNECT_ACCOUNT_STATUS_REVIEW', 'Not ready to receive payments'),
    ready: t('STRIPE_CONNECT_ACCOUNT_STATUS_READY', 'Ready to receive payments')
  }
  const checks = account
    ? [
        { key: 'details', ok: !!account.details_submitted, label: t('STRIPE_CONNECT_ACCOUNT_CHECK_DETAILS', 'Details submitted') },
        { key: 'transfers', ok: !!account.transfers_enabled, label: t('STRIPE_CONNECT_ACCOUNT_CHECK_TRANSFERS', 'Can receive transfers') },
        { key: 'payouts', ok: !!account.payouts_enabled, label: t('STRIPE_CONNECT_ACCOUNT_CHECK_PAYOUTS', 'Bank payouts enabled') }
      ]
    : []
  const needsInformation = !!(account?.requirements?.currently_due?.length || account?.requirements?.past_due?.length)
  const isNotReady = status === 'pending' || status === 'review'
  // A driver goes back to the onboarding form where they left it. A store's link only authorizes
  // the account again, so what is missing is completed by its owner on Stripe.
  const isDriver = ownerType === 'driver'
  const canContinue = isNotReady && isDriver

  const closeAlert = () => setAlertState({ open: false, content: [] })

  const onOpenStripe = async () => {
    setBlockedUrl(null)
    const { error, result } = await handleOpenStripe()
    if (error) {
      if (result?.length) setAlertState({ open: true, content: result })
      return
    }
    if (!result.opened) setBlockedUrl(result.url)
  }

  // For an administrator to send the driver, who fills the form in on their own
  const onCopyLink = async () => {
    setBlockedUrl(null)
    const { error, result } = await handleGetStripeLink()
    if (error) {
      if (result?.length) setAlertState({ open: true, content: result })
      return
    }
    try {
      await navigator.clipboard.writeText(result.url)
      showToast(ToastType.Success, t('STRIPE_CONNECT_ACCOUNT_LINK_COPIED', 'Onboarding link copied'))
    } catch (err) {
      setBlockedUrl(result.url)
    }
  }

  const onDisconnect = async () => {
    setConfirmOpen(false)
    const { error, result } = await handleDisconnect()
    if (error) {
      if (result?.length) setAlertState({ open: true, content: result })
      return
    }
    showToast(ToastType.Success, t('STRIPE_CONNECT_ACCOUNT_DISCONNECTED', 'Stripe account disconnected'))
  }

  return (
    <AccountCard aria-busy={accountState.loading}>
      <AccountHeader>
        <AccountTitle>{t('STRIPE_CONNECT_ACCOUNT_TITLE', 'Stripe account')}</AccountTitle>
        {!accountState.loading && !accountState.error && (
          <AccountBadges>
            {account?.sandbox && <AccountBadge>{t('STRIPE_CONNECT_ACCOUNT_TEST_MODE', 'Test mode')}</AccountBadge>}
            {STATUS_TO_FAMILY[status]
              ? <StatusBadge family={STATUS_TO_FAMILY[status]} label={statusCopy[status]} />
              : <AccountBadge>{statusCopy[status]}</AccountBadge>}
          </AccountBadges>
        )}
      </AccountHeader>

      {accountState.loading && (
        <>
          <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
          <AccountId aria-hidden='true'><Skeleton size='40%' /></AccountId>
          <AccountChecks aria-hidden='true'>
            {['charges', 'payouts', 'details'].map(key => (
              <AccountCheck key={key}><Skeleton size='var(--od-space-16)' /></AccountCheck>
            ))}
          </AccountChecks>
        </>
      )}

      {!accountState.loading && accountState.error && (
        <AccountError role='alert'>{accountState.error.join(' ')}</AccountError>
      )}

      {!accountState.loading && !accountState.error && (
        <>
          {account
            ? (
              <>
                <AccountId>{account.account_id}</AccountId>
                <AccountChecks>
                  {checks.map(check => (
                    <AccountCheck key={check.key} $ok={check.ok}>
                      {check.ok ? <CircleCheck aria-hidden='true' /> : <CircleMinus aria-hidden='true' />}
                      <span>{check.label}</span>
                    </AccountCheck>
                  ))}
                </AccountChecks>
                {needsInformation && (
                  <InlineNotice tone='info'>
                    {t('STRIPE_CONNECT_ACCOUNT_REQUIREMENTS', 'Stripe is asking this account for more information.')}
                  </InlineNotice>
                )}
                {isNotReady && !canContinue && (
                  <InlineNotice tone='info'>
                    {t('STRIPE_CONNECT_ACCOUNT_FINISH_ON_STRIPE', 'This account cannot receive payments yet. Its owner completes it from their own Stripe dashboard.')}
                  </InlineNotice>
                )}
              </>
              )
            : (
              <AccountHelp>
                {t('STRIPE_CONNECT_ACCOUNT_EMPTY', 'No Stripe account is connected. Its share of each order waits until one is.')}
                {isDriver && ` ${t('STRIPE_CONNECT_ACCOUNT_DRIVER_HELP', 'The driver can also connect it from the Driver App.')}`}
              </AccountHelp>
              )}

          {blockedUrl && (
            <InlineNotice tone='info'>
              {!isDriver && `${t('STRIPE_CONNECT_ACCOUNT_BLOCKED', 'Your browser blocked the Stripe window.')} `}
              <a href={blockedUrl} target='_blank' rel='noopener noreferrer'>
                {t('STRIPE_CONNECT_ACCOUNT_OPEN', 'Open Stripe')}
              </a>
            </InlineNotice>
          )}

          <AccountActions>
            {(status === 'none' || canContinue) && (
              <Button variant='primary' disabled={actionState.loading} onClick={onOpenStripe}>
                {status !== 'none'
                  ? t('STRIPE_CONNECT_ACCOUNT_CONTINUE', 'Continue in Stripe')
                  : isDriver
                    ? t('STRIPE_CONNECT_ACCOUNT_ONBOARD', 'Start onboarding')
                    : t('STRIPE_CONNECT_ACCOUNT_CONNECT', 'Connect with Stripe')}
              </Button>
            )}
            {isDriver && status !== 'ready' && (
              <Button disabled={actionState.loading} onClick={onCopyLink}>
                {t('STRIPE_CONNECT_ACCOUNT_COPY_LINK', 'Copy onboarding link')}
              </Button>
            )}
            {account && handleDisconnect && (
              <Button disabled={actionState.loading} onClick={() => setConfirmOpen(true)}>
                {t('STRIPE_CONNECT_ACCOUNT_DISCONNECT', 'Disconnect')}
              </Button>
            )}
          </AccountActions>
        </>
      )}

      <Dialog
        open={alertState.open}
        size='sm'
        role='alertdialog'
        scrimDismissible={false}
        title={t('STRIPE_CONNECT_ACCOUNT_TITLE', 'Stripe account')}
        closeLabel={t('CLOSE', 'Close')}
        description={alertMessages.length > 0 && alertMessages.map((message, index) => (
          <p key={index}>{translateApiMessage(t, message, message, getApiMessageDefault(message))}</p>
        ))}
        onOpenChange={next => { if (!next) closeAlert() }}
        footer={<Button variant='primary' onClick={closeAlert}>{t('ACCEPT', 'Accept')}</Button>}
      />
      <Dialog
        size='lg'
        title={t('STRIPE_CONNECT_ACCOUNT_TITLE', 'Stripe account')}
        closeLabel={t('CLOSE', 'Close')}
        description={t('STRIPE_CONNECT_ACCOUNT_DISCONNECT_CONFIRM', 'Disconnect this Stripe account? Its share of new orders will wait until an account is connected again.')}
        open={confirmOpen}
        role='alertdialog'
        scrimDismissible={false}
        initialFocus={cancelRef}
        onOpenChange={next => { if (!next) setConfirmOpen(false) }}
        footer={(
          <>
            <Button ref={cancelRef} onClick={() => setConfirmOpen(false)}>{t('CANCEL', 'Cancel')}</Button>
            <Button variant='danger' onClick={onDisconnect}>{t('ACCEPT', 'Accept')}</Button>
          </>
        )}
      />
    </AccountCard>
  )
}

export const StripeConnectAccount = (props) => (
  <StripeConnectAccountController
    {...props}
    UIComponent={StripeConnectAccountUI}
  />
)
