import { PaymentOptionStripe, useLanguage, useSession } from '../../../../../../index'
import React, { useEffect, useState } from 'react'
import { CardFormCustom } from '../CardFormCustom'
import { PaymentOptionStripeUI } from '../PaymentOptionStripe'
import { Button, Dialog } from '../../../Shared/Product'
import { AddNewCard } from '../PaymentOptionStripe/styles'

const PaymentOptionCardUI = (props) => {
  const {
    deleteCard,
    cardsList,
    handleCardClick,
    handleNewCard,
    paymethodSelected,
    cardSelected,
    gateway,
    paymethodsWithoutSaveCards,
    onSelectCard
  } = props

  const [, t] = useLanguage()
  const [{ token }] = useSession()

  const [addCardOpen, setAddCardOpen] = useState(false)

  useEffect(() => {
    if (cardsList?.cards?.length > 0) {
      setAddCardOpen(true)
    }
  }, [cardsList?.cards])

  return (
    <>
      <PaymentOptionStripeUI
        deleteCard={deleteCard}
        cardsList={cardsList}
        handleCardClick={handleCardClick}
        handleNewCard={handleNewCard}
        paymethodSelected={paymethodSelected}
        cardSelected={cardSelected}
        gateway={gateway}
        onSelectCard={onSelectCard}
      />

      {token && !cardsList.loading && (!cardSelected || !paymethodsWithoutSaveCards.includes(gateway)) && (
        <AddNewCard>
          <Button variant='link' onClick={() => setAddCardOpen(true)}>{t('ADD_NEW_CARD', 'Add new card')}</Button>
        </AddNewCard>
      )}
      {addCardOpen && (
        <Dialog
          open={addCardOpen}
          onOpenChange={(next) => { if (!next) setAddCardOpen(false) }}
          size='sm'
          scrimDismissible={false}
          title={t('ADD_NEW_CARD', 'Add new card')}
          closeLabel={t('CLOSE', 'Close')}
        >
          <CardFormCustom handleNewCard={handleNewCard} setAddCardOpen={setAddCardOpen} />
        </Dialog>
      )}
    </>
  )
}

export const PaymentOptionCard = (props) => {
  const paymentOptionStripeProps = {
    ...props,
    UIComponent: PaymentOptionCardUI
  }
  return (
    <PaymentOptionStripe {...paymentOptionStripeProps} />
  )
}
