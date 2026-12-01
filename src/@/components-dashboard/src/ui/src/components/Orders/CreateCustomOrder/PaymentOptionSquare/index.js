import React from 'react'
import { PaymentOptionSquare as PaymentOptionSquareController, useLanguage } from '../../../../../../index'
import { SpinnerLoader } from '../../../Shared'
import { AlertDialog, Button, Skeleton, Tabs } from '../../../Shared/Product'
import { Container, Loading, Spinner, PaymentSquareContainer } from './styles'

const PaymentOptionSquareUI = (props) => {
  const {
    paymentMethods,
    methodSelected,
    handleChangeMethodSelected,
    isLoading,
    isLoadingMethod,
    alertState,
    setAlertState,
    isLoadingPlace
  } = props

  const [, t] = useLanguage()

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const loadingRows = (
    <Loading aria-busy='true'>
      <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
      {[...Array(3).keys()].map(i => (
        <Skeleton key={i} block='var(--od-space-7)' />
      ))}
    </Loading>
  )

  return (
    <PaymentSquareContainer>
      {isLoading && loadingRows}
      {!isLoading && (
        <>
          <Tabs
            label={t('PAYMENT_METHODS', 'Payment methods')}
            value={methodSelected ?? ''}
            onValueChange={handleChangeMethodSelected}
            items={paymentMethods.map(method => ({ value: method?.value, label: method?.name }))}
          />
          {isLoadingMethod && methodSelected && loadingRows}
          <Container isLoading={isLoadingMethod || isLoadingPlace}>
            {methodSelected === 'card_payments' && (
              <>
                <div id='card-container' />
                <Button variant='primary' size='lg' id='card-button' type='button'>
                  {t('ACCEPT', 'Accept')}
                </Button>
              </>
            )}
            {methodSelected === 'ach_bank_transfer' && (
              <Button variant='primary' size='lg' id='ach-button' type='button'>
                {t('PAY_WITH_BANK_ACCOUNT', 'Pay with Bank Account')}
              </Button>
            )}
            {methodSelected === 'gift_cards' && (
              <form>
                <div id='gift-card-container' />
                <Button id='gift-card-button' type='button' size='lg'>{t('PAY_WITH_GIFT_CARD', 'Pay with Gift Card')}</Button>
              </form>
            )}
            {isLoadingPlace && (
              <Spinner>
                <SpinnerLoader />
              </Spinner>
            )}
          </Container>
        </>
      )}
      <AlertDialog
        title={t('SQUARE_ERROR', 'Square Error')}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        content={alertState.content}
        open={alertState.open}
        onClose={() => closeAlert()}
      />
    </PaymentSquareContainer>
  )
}

export const PaymentOptionSquare = (props) => {
  const paymentPaypalProps = {
    ...props,
    UIComponent: PaymentOptionSquareUI
  }
  return (
    <PaymentOptionSquareController {...paymentPaypalProps} />
  )
}
