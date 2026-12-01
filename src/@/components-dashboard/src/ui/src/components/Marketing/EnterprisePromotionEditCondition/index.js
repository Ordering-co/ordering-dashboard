import React from 'react'
import { useLanguage } from '../../../../../index'
import { Button, TextField } from '../../Shared/Product'
import './condition-editor.css'

// redesign (promotions-enterprise): the editor of one number of a condition (max. uses, minutes…) with the pieces of Product.
// It is the body of the dialog Conditions opens for it (the dialog has the title); the field is still named by the condition's title.
// Same staged key and same digits-only rule as main.
export const EnterprisePromotionEditCondition = (props) => {
  const {
    title,
    condition,
    promotionState,
    formState,
    handleChangeInput,
    onClickDone
  } = props

  const [, t] = useLanguage()

  return (
    <>
      {condition && (
        <div className='odc-pcond'>
          <TextField
            label={title}
            name={condition}
            inputMode='numeric'
            value={formState.changes[condition] ?? promotionState?.promotion[condition] ?? ''}
            onChange={(value) => handleChangeInput({ target: { name: condition, value } })}
            onKeyPress={(e) => {
              if (!/^[0-9]$/.test(e.key)) {
                e.preventDefault()
              }
            }}
            autoComplete='off'
          />
          <div className='odc-pcond-actions'>
            <Button variant='primary' onClick={() => onClickDone()}>
              {t('DONE', 'Done')}
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
