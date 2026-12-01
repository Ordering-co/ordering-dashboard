import React, { useState, useEffect } from 'react'
import {
  PaymentOptionWallet as PaymentOptionWalletController,
  useLanguage,
  useUtils,
  useConfig
} from '../../../../../../index'
import { AlertDialog, Checkbox, Skeleton } from '../../../Shared/Product'

import {
  Container,
  SectionLeft,
  SectionWrapper,
  SectionLeftText,
  Wallets,
  Points
} from './styles'

const PaymentOptionWalletUI = (props) => {
  const {
    cart,
    errorState,
    setErrorState,
    selectWallet,
    walletsState,
    businessConfigs,
    deletetWalletSelected
  } = props

  const [, t] = useLanguage()
  const [{ configs }] = useConfig()
  const [{ parsePrice }] = useUtils()

  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [checkedState, setCheckedState] = useState(
    new Array(walletsState.result?.length).fill(false)
  )

  const isWalletCashEnabled = configs?.wallet_cash_enabled?.value === '1'
  const isWalletPointsEnabled = configs?.wallet_credit_point_enabled?.value === '1'

  const isBusinessWalletCashEnabled = businessConfigs.find(config => config.key === 'wallet_cash_enabled')?.value === '1'
  const isBusinessWalletPointsEnabled = businessConfigs.find(config => config.key === 'wallet_credit_point_enabled')?.value === '1'

  const walletName = {
    cash: {
      name: t('PAY_WITH_CASH_WALLET_TEXT', 'Pay with cash wallet'),
      isActive: isWalletCashEnabled && isBusinessWalletCashEnabled
    },
    credit_point: {
      name: t('PAY_WITH_CREDITS_POINTS_WALLET', 'Pay with Credit Points Wallet'),
      isActive: isWalletPointsEnabled && isBusinessWalletPointsEnabled
    }
  }

  const closeAlert = () => {
    setAlertState({ open: false, content: [] })
    setErrorState(null)
  }

  const handleOnChange = (position, wallet) => {
    const updatedCheckedState = checkedState.map((item, index) =>
      index === position ? !item : item
    )

    if (!checkedState[position]) {
      selectWallet(wallet)
    } else {
      deletetWalletSelected(wallet)
    }

    setCheckedState(updatedCheckedState)
  }

  useEffect(() => {
    if (!walletsState.loading) {
      setCheckedState(
        walletsState?.result?.map(wallet => {
          return !!cart?.wallets?.find(w => w.id === wallet.id)
        })
      )
    }
  }, [walletsState.result?.length])

  useEffect(() => {
    if (errorState) {
      setAlertState({ open: true, content: errorState })
    }
  }, [errorState])

  return (
    <Wallets>
      {!walletsState.loading &&
        !walletsState.error &&
        walletsState.result?.length > 0 &&
        (
          <>
            {walletsState.result?.map((wallet, idx) => {
              if (!(wallet.valid && wallet.balance > 0 && walletName[wallet.type]?.isActive)) return null
              const isDisabled = (cart?.balance === 0 && !checkedState[idx]) || wallet.balance === 0
              return (
                <Container
                  key={wallet.id}
                  isBottomBorder={idx === walletsState.result?.length - 1}
                >
                  <SectionLeft>
                    <Checkbox
                      id={`custom-checkbox-${idx}`}
                      disabled={isDisabled}
                      checked={!!checkedState[idx]}
                      onCheckedChange={() => handleOnChange(idx, wallet)}
                    />
                    <SectionLeftText data-disabled={isDisabled ? '' : undefined}>
                      <label htmlFor={`custom-checkbox-${idx}`}>
                        {walletName[wallet.type]?.name}
                      </label>
                    </SectionLeftText>
                  </SectionLeft>
                  <div>
                    {wallet.type === 'cash' && (
                      <span>{parsePrice(wallet?.balance)}</span>
                    )}
                    {wallet.type === 'credit_point' && (
                      <span>
                        <Points>{`${wallet?.balance} ${t('POINTS', 'Points')}`}</Points> {wallet?.balance > 0 && `= ${parsePrice(wallet?.balance / wallet?.redemption_rate)}`}
                      </span>
                    )}
                  </div>
                </Container>
              )
            })}
          </>
        )}

      {walletsState?.loading && (
        <Wallets aria-busy='true'>
          <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
          {[...Array(2).keys()].map(i => (
            <SectionWrapper key={i}>
              <Skeleton block='var(--od-x-control-height-lg)' />
            </SectionWrapper>
          ))}
        </Wallets>
      )}

      <AlertDialog
        title={t('WALLET_ERROR_MESSAGES', 'Wallet')}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        content={alertState.content}
        open={alertState.open}
        onClose={() => closeAlert()}
      />
    </Wallets>
  )
}

export const PaymentOptionWallet = (props) => {
  const paymentWalletProps = {
    ...props,
    UIComponent: PaymentOptionWalletUI
  }

  return (
    <PaymentOptionWalletController {...paymentWalletProps} />
  )
}
