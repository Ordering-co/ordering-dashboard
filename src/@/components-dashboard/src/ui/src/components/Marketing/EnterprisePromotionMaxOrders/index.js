import React from 'react'
import { useLanguage } from '../../../../../index'
import { Button, SelectField, TextField } from '../../Shared/Product'
import '../EnterprisePromotionEditCondition/condition-editor.css'

// redesign (promotions-enterprise): the max. orders of a user, with the pieces of Product. Same staged keys
// (`user_order_count`, `user_order_count_condition`) and same digits-only rule as main; the dialog Conditions opens for it has the title.
const CONDITIONS = ['>', '=', '<', '>=', '<=', '<>']

export const EnterprisePromotionMaxOrders = (props) => {
  const {
    promotionState,
    formState,
    handleChangeInput,
    handleChangeItem,
    onClickDone
  } = props

  const [, t] = useLanguage()

  const conditions = CONDITIONS.map(value => ({ value, label: value }))

  return (
    <div className='odc-pcond'>
      <TextField
        label={t('OFFER_USER_ORDER_COUNT', 'Max. amount of orders in platform of user')}
        name='user_order_count'
        inputMode='numeric'
        value={formState.changes?.user_order_count ?? promotionState?.promotion?.user_order_count ?? ''}
        onChange={(value) => handleChangeInput({ target: { name: 'user_order_count', value } })}
        onKeyPress={(e) => {
          if (!/^[0-9]$/.test(e.key)) {
            e.preventDefault()
          }
        }}
        autoComplete='off'
      />
      <SelectField
        label={t('CONDITION', 'Condition')}
        placeholder={t('SELECT_CONDITION', 'Select a condition')}
        value={formState.changes?.user_order_count_condition ?? promotionState.promotion?.user_order_count_condition}
        options={conditions}
        onValueChange={val => handleChangeItem({ user_order_count_condition: val })}
      />
      <div className='odc-pcond-actions'>
        <Button variant='primary' onClick={() => onClickDone()}>
          {t('DONE', 'Done')}
        </Button>
      </div>
    </div>
  )
}
