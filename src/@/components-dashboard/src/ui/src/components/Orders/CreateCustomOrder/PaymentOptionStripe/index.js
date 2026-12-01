import React, { useState, useEffect, useRef } from 'react'
import {
  PaymentOptionStripe as PaymentOptionStripeController,
  useSession,
  useLanguage,
  useValidationFields
} from '../../../../../../index'
import { StripeElementsForm } from '../StripeElementsForm'

import { CircleAlert, Trash2 } from '../../../Shared/Icon'
import { Button, ConfirmDialog, Dialog, IconButton, Skeleton, EmptyState } from '../../../Shared/Product'
import { getIconCard } from '../../../../utils'

import {
  OptionStripeContainer,
  WarningMessage,
  CardItem,
  CardItemContent,
  CardItemActions,
  BlockLoading,
  AddNewCard,
  CardItemActionsWrapper
} from './styles'

export const PaymentOptionStripeUI = (props) => {
  const {
    deleteCard,
    cardsList,
    handleCardClick,
    handleNewCard,
    paymethodSelected,
    cardSelected,
    gateway
  } = props
  const [{ token }] = useSession()
  const [, t] = useLanguage()
  const [validationFields] = useValidationFields()
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })

  const [addCartOpen, setAddCardOpen] = useState(false)
  const validateZipcodeCard =
    validationFields?.fields?.card?.zipcode?.enabled && validationFields?.fields?.card?.zipcode?.required

  const paymethodsWithoutSaveCards = ['credomatic']

  const _handleNewCard = (card) => {
    setAddCardOpen(false)
    handleNewCard(card)
  }

  const handleDeleteCard = (card) => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_CARD', 'Are you sure that you want to delete the card?'),
      handleOnAccept: () => {
        deleteCard(card)
        setConfirm(current => ({ ...current, open: false }))
      }
    })
  }

  useEffect(() => {
    if (!cardsList?.loading && cardsList?.cards?.length === 0 && !paymethodsWithoutSaveCards.includes(gateway)) {
      setAddCardOpen(true)
    }
  }, [cardsList?.loading])

  return (
    <OptionStripeContainer>
      {!token && <WarningMessage>{t('NEED_LOGIN_TO_USE', 'Sorry, you need to login to use this method')}</WarningMessage>}

      {token && !cardsList.loading && cardsList.cards && cardsList.cards.length === 0 && (
        <CardItem>
          <span>{t('NO_CARDS', 'No cards')}</span>
        </CardItem>
      )}

      {token && cardsList.error && cardsList.error.length > 0 && (
        <EmptyState icon={CircleAlert} tone='error' title={cardsList?.error[0]?.message || cardsList?.error[0]} />
      )}
      {token && cardsList.cards && cardsList.cards.length > 0 && (
        <>
          {cardsList?.cards?.map((card, i) =>
            <PaymentCard
              {...props}
              key={i}
              handleCardClick={() => handleCardClick(card)}
              handleDeleteCard={() => handleDeleteCard(card)}
              card={card}
              defaultSelected={i === 0}
              active={(paymethodSelected || cardSelected?.id) === card.id}
              cardSelected={cardSelected}
              paymethodSelected={paymethodSelected}
              validateZipcodeCard={validateZipcodeCard}
            />
          )}
        </>
      )}
      {token && !cardsList.loading && !paymethodsWithoutSaveCards.includes(gateway) && (
        <AddNewCard>
          <Button variant='link' onClick={() => setAddCardOpen(true)}>{t('ADD_NEW_CARD', 'Add new card')}</Button>
        </AddNewCard>
      )}
      {addCartOpen && (
        <Dialog
          scrimDismissible={false}
          title={t('ADD_NEW_CARD', 'Add new card')}
          closeLabel={t('CLOSE', 'Close')}
          size='sm'
          open={addCartOpen}
          onOpenChange={(next) => { if (!next) setAddCardOpen(false) }}
        >
          <StripeElementsForm
            businessIds={props.businessIds}
            businessId={props.businessId}
            publicKey={props.publicKey}
            toSave
            requirements={props.clientSecret}
            onCancel={() => setAddCardOpen(false)}
            onNewCard={_handleNewCard}
          />
        </Dialog>
      )}

      <ConfirmDialog
        open={confirm.open}
        title={t('CARD', 'Card')}
        confirmLabel={t('ACCEPT', 'Accept')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={() => confirm.handleOnAccept?.()}
        onCancel={() => setConfirm(current => ({ ...current, open: false }))}
      >
        {confirm.content}
      </ConfirmDialog>

      {token && cardsList.loading && (
        <div aria-busy='true'>
          <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
          {[...Array(5).keys()].map(i => (
            <BlockLoading key={i}>
              <Skeleton block='var(--od-space-7)' />
            </BlockLoading>
          ))}
        </div>
      )}
    </OptionStripeContainer>
  )
}

