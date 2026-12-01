import React, { useEffect, useRef, useState } from 'react'
import { Skeleton } from '../../../Shared/Product/Feedback'
import {
  useLanguage,
  useToast,
  ToastType
} from '~components'
import { BillingPaymentOptionStripe as PaymentOptionStripeController } from '../../../../../../components/BillingPaymentOptionStripe'
import { ConfirmDialog } from '../../../Shared/Product/Dialog'
import { PaymentCard } from './PaymentCard'
import { ElementsForm } from './ElementsForm'

import {
  OptionStripeContainer,
  BlockLoading,
  ErrorMessage
} from './styles'

const PaymentOptionStripeUI = (props) => {
  const {
    publicKey,
    requirements,
    cardsList,
    cardDefaultState,
    cardSelected,
    deleteCard,
    handleCardClick,
    handleNewCard
  } = props

  const [, { showToast }] = useToast()
  const [, t] = useLanguage()

  const [cardToDelete, setCardToDelete] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const deletingRef = useRef(false)

  const handleDeleteCard = async () => {
    if (deletingRef.current || !cardToDelete) return
    deletingRef.current = true
    setIsDeleting(true)
    try {
      await deleteCard(cardToDelete)
    } finally {
      setCardToDelete(null)
      setIsDeleting(false)
      deletingRef.current = false
    }
  }

  useEffect(() => {
    if (cardsList?.error || cardDefaultState?.error) {
      showToast(ToastType.Error, cardsList?.error || cardDefaultState?.error)
    }
    if (!cardDefaultState?.error && cardDefaultState?.result) {
      showToast(
        ToastType.Success,
        t('CARD_SELECTED_SUCCESSFULLY', 'Card Selected Successfully')
      )
    }
  }, [cardsList, cardDefaultState])

  return (
    <OptionStripeContainer aria-busy={cardsList.loading}>
      {cardsList.loading &&
        [...Array(2).keys()].map((i) => (
          <BlockLoading key={i}>
            <Skeleton block='var(--od-touch-target-minimum)' shape='box' />
          </BlockLoading>
        ))}

      {!cardsList.loading && (
        <>
          {publicKey
            ? (
            <>
              <a className='Link' target='_blank' rel='noopener'>
                <span className='Text'>
                  Powered by{' '}
                  <svg
                    focusable='false'
                    width='33'
                    height='15'
                    role='img'
                    aria-labelledby='stripe-title'
                  >
                    <title id='stripe-title'>Stripe</title>
                    <g fillRule='evenodd'>
                      <path d='M32.956 7.925c0-2.313-1.12-4.138-3.261-4.138-2.15 0-3.451 1.825-3.451 4.12 0 2.719 1.535 4.092 3.74 4.092 1.075 0 1.888-.244 2.502-.587V9.605c-.614.307-1.319.497-2.213.497-.876 0-1.653-.307-1.753-1.373h4.418c0-.118.018-.588.018-.804zm-4.463-.859c0-1.02.624-1.445 1.193-1.445.55 0 1.138.424 1.138 1.445h-2.33zM22.756 3.787c-.885 0-1.454.415-1.77.704l-.118-.56H18.88v10.535l2.259-.48.009-2.556c.325.235.804.57 1.6.57 1.616 0 3.089-1.302 3.089-4.166-.01-2.62-1.5-4.047-3.08-4.047zm-.542 6.225c-.533 0-.85-.19-1.066-.425l-.009-3.352c.235-.262.56-.443 1.075-.443.822 0 1.391.922 1.391 2.105 0 1.211-.56 2.115-1.39 2.115zM18.04 2.766V.932l-2.268.479v1.843zM15.772 3.94h2.268v7.905h-2.268zM13.342 4.609l-.144-.669h-1.952v7.906h2.259V6.488c.533-.696 1.436-.57 1.716-.47V3.94c-.289-.108-1.346-.307-1.879.669zM8.825 1.98l-2.205.47-.009 7.236c0 1.337 1.003 2.322 2.34 2.322.741 0 1.283-.135 1.581-.298V9.876c-.289.117-1.716.533-1.716-.804V5.865h1.716V3.94H8.816l.009-1.96zM2.718 6.235c0-.352.289-.488.767-.488.687 0 1.554.208 2.241.578V4.202a5.958 5.958 0 0 0-2.24-.415c-1.835 0-3.054.957-3.054 2.557 0 2.493 3.433 2.096 3.433 3.17 0 .416-.361.552-.867.552-.75 0-1.708-.307-2.467-.723v2.15c.84.362 1.69.515 2.467.515 1.879 0 3.17-.93 3.17-2.548-.008-2.692-3.45-2.213-3.45-3.225z'></path>
                    </g>
                  </svg>
                </span>
              </a>
              <ElementsForm
                publicKey={publicKey}
                requirements={requirements}
                onNewCard={handleNewCard}
              />
            </>
              )
            : (
                <ErrorMessage>{t('PUBLIC_KEY_ERROR', 'Public key error')}</ErrorMessage>
              )}
        </>
      )}

      {cardsList.cards?.length > 0 &&
        cardsList?.cards?.map((card, i) => (
          <PaymentCard
            {...props}
            key={i}
            card={card}
            isLoading={cardDefaultState?.loading}
            cardsLength={cardsList.cards?.length}
            cardSelected={cardSelected}
            handleCardClick={handleCardClick}
            handleDeleteCard={() => setCardToDelete(card)}
          />
        ))
      }

      <ConfirmDialog
        open={!!cardToDelete}
        title={t('CARD', 'Card')}
        closeLabel={t('CLOSE', 'Close')}
        cancelLabel={t('CANCEL', 'Cancel')}
        confirmLabel={t('ACCEPT', 'Accept')}
        size='sm'
        tone='danger'
        busy={isDeleting}
        scrimDismissible={false}
        onCancel={() => setCardToDelete(null)}
        onConfirm={handleDeleteCard}
      >
        {t('DELETE_CARD_QUESTION', 'Are you sure you want to delete?')}
      </ConfirmDialog>
    </OptionStripeContainer>
  )
}

export const PaymentOptionStripe = (props) => {
  const paymentOptionStripeProps = {
    ...props,
    UIComponent: PaymentOptionStripeUI
  }
  return <PaymentOptionStripeController {...paymentOptionStripeProps} />
}
