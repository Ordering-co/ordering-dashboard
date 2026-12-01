import React, { useEffect, useState } from 'react'
import { useLanguage } from '../../../../../index'
import { ChevronRight } from '../../Shared/Icon'
import { AlertDialog, Button, Checkbox, Dialog, RadioGroup, SelectField, TextField } from '../../Shared/Product'
import { RecipientSelect } from '../../Shared'
import { EnterprisePromotionConditions } from '../EnterprisePromotionConditions'
import '../EnterprisePromotionDetails/promotion-panel.css'
import { validatePromotionMinimum, validatePromotionRate } from './validation'
import './rules.css'

// redesign (promotions-enterprise, Rules): the Rules form with the pieces of Product. Same fields, same handlers, same
// staged keys and the same submit rule as main (`Add` in add mode, `Save` otherwise, off while nothing is staged or it saves); the
// validation is still react-hook-form and its messages still open in one alert. What changes: the selects, the fields, the checkboxes,
// the «how is it applied» pair (a radiogroup) and the alerts are Product's, and «Apply» is a native button that opens Conditions in a
// dialog on top of the panel (a detour from the form, never a second side panel).

export const EnterprisePromotionRules = (props) => {
  const {
    isAddMode,
    promotionState,
    formState,
    actionState,
    handleChangeInput,
    handleChangeItem,
    handleAddPromotion,
    handleUpdateClick
  } = props

  const [, t] = useLanguage()

  const promotionType = formState.changes?.type || promotionState?.promotion?.type
  const isPromotionTypeSet = promotionType === 1 || promotionType === 2
  const conditionType = typeof formState.changes?.condition_type !== 'undefined'
    ? formState.changes?.condition_type
    : promotionState.promotion?.condition_type
  const isSubtotal = conditionType === 1
  const minimum = Object.hasOwn(formState.changes ?? {}, 'minimum')
    ? formState.changes.minimum ?? ''
    : promotionState?.promotion?.minimum ?? ''
  const rateType = formState.changes?.rate_type ?? promotionState?.promotion?.rate_type
  const rate = formState.changes?.rate ?? promotionState?.promotion?.rate ?? ''

  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [isShowConditions, setIsShowConditions] = useState(false)

  const conditionTypes = [
    { value: 1, label: t('SUBTOTAL', 'Subtotal') },
    { value: 2, label: t('PRODUCTS', 'Products') },
    { value: 3, label: t('CATEGORIES', 'Categories') }
  ]

  const promotionTypes = [
    { value: 1, label: t('MOBILE_FRONT_SUB_TOTAL', 'Subtotal'), enabled: true },
    { value: 2, label: t('DELIVERY_FEE', 'Delivery fee'), enabled: isSubtotal },
    { value: 3, label: t('BUSINESS_SERVICE_FEE', 'Service fee'), enabled: isSubtotal }
  ]

  const discountTypes = [
    { value: 1, label: t('PERCENTAGE', 'Percentage'), enabled: isSubtotal },
    { value: 2, label: t('PRICE', 'Price'), enabled: true }
  ]

  const applyOptions = [
    { value: 2, label: t('COUPON', 'Coupon') },
    { value: 1, label: t('DISCOUNT', 'discount') }
  ]

  const onSubmit = (event) => {
    event.preventDefault()
    const errors = [
      isSubtotal ? true : validatePromotionMinimum(minimum, t),
      validatePromotionRate(rate, rateType, t)
    ].filter(message => message !== true)
    if (errors.length) {
      setAlertState({ open: true, content: errors })
      return
    }
    if (Object.keys(formState.changes).length > 0) {
      if (isAddMode) {
        handleAddPromotion()
      } else {
        handleUpdateClick()
      }
    }
  }

  // redesign PE-B3 (decision 5, §2b): Conditions always opens in its dialog. At >= 1300px main opened a second SideBar that widened and pushed the
  // first one (setSideBarWidth / setMoveDistance); inside the RecordPanel of the SplitView those host mechanics do not exist.
  const hanndleClickApply = () => {
    setIsShowConditions(true)
  }

  useEffect(() => {
    if (!isSubtotal) {
      // redesign (row 81, PE-19 D10): write only what differs from the current value (pending change or stored record);
      // an unconditional write made opening the section dirty the form
      const current = { ...promotionState.promotion, ...formState.changes }
      const forced = { rate_type: 2, target: 1 }
      const differing = Object.keys(forced).filter(key => current[key] !== forced[key])
      if (differing.length > 0) {
        handleChangeItem(Object.fromEntries(differing.map(key => [key, forced[key]])))
      }
    }
  }, [formState.changes?.condition_type])

  return (
    <>
      <form className='odc-promo-form' onSubmit={onSubmit} noValidate>
        <div className='odc-rules-row'>
          <SelectField
            label={t('CONDITION_TYPE', 'Condition type')}
            options={conditionTypes}
            value={conditionType}
            onValueChange={val => handleChangeItem({ condition_type: val })}
          />
          {!isSubtotal && (
            <TextField
              label={t('MINIMUM_PRODUCTS', 'Minimum products')}
              name='minimum'
              id='minimum_amount'
              placeholder='0'
              inputMode='numeric'
              value={minimum}
              onChange={(value) => handleChangeInput({ target: { name: 'minimum', value } })}
              autoComplete='off'
            />
          )}
        </div>

        {isSubtotal && (
          <SelectField
            label={t('PROMOTION_TYPES', 'Promotion types')}
            options={promotionTypes.filter(promotionType => promotionType.enabled)}
            value={typeof formState.changes?.target !== 'undefined' ? formState.changes?.target : promotionState.promotion?.target}
            onValueChange={val => handleChangeItem({ target: val })}
          />
        )}

        <div className='odc-rules-row'>
          {isSubtotal && (
            <SelectField
              label={t('DISCOUNT_TYPE', 'Discount type')}
              options={discountTypes.filter(discountType => discountType.enabled)}
              value={formState.changes?.rate_type ?? promotionState.promotion?.rate_type}
              onValueChange={val => handleChangeItem({ rate_type: val })}
            />
          )}
          <TextField
            label={isSubtotal ? t('VALUE', 'Value') : t('FREE_PRODUCTS', 'Free products')}
            name='rate'
            id='discount_value'
            placeholder='0'
            inputMode='decimal'
            value={rate}
            onChange={(value) => handleChangeInput({ target: { name: 'rate', value } })}
            autoComplete='off'
          />
        </div>

        <RadioGroup
          label={t('QUESTION_HOW_GOING_APPLIED', 'How it\'s going to be applied?')}
          options={applyOptions}
          value={isPromotionTypeSet ? promotionType : null}
          onValueChange={(next) => handleChangeItem({ type: Number(next) })}
        />
        {promotionType === 2 && (
          <TextField
            label={t('COUPON_CODE', 'Coupon code')}
            name='coupon'
            value={formState.changes?.coupon ?? promotionState?.promotion?.coupon ?? ''}
            onChange={(value) => handleChangeItem({ coupon: value.replace(/\s+/g, '') })}
            autoComplete='off'
          />
        )}

        <Checkbox
          checked={!!(typeof formState.changes?.auto !== 'undefined' ? formState.changes?.auto : promotionState.promotion?.auto)}
          onCheckedChange={next => handleChangeItem({ auto: next })}
        >
          {t('AUTOMATIC_OFFER', 'Automatic offer')}
        </Checkbox>
        <Checkbox
          checked={!!(typeof formState.changes?.public !== 'undefined' ? formState.changes?.public : promotionState.promotion?.public)}
          onCheckedChange={next => handleChangeItem({ public: next })}
        >
          <span className='odc-rules-check-text'>
            <span>{t('PUBLIC', 'Public')}</span>
            <span className='odc-rules-hint'>{t('USERS_WILL_ABLE_TO_SEE', 'Users will be able to see it')}</span>
          </span>
        </Checkbox>

        <RecipientSelect
          labelKey='SPONSOR'
          labelFallback='Sponsor'
          value={formState.changes?.sponsor ?? promotionState.promotion?.sponsor ?? 'business'}
          onChange={(val) => handleChangeItem({ sponsor: val })}
        />

        <div className='odc-promo-field'>
          <span className='odc-promo-label'>{t('CONDITIONS', 'Conditions')}</span>
          <Button className='odc-rules-apply' aria-haspopup='dialog' onClick={() => hanndleClickApply()}>
            <span>{t('FRONT_VISUALS_APPLY', 'Apply')}</span>
            <ChevronRight className='odc-icon odc-icon-flip' aria-hidden='true' />
          </Button>
        </div>

        <div className='odc-promo-panel-actions'>
          <Button
            variant='primary'
            type='submit'
            disabled={Object.keys(formState.changes).length === 0 || actionState.loading}
          >
            {isAddMode ? t('ADD', 'Add') : t('SAVE', 'Save')}
          </Button>
        </div>
      </form>
      <AlertDialog
        open={alertState.open}
        title={t('PROFILE', 'Profile')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        onClose={() => setAlertState({ open: false, content: [] })}
      />
      <Dialog
        open={isShowConditions}
        onOpenChange={(next) => { if (!next) setIsShowConditions(false) }}
        title={t('CONDITIONS', 'Conditions')}
        closeLabel={t('CLOSE', 'Close')}
        size='lg'
      >
        {isShowConditions && <EnterprisePromotionConditions {...props} />}
      </Dialog>
    </>
  )
}
