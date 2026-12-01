import React, { useState } from 'react'
import { useLanguage } from '../../../../../../index'
import Card from 'react-credit-cards-2'
import 'react-credit-cards-2/es/styles-compiled.css'
import {
  formatCreditCardNumber,
  formatCVC,
  formatExpirationDate,
  getCardType
} from './cardUtils'
import { useForm } from 'react-hook-form'
import { Button, TextField } from '../../../Shared/Product'
import { FormContainer, InputContainer } from './styles'

export const CardFormCustom = (props) => {
  const {
    handleNewCard,
    setAddCardOpen
  } = props

  const [, t] = useLanguage()
  const [formState, setFormState] = useState({
    cvc: '',
    expiry: '',
    focus: '',
    name: '',
    number: ''
  })

  const formMethods = useForm()

  const handleInputFocus = (e) => {
    setFormState({
      ...formState,
      focus: e.target.name
    })
  }

  const handleInputChange = ({ target }) => {
    if (target.name === 'number') {
      target.value = formatCreditCardNumber(target.value)
    } else if (target.name === 'expiry') {
      target.value = formatExpirationDate(target.value)
    } else if (target.name === 'cvc') {
      target.value = formatCVC(target.value)
    }
    setFormState({
      ...formState,
      [target.name]: target.value
    })
  }

  const onSubmit = (values) => {
    const cardBrand = getCardType(values?.number)
    const lastFourDigits = values?.number.substr(-4)
    const card = {
      type: 'card',
      brand: cardBrand,
      last4: lastFourDigits,
      ccnumber: values?.number?.replace(/\s/g, ''),
      ccexp: values?.expiry?.replace('/', ''),
      cvv: values?.cvc
    }
    handleNewCard(card)
    setAddCardOpen(false)
  }

  return (
    <FormContainer id='PaymentForm'>
      <Card
        cvc={formState.cvc}
        expiry={formState.expiry}
        focused={formState.focus}
        name={formState.name}
        number={formState.number}
        placeholders={{
          name: t('YOUR_NAME_HERE', 'Your name here')
        }}
      />
      <form
        onSubmit={formMethods.handleSubmit(onSubmit)}
      >
        <InputContainer>
          <TextField
            type='tel'
            name='number'
            label={t('CARD_NUMBER', 'Card number')}
            inputMode='numeric'
            onChange={(_, event) => handleInputChange(event)}
            onFocus={handleInputFocus}
            pattern='[\d| ]{16,22}'
            maxLength={19}
            ref={
              formMethods.register({
                required: t('CARD_NUMBER_REQUIRED', 'Card number is required'),
                pattern: /^[\d| ]{16,22}$/i
              })
            }
            invalid={!!formMethods.errors.number}
          />
        </InputContainer>
        <InputContainer>
          <TextField
            type='text'
            name='name'
            label={t('NAME', 'Name')}
            onChange={(_, event) => handleInputChange(event)}
            onFocus={handleInputFocus}
            ref={
              formMethods.register({
                required: t('NAME_REQUIRED', 'Name is required')
              })
            }
            invalid={!!formMethods.errors.name}
          />
        </InputContainer>
        <InputContainer>
          <TextField
            type='text'
            name='expiry'
            pattern='\d\d/\d\d'
            label={t('EXPIRY', 'Expiry')}
            onChange={(_, event) => handleInputChange(event)}
            onFocus={handleInputFocus}
            ref={
              formMethods.register({
                required: t('EXPIRY_DATE_REQUIRED', 'Expiry date required')
              })
            }
            invalid={!!formMethods.errors.expiry}
          />
          <TextField
            type='text'
            name='cvc'
            pattern='\d{3,4}'
            label={t('CVC', 'CVC')}
            onChange={(_, event) => handleInputChange(event)}
            onFocus={handleInputFocus}
            ref={
              formMethods.register({
                required: t('CVC_REQUIRED', 'CVC is required')
              })
            }
            invalid={!!formMethods.errors.cvc}
          />
        </InputContainer>
        <Button
          type='submit'
          variant='primary'
          size='lg'
          disabled={Object.keys(formMethods.errors)?.length > 0}
        >
          {t('SAVE', 'Save')}
        </Button>
      </form>
    </FormContainer>
  )
}
