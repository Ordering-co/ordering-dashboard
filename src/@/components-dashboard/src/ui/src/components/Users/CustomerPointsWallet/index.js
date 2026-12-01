import React, { useEffect, useState } from 'react'
import { AlertDialog, Button, Skeleton, TextArea, TextField } from '../../Shared/Product'
import { useLocation } from 'react-router-dom'
import { useLanguage, UserWallet as UserWalletController } from '../../../../../index'
import { useTheme } from 'styled-components'
import { CustomerWalletEvents } from '../CustomerWalletEvents'
import { addQueryToUrl } from '../../../utils'

import {
  Container,
  PointsWalletContainer,
  PointsWrapper,
  Tabs,
  Tab,
  LoyaltyLevel,
  LoyaltyLevelContent,

  SectionContainer,
  FormController
} from './styles'

const CustomerPointsWalletUI = (props) => {
  const {
    walletState,
    user,

    handleChangeInput,
    actionState,
    addWalletState,
    reduceWalletState,
    handleAddWalletMoney,
    handleReduceWalletMoney
  } = props

  const query = new URLSearchParams(useLocation().search)
  const [, t] = useLanguage()
  const theme = useTheme()

  const [showOption, setShowOption] = useState('points_wallet')
  const [alertState, setAlertState] = useState({ open: false, content: [] })

  const handleTabClick = (tab, isInitialRender) => {
    setShowOption(tab)
    if (!isInitialRender) {
      addQueryToUrl({ tab })
    }
  }

  useEffect(() => {
    const tab = query.get('tab')
    if (tab) {
      handleTabClick(tab, true)
    } else {
      handleTabClick(showOption)
    }
  }, [])

  const onAddWalletMoney = () => {
    if (!addWalletState?.amount) {
      setAlertState({
        open: true,
        content: [t('VALIDATION_ERROR_REQUIRED', 'The amount is required').replace('_attribute_', t('AMOUNT', 'Amount'))]
      })
      return
    }
    handleAddWalletMoney()
  }

  const onReduceWalletMoney = () => {
    if (!reduceWalletState?.amount) {
      setAlertState({
        open: true,
        content: [t('VALIDATION_ERROR_REQUIRED', 'The amount is required').replace('_attribute_', t('AMOUNT', 'Amount'))]
      })
      return
    }
    handleReduceWalletMoney()
  }

  useEffect(() => {
    if (actionState.loading || !actionState.error) return
    setAlertState({
      open: true,
      content: actionState.error
    })
  }, [actionState])

  return (
    <Container>
      <h1>{t('POINTS_WALLET', 'Points wallet')}</h1>
      <Tabs>
        <Tab
          as='button'
          type='button'
          aria-pressed={showOption === 'points_wallet'}
          active={showOption === 'points_wallet'}
          onClick={() => handleTabClick('points_wallet')}
        >
          {t('POINTS_WALLET', 'Points wallet')}
        </Tab>
        <Tab
          as='button'
          type='button'
          aria-pressed={showOption === 'history'}
          active={showOption === 'history'}
          onClick={() => handleTabClick('history')}
        >
          {t('TRANSACTION_HISTORY', 'Transaction history')}
        </Tab>
      </Tabs>
      {showOption === 'points_wallet' && (
        <>
          {walletState?.loading
            ? (
            <>
              <PointsWalletContainer>
                <PointsWrapper>
                  <h2><Skeleton size='40%' block='var(--od-space-5)' /></h2>
                  <p><Skeleton size='var(--od-x-control-height)' block='var(--od-x-icon)' /></p>
                </PointsWrapper>
                <LoyaltyLevel>
                  <h2><Skeleton size='40%' block='var(--od-space-5)' /></h2>
                  <LoyaltyLevelContent>
                    <Skeleton block='calc(4 * var(--od-x-control-height-lg))' />
                    <h3><Skeleton size='60%' block='var(--od-space-6)' /></h3>
                  </LoyaltyLevelContent>
                </LoyaltyLevel>
              </PointsWalletContainer>
            </>
              )
            : (
            <>
              <PointsWalletContainer>
                <PointsWrapper>
                  <h2>{walletState.wallet?.balance || 0}</h2>
                  <p>{t('POINTS', 'Points')}</p>
                </PointsWrapper>
                {user?.loyalty_level && (
                  <LoyaltyLevel>
                    <h2>{t('LEVEL', 'Level')}</h2>
                    <LoyaltyLevelContent>
                      <img src={user?.loyalty_level?.image ?? theme.images.general.level} alt='' />
                      <h3>{user?.loyalty_level?.name}</h3>
                    </LoyaltyLevelContent>
                  </LoyaltyLevel>
                )}

                <SectionContainer>
                  <p>{t('ADD_WALLET_MONEY', 'Add wallet money')}</p>
                  <FormController>
                    <TextField
                      label={t('INDICATE_THE_AMOUNT_TO_ADD', 'Indicate the amount to add')}
                      type='number'
                      name='amount'
                      placeholder={t('POINTS', 'Points')}
                      onKeyPress={(e) => {
                        if (!/^[0-9.]$/.test(e.key)) {
                          e.preventDefault()
                        }
                      }}
                      value={addWalletState?.amount || ''}
                      onChange={(_, event) => handleChangeInput(event, true)}
                    />
                  </FormController>
                  <FormController>
                    <TextArea
                      label={t('COMMENT', 'Comment')}
                      name='description'
                      rows={3}
                      value={addWalletState?.description || ''}
                      onChange={(_, event) => handleChangeInput(event, true)}
                      placeholder={t('WRITE_SHORT_COMMENT', 'Write a short comment')}
                    />
                  </FormController>
                  <Button
                    variant='primary'
                    onClick={() => onAddWalletMoney()}
                    disabled={actionState.loading || Object.keys(addWalletState).length === 0}
                  >
                    {t('ADD', 'Add')}
                  </Button>
                </SectionContainer>
                <SectionContainer>
                  <p>{t('REDUCE_WALLET_MONEY', 'Reduce wallet money')}</p>
                  <FormController>
                    <TextField
                      label={t('INDICATE_THE_AMOUNT_TO_REDUCE', 'Indicate the amount to reduce')}
                      type='number'
                      name='amount'
                      placeholder={t('POINTS', 'Points')}
                      value={reduceWalletState?.amount || ''}
                      onChange={(_, event) => handleChangeInput(event, false)}
                      onKeyPress={(e) => {
                        if (!/^[0-9.]$/.test(e.key)) {
                          e.preventDefault()
                        }
                      }}
                    />
                  </FormController>
                  <FormController>
                    <TextArea
                      label={t('COMMENT', 'Comment')}
                      rows={3}
                      name='description'
                      value={reduceWalletState?.description || ''}
                      onChange={(_, event) => handleChangeInput(event, false)}
                      placeholder={t('WRITE_SHORT_COMMENT', 'Write a short comment')}
                    />
                  </FormController>
                  <Button
                    variant='secondary'
                    onClick={() => onReduceWalletMoney()}
                    disabled={actionState.loading || Object.keys(reduceWalletState).length === 0}
                  >
                    {t('REDUCE', 'Reduce')}
                  </Button>
                </SectionContainer>
              </PointsWalletContainer>
            </>
              )}
        </>
      )}
      {showOption === 'history' && (
        <CustomerWalletEvents {...props} />
      )}
      <AlertDialog
        title={t('LOGIN')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT')}
        open={alertState.open}
        onClose={() => setAlertState({ open: false, content: [] })}
      />
    </Container>
  )
}

export const CustomerPointsWallet = (props) => {
  const customerPointsWalletProps = {
    ...props,
    walletType: 'credit_point',
    UIComponent: CustomerPointsWalletUI
  }
  return <UserWalletController {...customerPointsWalletProps} />
}
