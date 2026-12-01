import React, { useEffect, useState } from 'react'
import {
  PaymentOptions as PaymentOptionsController,
  useLanguage,
  useOrder,
  useSession,
  useValidationFields
} from '../../../../../../index'
import { Banknote, CircleAlert, CreditCard, Wallet } from '../../../Shared/Icon'
import { AlertDialog, Dialog, Skeleton, EmptyState } from '../../../Shared/Product'

import { PaymentOptionCash } from '../PaymentOptionCash'
import { PaymentOptionStripe } from '../PaymentOptionStripe'
import { PaymentOptionPaypal } from '../PaymentOptionPaypal'
import { PaymentOptionCard } from '../PaymentOptionCard'
import { PaymentOptionSquare } from '../PaymentOptionSquare'
import { StripeElementsForm } from '../StripeElementsForm'
import { getIconCard } from '../../../../utils'

import {
  PaymentMethodsContainer,
  PaymentMethodsList,
  PayCard,
  PayCardSelected,
  CardItemContent,
  Container
} from './styles'

const stripeOptions = ['stripe', 'stripe_connect']

const cardsPaymethods = ['credomatic']

// The provider marks (Stripe, PayPal) are not product glyphs: cash, PayPal and the card methods get the nearest one of Shared/Icon
// and the name of the method under it says which is which.
const getPayIcon = (method) => {
  switch (method) {
    case 1:
      return <Banknote />
    case 3:
      return <Wallet />
    default:
      return <CreditCard />
  }
}

const paypalBtnStyle = {
  color: 'gold',
  shape: 'pill',
  label: 'paypal',
  size: 'responsive'
}

