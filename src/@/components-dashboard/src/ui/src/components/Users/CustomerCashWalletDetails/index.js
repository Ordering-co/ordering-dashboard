import React, { useState, useEffect } from 'react'
import { AlertDialog, Button, Skeleton, TextArea, TextField } from '../../Shared/Product'
import { useLanguage, useUtils } from '../../../../../index'

import {
  WalletBalaceContainer,
  SectionContainer,
  FormController
} from './styles'

const canonicalWalletAmount = (value) => value.replace(',', '.').replace(/\.$/, '')

const WalletAmountField = ({ label, placeholder, value, onChange }) => {
  const [draft, setDraft] = useState(null)

  const changeAmount = (next) => {
    if (!/^\d*(?:[.,]\d*)?$/.test(next)) return
    // Keep the typed separator visible, including when it trails the digits.
    const amount = canonicalWalletAmount(next)
    setDraft(next === amount ? null : next)
    if (amount !== value) onChange({ target: { name: 'amount', value: amount } })
  }

  return (
    <TextField
      label={label}
      className='odc-figure'
      inputMode='decimal'
      name='amount'
      placeholder={placeholder}
      value={draft !== null && canonicalWalletAmount(draft) === value ? draft : value}
      onChange={changeAmount}
    />
  )
}

export const CustomerCashWalletDetails = (props) => {
  const {
    walletState,
    addWalletState,
    reduceWalletState,
    actionState,
    handleChangeInput,
    handleAddWalletMoney,
    handleReduceWalletMoney
  } = props

  const [{ parsePrice }] = useUtils()
  const [, t] = useLanguage()
  const [alertState, setAlertState] = useState({ open: false, content: [] })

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
    <>
      <WalletBalaceContainer>
        <span>
          {walletState.loading
            ? (
              <Skeleton block='var(--od-space-6)' size='60%' />
              )
            : (
                walletState.wallet?.balance > 0 ? parsePrice(walletState.wallet?.balance) : `- ${parsePrice(walletState.wallet?.balance * -1)}`
              )}
        </span>
        <span>{t('WALLET_MONEY', 'Wallet money')}</span>
      </WalletBalaceContainer>
      <SectionContainer>
        <p>{t('ADD_WALLET_MONEY', 'Add wallet money')}</p>
        <FormController>
          <WalletAmountField
            label={t('INDICATE_THE_AMOUNT_TO_ADD', 'Indicate the amount to add')}
            placeholder={`${parsePrice(0)}`}
            value={addWalletState?.amount || ''}
            onChange={event => handleChangeInput(event, true)}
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
          <WalletAmountField
            label={t('INDICATE_THE_AMOUNT_TO_REDUCE', 'Indicate the amount to reduce')}
            placeholder={`${parsePrice(0)}`}
            value={reduceWalletState?.amount || ''}
            onChange={event => handleChangeInput(event, false)}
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
      <AlertDialog
        title={t('LOGIN')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT')}
        open={alertState.open}
        onClose={() => setAlertState({ open: false, content: [] })}
      />
    </>
  )
}
