import React from 'react'
import { PaymentOptionPaypal as PaymentPaypalController, useConfig, useLanguage } from '../../../../../../index'
import { Skeleton } from '../../../Shared/Product'
import { Container, Loading } from './styles'

const PaymentOptionPaypalUI = (props) => {
  const {
    isSdkReady,
    PaypalButton,
    noAuthMessage,
    paypalButtonProps
  } = props
  const [, t] = useLanguage()

  return (
    <>
      <Container>
        {noAuthMessage
          ? (
          <p>{noAuthMessage}</p>
            )
          : (
              isSdkReady
                ? (
                    PaypalButton && <PaypalButton {...paypalButtonProps} />
                  )
                : (
            <Loading aria-busy='true'>
              <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
              {[...Array(3).keys()].map(i => (
                <Skeleton key={i} block='var(--od-space-7)' />
              ))}
            </Loading>
                  )
            )}
      </Container>
    </>
  )
}

export const PaymentOptionPaypal = (props) => {
  const [{ configs }] = useConfig()
  const paymentPaypalProps = {
    ...props,
    UIComponent: PaymentOptionPaypalUI,
    currency: configs?.stripe_currency?.value
  }
  return (
    <PaymentPaypalController {...paymentPaypalProps} />
  )
}
