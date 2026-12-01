import React, { useState } from 'react'
import { useLanguage, CampaignAmountOption as CampaignAmountOptionController } from '../../../../../index'
import { AlertDialog, Button, NumberField, RadioGroup } from '../../Shared/Product'
import './campaign-amount-option.css'

const CampaignAmountOptionUI = (props) => {
  const {
    type,
    ruleFormState,
    handleChangeItem,
    onClose,
    handleChangeValue,
    isAddMode,
    handleUpdateRule,
    formState,
    handleAddRule
  } = props

  const [, t] = useLanguage()
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [showIntegerError, setShowIntegerError] = useState(false)
  const currentValue = ruleFormState.changes?.value
  const numericValue = currentValue == null || currentValue === '' ? NaN : Number(currentValue)

  const ruleList = [
    { key: '>', name: t('MORE_THAN', 'More than') },
    // { key: '=', name: t('EXACTLY', 'Exactly') },
    { key: '<', name: t('LESS_THAN', 'Less than') }
  ]

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const handleSaveRule = () => {
    if (!ruleFormState.changes?.condition) {
      setAlertState({
        open: true,
        content: t('VALIDATION_ERROR_REQUIRED', 'Condition is required').replace('_attribute_', t('CONDITION', 'Condition'))
      })
      return
    }
    if (!Number.isFinite(numericValue)) {
      setAlertState({
        open: true,
        content: t('VALIDATION_ERROR_REQUIRED', 'Value is required').replace('_attribute_', t('VALUE', 'Value'))
      })
      return
    }
    if (!Number.isInteger(numericValue)) {
      setShowIntegerError(true)
      return
    }
    if (isAddMode) {
      const found = formState?.changes?.conditions?.find(item => item.type === type)
      let updatedConditions = [...formState?.changes?.conditions]
      if (found) {
        updatedConditions = formState?.changes?.conditions.map(condition => {
          if (condition.type === type) {
            return { ...condition, ...ruleFormState.changes }
          }
          return condition
        })
      } else {
        updatedConditions.push({ ...ruleFormState.changes, type })
      }
      handleChangeItem('conditions', updatedConditions)
    } else if (ruleFormState.changes?.id) {
      handleUpdateRule()
    } else {
      handleAddRule()
    }
    onClose && onClose()
  }

  const handleChangeInput = (key, value) => {
    setShowIntegerError(false)
    if (key === '<' && value === 0) {
      handleChangeValue('value', null)
      return
    }
    handleChangeValue('value', value)
  }

  const selected = ruleList.find(item => item.key === ruleFormState.changes?.condition)

  return (
    <>
      <div className='odc-amount-option'>
        <RadioGroup
          label={t('RELATIVE', 'Relative')}
          value={ruleFormState.changes?.condition ?? ''}
          onValueChange={(next) => handleChangeValue('condition', next)}
          // Base UI reports no change when the chosen option is pressed again; the legacy button reported it (and reset the value)
          onClick={(event) => {
            if (selected && event.target.closest('[role="radio"][aria-checked="true"]')) handleChangeValue('condition', selected.key)
          }}
          options={ruleList.map(item => ({ value: item.key, label: item.name }))}
        />
        {selected && (
          <NumberField
            aria-label={t('VALUE', 'Value')}
            placeholder='00'
            value={Number.isFinite(numericValue) ? numericValue : null}
            error={showIntegerError && Number.isFinite(numericValue) && !Number.isInteger(numericValue) ? t('VALIDATION_ERROR_INTEGER', 'Invalid integer') : undefined}
            // Keep the parsed value so Done can reject fractions before any write.
            onChange={(next) => handleChangeInput(selected.key, next)}
            // no min of 1 for '<': Base UI would clamp a typed 0 to 1 and it must reach handleChangeInput, which turns it into null (legacy)
            min={0}
            step={1}
          />
        )}
      </div>
      <div className='odc-amount-option-actions'>
        <Button variant='primary' onClick={handleSaveRule}>
          {t('DONE', 'Done')}
        </Button>
      </div>
      <AlertDialog
        open={alertState.open}
        title={t('CAMPAIGN', 'Campaign')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        onClose={() => closeAlert()}
      />
    </>
  )
}

export const CampaignAmountOption = (props) => {
  const campaignAmountOptionProps = {
    ...props,
    UIComponent: CampaignAmountOptionUI
  }
  return <CampaignAmountOptionController {...campaignAmountOptionProps} />
}
