import React, { useMemo } from 'react'
import { CardCvcElement, CardElement, CardExpiryElement, CardNumberElement } from '@stripe/react-stripe-js'
import { CardForm as CardFormController, useLanguage, useValidationFields } from '../../../../../../index'
import { Button } from '../../../Shared/Product'
import {
  FormStripe,
  FormRow,
  ErrorMessage,
  FormActions,
  CardNumberField,
  CardExpiryCvcField,
  CardExpiryField,
  CardCvcField,
  CardZipcodeField,
  ZipcodeField
} from './styles'

// Stripe draws the card inputs inside iframes, which cannot read var(): they get the resolved value of each token (the
// brand puts them on the root element, which is also where the color mode switches).
const readToken = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || undefined

const getCardElementOptions = () => ({
  style: {
    base: {
      color: readToken('--od-text'),
      fontSmoothing: 'antialiased',
      fontSize: readToken('--od-x-type-lead-size'),
      '::placeholder': {
        color: readToken('--od-x-text-subtle')
      }
    },
    invalid: {
      color: readToken('--od-danger-functional'),
      iconColor: readToken('--od-danger-functional')
    }
  },
  showIcon: true
})

const CardFormUI = (props) => {
  const {
    error,
    errorExpiry,
    errorCvc,
    loading,
    handleSubmit,
    handleChange,
    isSplitForm,
    handleChangeExpiry,
    handleChangeCvc,
    errorZipcode
  } = props

  const [, t] = useLanguage()
  const [validationFields] = useValidationFields()
  const zipCodeEnabled = validationFields?.fields?.card?.zipcode?.enabled
  const zipCodeRequired = validationFields?.fields?.card?.zipcode?.required
  const cardElementOptions = useMemo(getCardElementOptions, [])

  return (
    <>
      <FormStripe onSubmit={handleSubmit}>
        <FormRow>
          {!isSplitForm
            ? (
            <>
              <CardElement
                options={cardElementOptions}
                onChange={handleChange}
              />
              <ErrorMessage>{error}</ErrorMessage>
            </>
              )
            : (
            <>
              <CardNumberField>
                <label>{t('CARD_NUMBER', 'Card number')}</label>
                <CardNumberElement
                  options={cardElementOptions}
                  onChange={handleChange}
                />
                <ErrorMessage>{error}</ErrorMessage>
              </CardNumberField>
              <CardExpiryCvcField>
                <CardExpiryField>
                  <label>{t('EXPIRE_DATE', 'Expire date')}</label>
                  <CardExpiryElement
                    options={cardElementOptions}
                    onChange={handleChangeExpiry}
                  />
                  <ErrorMessage>{errorExpiry}</ErrorMessage>
                </CardExpiryField>
                <CardCvcField>
                  <label>{t('CVC', 'CVC')}</label>
                  <CardCvcElement
                    options={cardElementOptions}
                    onChange={handleChangeCvc}
                  />
                  <ErrorMessage>{errorCvc}</ErrorMessage>
                </CardCvcField>
              </CardExpiryCvcField>
              {zipCodeEnabled && (
                <CardZipcodeField>
                  <label>{t('ZIPCODE', 'Zipcode')}</label>
                  <ZipcodeField
                    name='zipcode'
                    placeholder={`${t('ZIPCODE', 'Zipcode')}${zipCodeRequired ? '*' : ''}`}
                    options={cardElementOptions}
                    onChange={handleChange}
                    pattern='[0-9]'
                    type='number'
                  />
                  {errorZipcode && (
                    <ErrorMessage>{t('ZIPCODE_IS_INCOMPLETED', 'The zipcode is incompleted.')}</ErrorMessage>
                  )}
                </CardZipcodeField>
              )}
            </>
              )}
        </FormRow>
        <FormActions>
          <Button
            variant='primary'
            size='lg'
            type='submit'
            disabled={loading}
          >
            {loading ? t('LOADING', 'Loading...') : t('ADD_CARD', 'Add card')}
          </Button>
        </FormActions>
      </FormStripe>
    </>
  )
}

export const CardForm = (props) => {
  const cardFormProps = {
    ...props,
    UIComponent: CardFormUI
  }
  return <CardFormController {...cardFormProps} />
}