export const PaymentCard = (props) => {
  const {
    handleDeleteCard,
    card,
    handleCardClick,
    onSelectCard,
    active,
    cardSelected,
    validateZipcodeCard
  } = props

  const [isShowActions, setIsShowActions] = useState(false)
  const [, t] = useLanguage()
  const cardActionsRef = useRef(null)
  const actionWrapperRef = useRef(null)

  const handleClickOutside = (e) => {
    if (!isShowActions) return
    const outsideCalendar = !cardActionsRef.current?.contains(e.target)
    if (outsideCalendar) {
      setIsShowActions(false)
    }
  }

  const handleChangeDefaultCard = (e) => {
    if (actionWrapperRef.current?.contains(e.target) || (!card?.zipcode && validateZipcodeCard)) return
    handleCardClick(card)
    onSelectCard && onSelectCard({
      ...cardSelected,
      id: card.id,
      type: 'card',
      card: {
        brand: card.brand,
        last4: card.last4,
        zipcode: card.zipcode
      }
    })
  }

  useEffect(() => {
    if (!cardSelected) return
    onSelectCard && onSelectCard({
      ...cardSelected,
      id: cardSelected?.id,
      type: 'card',
      card: {
        brand: cardSelected?.card?.brand,
        last4: cardSelected?.card?.last4,
        zipcode: cardSelected?.card?.zipcode
      }
    })
  }, [cardSelected])

  useEffect(() => {
    window.addEventListener('click', handleClickOutside)
    return () => window.removeEventListener('click', handleClickOutside)
  }, [isShowActions])

  return (
    <CardItem isCursor invalid={!card?.zipcode && validateZipcodeCard}>
      <CardItemContent
        onClick={handleChangeDefaultCard}
        aria-pressed={Boolean(active)}
      >
        <span className='checks' aria-hidden='true' data-active={active ? '' : undefined} />
        <span className='brand'>
          <img src={getIconCard(card?.brand)} alt={card?.brand} />
        </span>
        <span>
          XXXX-XXXX-XXXX-{card?.last4}
        </span>
        {!card?.zipcode && validateZipcodeCard && (
          <span className='missing-zipcode'>
            ({t('MISSING_ZIPCODE', 'Missing zipcode')})
          </span>
        )}
      </CardItemContent>
      <CardItemActions>
        <CardItemActionsWrapper ref={actionWrapperRef}>
          <IconButton
            ref={cardActionsRef}
            icon={Trash2}
            label={t('DELETE_CARD', 'Delete card')}
            onClick={() => handleDeleteCard()}
          />
        </CardItemActionsWrapper>
      </CardItemActions>
    </CardItem>
  )
}

export const PaymentOptionStripe = (props) => {
  const paymentOptionStripeProps = {
    ...props,
    UIComponent: PaymentOptionStripeUI
  }
  return (
    <PaymentOptionStripeController {...paymentOptionStripeProps} />
  )
}