const PaymentOptionsUI = (props) => {
  const {
    cart,
    errorCash,
    isLoading,
    isDisabled,
    paymethodData,
    paymethodsList,
    setPaymethodData,
    handleOrderRedirect,
    handlePaymethodClick,
    handlePaymethodDataChange,
    isCustomerMode,
    isOpenMethod,
    onPaymentChange,
    setCreateOrder,
    onPlaceOrderClick,
    handlePlaceOrder,
    paymethods,
    setCardList,
    requiredFields,
    openUserModal,
    paymethodClicked,
    setPaymethodClicked
  } = props
  const [, t] = useLanguage()
  const [{ token, user }] = useSession()
  const [{ options }] = useOrder()
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [validationFields] = useValidationFields()
  const paymethodSelected = props.paySelected || props.paymethodSelected

  const methodsPay = ['google_pay', 'apple_pay']

  const stripeDirectMethods = methodsPay

  const includeCustomPaymethods = ['cash', 'card_delivery']

  const list = paymethodsList ? paymethodsList?.paymethods : paymethods?.map(pay => pay.paymethod)

  const popupMethods = ['stripe', 'stripe_connect', 'paypal', 'square', 'google_pay', 'apple_pay']

  const supportedMethods = list?.filter(p => includeCustomPaymethods.includes(p.gateway))

  const paymethodsFieldRequired = ['paypal', 'apple_pay', 'global_apple_pay']

  const handlePaymentMethodClick = (paymethod) => {
    if (paymethodsFieldRequired.includes(paymethod?.gateway) &&
      options.type === 1 &&
      validationFields?.fields?.checkout?.driver_tip?.enabled &&
      validationFields?.fields?.checkout?.driver_tip?.required &&
      (Number(cart?.driver_tip) <= 0)
    ) {
      setAlertState({
        open: true,
        content: [t('DRIVER_TIPS_REQUIRED', 'Driver tips is required, please select a driver tip before select this paymethod')]
      })
      return
    }
    if (paymethodsFieldRequired.includes(paymethod?.gateway) && requiredFields.length > 0) {
      openUserModal && openUserModal(true)
      setPaymethodClicked({
        confirmed: false,
        paymethod
      })
      return
    }

    if (cart?.balance > 0 || user?.guest_id) {
      const isPopupMethod = popupMethods.includes(paymethod?.gateway)
      handlePaymethodClick(paymethod, isPopupMethod)
      return
    }

    setAlertState({
      open: true,
      content: [t('CART_BALANCE_ZERO', 'Sorry, the amount to pay is equal to zero and it is not necessary to select a payment method')]
    })
  }

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  useEffect(() => {
    if (supportedMethods?.length === 1 && !paymethodSelected && !popupMethods.includes(supportedMethods[0]?.gateway)) {
      handlePaymethodClick && handlePaymethodClick(supportedMethods[0])
    }
  }, [supportedMethods])

  useEffect(() => {
    if (paymethodSelected?.gateway !== 'cash' && errorCash) {
      props.setErrorCash(false)
    }
  }, [paymethodSelected])

  useEffect(() => {
    if (props.paySelected && props.paySelected?.data) {
      setPaymethodData(props.paySelected?.data)
      const isRequiredModal = ['paypal']
      if (isRequiredModal.includes(paymethodSelected?.gateway)) {
        handlePaymentMethodClick(null)
      }
    }
  }, [props.paySelected])

  useEffect(() => {
    if (methodsPay.includes(paymethodSelected?.gateway) && paymethodData?.id && paymethodSelected?.data?.card) {
      handlePlaceOrder()
    }
  }, [JSON.stringify(paymethodData), paymethodSelected])

  useEffect(() => {
    if (paymethodClicked?.confirmed) {
      handlePaymethodClick(paymethodClicked?.paymethod)
    }
  }, [paymethodClicked?.confirmed])

  return (
    <>
      <PaymentMethodsContainer>
        <PaymentMethodsList className='payments-list' aria-busy={(paymethodsList.loading || isLoading) || undefined}>
          {!(paymethodsList.loading || isLoading) &&
            supportedMethods.length > 0 && (
            supportedMethods.sort((a, b) => a.id - b.id).map(paymethod => (
              <React.Fragment key={paymethod.id}>
                {
                  ((!isCustomerMode && paymethod.gateway) || (isCustomerMode && (paymethod.gateway === 'card_delivery' || paymethod.gateway === 'cash'))) && (
                    <PayCard
                      as='button'
                      type='button'
                      isDisabled={isDisabled}
                      disabled={isDisabled}
                      aria-pressed={(paymethodSelected?.id || isOpenMethod?.paymethod?.id) === paymethod.id}
                      className={`${(paymethodSelected?.id || isOpenMethod?.paymethod?.id) === paymethod.id ? 'active' : ''}`}
                      onClick={() => handlePaymentMethodClick(paymethod)}
                    >
                      <span className='brand' aria-hidden='true'>
                        {getPayIcon(paymethod.id)}
                      </span>
                      <span className='name'>
                        {t(paymethod.gateway.toUpperCase(), paymethod.name)}
                      </span>
                    </PayCard>
                  )
                }
              </React.Fragment>
            ))
          )}

          {(paymethodsList.loading || isLoading) && (
            <>
              <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
              {[...Array(5).keys()].map(i => (
                <PayCard key={i} isSkeleton>
                  <Skeleton size='calc(var(--od-space-8) + var(--od-space-2))' block='var(--od-space-8)' shape='box' />
                </PayCard>
              ))}
            </>
          )}

          {paymethodsList.error && paymethodsList.error.length > 0 && (
            <EmptyState icon={CircleAlert} tone='error' title={paymethodsList?.error[0]?.message || paymethodsList?.error[0]} />
          )}

          {!(paymethodsList.loading || isLoading) &&
            !paymethodsList.error &&
            (!paymethodsList?.paymethods || supportedMethods.length === 0) &&
            (
              <p>{t('NO_PAYMENT_METHODS', 'No payment methods!')}</p>
            )}
        </PaymentMethodsList>

        {paymethodSelected?.gateway === 'cash' && (
          <PaymentOptionCash
            data={paymethodSelected?.data}
            orderTotal={cart?.balance ?? cart?.total}
            defaultValue={paymethodSelected?.data?.cash}
            onChangeData={handlePaymethodDataChange}
            setErrorCash={props.setErrorCash}
          />
        )}
        {(isOpenMethod?.paymethod?.gateway === 'stripe' || paymethodSelected?.gateway === 'stripe') && (
          <PaymentOptionStripe
            setCardList={setCardList}
            paymethod={isOpenMethod?.paymethod}
            businessId={props.businessId}
            publicKey={isOpenMethod?.paymethod?.credentials?.publishable}
            onPaymentChange={onPaymentChange}
            payType={isOpenMethod?.paymethod?.name}
            onSelectCard={handlePaymethodDataChange}
            onCancel={() => handlePaymethodClick(null)}
            paymethodSelected={paymethodSelected?.data?.id}
            handlePaymentMethodClick={handlePaymentMethodClick}
          />
        )}

        {(cardsPaymethods.includes(isOpenMethod?.paymethod?.gateway) || cardsPaymethods.includes(paymethodSelected?.gateway)) && (
          <PaymentOptionCard
            setCardList={setCardList}
            paymethod={isOpenMethod?.paymethod}
            businessId={props.businessId}
            publicKey={isOpenMethod?.paymethod?.credentials?.publishable}
            gateway={isOpenMethod?.paymethod?.gateway || paymethodSelected?.gateway}
            onPaymentChange={onPaymentChange}
            payType={isOpenMethod?.paymethod?.name}
            onSelectCard={handlePaymethodDataChange}
            onCancel={() => handlePaymethodClick(null)}
            paymethodSelected={paymethodSelected?.data?.id}
            handlePaymentMethodClick={handlePaymentMethodClick}
          />
        )}

        {stripeOptions.includes(paymethodSelected?.gateway) && paymethodData?.card && !isCustomerMode && paymethodSelected?.gateway !== 'stripe' && (
          <PayCardSelected>
            <CardItemContent>
              <span className='checks' aria-hidden='true' data-active='' />
              <span className='brand'>
                <img src={getIconCard(paymethodData?.card?.brand)} alt={paymethodData?.card?.brand} />
              </span>
              <span>
                XXXX-XXXX-XXXX-{paymethodData?.card?.last4}
              </span>
            </CardItemContent>
          </PayCardSelected>
        )}

        {/* Paypal */}
        {isOpenMethod?.paymethod?.gateway === 'paypal' && !paymethodData.id && (
          <Dialog
            size='sm'
            open={isOpenMethod?.paymethod?.gateway === 'paypal' && !paymethodData.id}
            onOpenChange={(next) => { if (!next) handlePaymethodClick(null) }}
            scrimDismissible={false}
            title={t('PAY_WITH_PAYPAL', 'Pay with PayPal')}
            closeLabel={t('CLOSE', 'Close')}
          >
            {isOpenMethod?.paymethod?.gateway === 'paypal' && (
              <PaymentOptionPaypal
                clientId={isOpenMethod?.paymethod?.credentials?.client_id}
                body={{
                  paymethod_id: isOpenMethod?.paymethod?.id,
                  amount: cart?.balance ?? cart.total,
                  delivery_zone_id: cart.delivery_zone_id,
                  cartUuid: cart.uuid
                }}
                btnStyle={paypalBtnStyle}
                noAuthMessage={
                  !token
                    ? t('NEED_LOGIN_TO_USE', 'Sorry, you need to login to use this method')
                    : null
                }
                handlerChangePaypal={(uuid) => handleOrderRedirect && handleOrderRedirect(uuid)}
              />
            )}
          </Dialog>
        )}

        {/* Stripe Connect */}
        {isOpenMethod?.paymethod?.gateway === 'stripe_connect' && !paymethodData.id && (
          <Dialog
            size='sm'
            title={t('SELECT_A_CARD', 'Select a card')}
            closeLabel={t('CLOSE', 'Close')}
            open={isOpenMethod?.paymethod?.gateway === 'stripe_connect' && !paymethodData.id}
            onOpenChange={(next) => { if (!next) handlePaymethodClick(null) }}
          >
            {isOpenMethod?.paymethod?.gateway === 'stripe_connect' && (
              <PaymentOptionStripe
                paymethod={isOpenMethod?.paymethod}
                businessId={props.businessId}
                publicKey={isOpenMethod?.paymethod?.credentials?.stripe?.publishable}
                clientSecret={isOpenMethod?.paymethod?.credentials?.publishable}
                payType={paymethodsList?.name}
                onSelectCard={handlePaymethodDataChange}
                onCancel={() => handlePaymethodClick(null)}
                paymethodSelected={paymethodSelected}
              />
            )}
          </Dialog>
        )}

        {/* Stripe direct, Google pay, Apple pay */}
        {stripeDirectMethods?.includes(isOpenMethod?.paymethod?.gateway) && !paymethodData.id && (
          <Dialog
            size='sm'
            scrimDismissible={false}
            title={t('ADD_CARD', 'Add card')}
            closeLabel={t('CLOSE', 'Close')}
            open={stripeDirectMethods?.includes(isOpenMethod?.paymethod?.gateway) && !paymethodData.id}
            onOpenChange={(next) => { if (!next) handlePaymethodClick(null) }}
          >
            {!isOpenMethod?.paymethod?.credentials?.publishable &&
              <Container>
                <p>{t('ADD_PUBLISHABLE_KEY', 'Please add a publishable key')}</p>
              </Container>}
            {isOpenMethod?.paymethod?.credentials?.publishable && stripeDirectMethods?.includes(isOpenMethod?.paymethod?.gateway) && (
              <StripeElementsForm
                methodsPay={methodsPay}
                paymethod={isOpenMethod?.paymethod?.gateway}
                businessId={props.businessId}
                cart={cart}
                publicKey={isOpenMethod?.paymethod?.credentials?.publishable || isOpenMethod?.paymethod?.credentials?.publishable_key}
                handleSource={handlePaymethodDataChange}
                onCancel={() => handlePaymethodClick(null)}
                handlePlaceOrder={handlePlaceOrder}
              />
            )}
          </Dialog>
        )}

        {isOpenMethod?.paymethod?.gateway === 'square' && !paymethodData.token && (
          <Dialog
            size='md'
            scrimDismissible={false}
            title={t('SQUARE', 'Square')}
            closeLabel={t('CLOSE', 'Close')}
            open={isOpenMethod?.paymethod?.gateway === 'square' && !paymethodData.token}
            onOpenChange={(next) => { if (!next) handlePaymethodClick(null) }}
          >
            <PaymentOptionSquare
              businessId={props.businessId}
              cartTotal={cart?.total}
              data={isOpenMethod?.paymethod?.credentials}
              body={{
                paymethod_id: isOpenMethod?.paymethod?.id,
                amount: cart.total,
                delivery_zone_id: cart.delivery_zone_id,
                cartUuid: cart.uuid
              }}
              onPlaceOrderClick={onPlaceOrderClick}
              setCreateOrder={setCreateOrder}
            />
          </Dialog>
        )}
        <AlertDialog
          title={t('PAYMENT_METHODS', 'Payment methods')}
          closeLabel={t('CLOSE', 'Close')}
          confirmLabel={t('ACCEPT', 'Accept')}
          content={alertState.content}
          open={alertState.open}
          onClose={() => closeAlert()}
        />
      </PaymentMethodsContainer>
    </>
  )
}

export const PaymentOptions = (props) => {
  const paymentOptions = {
    ...props,
    UIComponent: PaymentOptionsUI
  }
  return (
    <PaymentOptionsController {...paymentOptions} />
  )
}
