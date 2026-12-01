import React from 'react'
import { useLanguage } from '../../../../../index'
import { Button, Checkbox } from '../../Shared/Product'
import '../EnterprisePromotionEditCondition/condition-editor.css'

// redesign (promotions-enterprise): the payment methods of a promotion with the Product checkbox (the whole row toggles). Same
// staged key (`paymethods`, a list of ids) as main; the dialog Conditions opens has the title.

export const EnterprisePromotionPaymethods = (props) => {
  const {
    paymethodsState,
    promotionState,
    formState,
    handleChangeItem,
    onClickDone
  } = props

  const [, t] = useLanguage()

  const handleChangePaymethods = (checked, paymethodId) => {
    let paymethods = []
    if (formState.changes?.paymethods) {
      paymethods = [...formState.changes?.paymethods]
    } else {
      if (Array.isArray(promotionState.promotion?.paymethods)) {
        paymethods = promotionState.promotion?.paymethods?.reduce((ids, paymedhod) => [...ids, paymedhod.id], [])
      }
    }
    if (checked) {
      paymethods.push(paymethodId)
    } else {
      paymethods = paymethods.filter(value => value !== paymethodId)
    }
    handleChangeItem({ paymethods })
  }

  const isDefaultChecked = (paymethodId) => {
    if (Array.isArray(promotionState.promotion?.paymethods)) {
      const found = promotionState.promotion?.paymethods.find(paymethod => paymethod.id === paymethodId)
      if (found) return true
      else return false
    } else return false
  }

  const isChangesChecked = (paymethodId) => {
    const found = formState.changes?.paymethods.find(value => value === paymethodId)
    if (found) return true
    else return false
  }

  return (
    <div className='odc-pcond'>
      <ul className='odc-pcond-list'>
        {paymethodsState.paymethods.map(paymethod => (
          <li key={paymethod.id}>
            <Checkbox
              checked={
                formState.changes?.paymethods
                  ? isChangesChecked(paymethod.id)
                  : isDefaultChecked(paymethod.id)
              }
              onCheckedChange={(checked) => handleChangePaymethods(checked, paymethod.id)}
            >
              {t(paymethod?.gateway?.toUpperCase(), paymethod.name)}
            </Checkbox>
          </li>
        ))}
      </ul>
      <div className='odc-pcond-actions'>
        <Button variant='primary' onClick={() => onClickDone()}>
          {t('DONE', 'Done')}
        </Button>
      </div>
    </div>
  )
}
