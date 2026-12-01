import React, { useRef, useState } from 'react'
import { useLanguage } from '../../../../../index'
import { Check, Pencil } from '../../Shared/Icon'
import { Button, Checkbox, Dialog, IconButton } from '../../Shared/Product'
import { EnterprisePromotionEditCondition } from '../EnterprisePromotionEditCondition'
import { EnterprisePromotionOrderTypes } from '../EnterprisePromotionOrderTypes'
import { EnterprisePromotionPaymethods } from '../EnterprisePromotionPaymethods'
import { EnterprisePromotionSchedule } from '../EnterprisePromotionSchedule'
import { EnterprisePromotionSpecficProducts } from '../EnterprisePromotionSpecficProducts'
import { EnterprisePromotionSpecficCategory } from '../EnterprisePromotionSpecficCategory'
import { EnterprisePromotionDeliveryzones } from '../EnterprisePromotionDeliveryzones'
import { EnterprisePromotionMaxOrders } from '../EnterprisePromotionMaxOrders'

import './conditions.css'

// redesign (create-flow dead end 5): the conditions of an offer, on Product. The host titles the dialog «Conditions» (this list has no
// title of its own) and each editor opens in a Dialog titled by its condition. `initialCondition` opens that editor at once: the offer editor uses it to
// bring the person back to Products or Categories after choosing the businesses they were missing. `onSelectBusinessesFor(condition)` is that way out:
// the pickers offer it when the offer has no business yet (the host takes the person to the businesses section and keeps the draft).

export const EnterprisePromotionConditions = (props) => {
  const {
    isAddMode,
    formState,
    actionState,
    promotionState,
    handleRemoveKey,
    handleUpdateClick,
    selectedBusinessIds,
    handleAddPromotion,
    handleChangeItem,
    initialCondition,
    onSelectBusinessesFor
  } = props

  const [, t] = useLanguage()
  const singleConditions = [
    'limit', 'limit_per_user', 'max_discount', 'minimum', 'valid_from_after_user_last_order_minutes', 'valid_until_after_user_last_order_minutes'
  ]

  const specifics = ['products', 'categories', 'delivery_zones']

  const conditions = [
    { id: 1, title: t('PRODUCTS_SPECIFIC', 'Product specific'), attribute: 'products', enabled: true },
    { id: 2, title: t('CATEGORIE_SPECIFIC', 'Categories specific'), attribute: 'categories', enabled: true },
    { id: 3, title: t('SCHEDULE_LIMIT', 'Schedule limit'), attribute: 'schedule', enabled: true },
    { id: 4, title: t('OFFER_MAX_AMOUNT_TIMES', 'Max. amount of times that can be used '), attribute: 'limit', enabled: true },
    { id: 5, title: t('OFFER_LIMIT_TIMES_PER_USER', 'Max. amount of times that can be used per user'), attribute: 'limit_per_user', enabled: true },
    { id: 6, title: t('OFFER_USER_ORDER_COUNT', 'Max. amount of orders in platform of user'), attribute: 'user_order_count', enabled: true },
    { id: 7, title: t('PAYMEN_METHODS_ALLOWED', 'Payment methods allowed'), attribute: 'paymethods', enabled: true },
    { id: 8, title: t('MAX_AMOUNT_TO_DISCOUNT', 'Maximum discount limit'), attribute: 'max_discount', enabled: true },
    { id: 9, title: t('DELIVERY_ZONE', 'Delivery zones'), attribute: 'delivery_zones', enabled: true },
    { id: 10, title: t('FRONT_MAIN_EMAIL_ORDER_TYPE', 'Order Type'), attribute: 'order_types_allowed', enabled: true },
    { id: 11, title: t('MINUTES_FROM_LAST_ORDER', 'Minutes from the last order'), attribute: 'valid_from_after_user_last_order_minutes', enabled: true },
    { id: 12, title: t('MINUTES_UNTIL_LAST_ORDER', 'Minutes until the last order'), attribute: 'valid_until_after_user_last_order_minutes', enabled: true },
    {
      id: 13,
      title: t('MINIMUN_PURCHASED', 'Minimum purchase'),
      attribute: 'minimum',
      enabled: (typeof formState.changes?.condition_type !== 'undefined'
        ? formState.changes?.condition_type
        : promotionState.promotion?.condition_type) === 1
    }
  ]

  const initialSingle = singleConditions.includes(initialCondition)
  const [openSingleModal, setOpenSingleModal] = useState(!!initialCondition && initialSingle)
  const [openMultipleModal, setOpenMultipleModal] = useState(initialCondition && !initialSingle ? true : null)
  const [selectedCondition, setSelectedCondition] = useState(initialCondition ?? null)
  const [selectedTitle, setSelectedTitle] = useState(
    () => conditions.find(condition => condition.attribute === initialCondition)?.title ?? null
  )
  // El lápiz de cada fila, por atributo: al quitar la condición con su casilla, esta se
  // desmonta y el foco caería a <body>; se lleva al lápiz de la misma fila, que sigue montado.
  const editButtonRefs = useRef({})

  const handlePromotionEdit = (e, condition, title) => {
    const inValid = e.target.closest('.condition-checkbox')
    if (inValid) return
    setSelectedCondition(condition)
    setSelectedTitle(title)
    if (singleConditions.includes(condition)) {
      setOpenSingleModal(true)
    } else {
      setOpenMultipleModal(true)
    }
  }

  const handleClickSave = () => {
    if (!isAddMode) handleUpdateClick()
    setOpenSingleModal(false)
    setOpenMultipleModal(false)
  }

  const handleCloseModal = () => {
    if (selectedCondition) {
      handleRemoveKey(selectedCondition)
    }
    setOpenSingleModal(false)
    setOpenMultipleModal(false)
  }

  const includeOptions = typeof formState.changes.include_options !== 'undefined'
    ? formState.changes.include_options
    : promotionState.promotion?.include_options

  const handleIncludeOptions = () => handleChangeItem({ include_options: !includeOptions })

  const closeLabel = t('CLOSE', 'Close')

  return (
    <>
      <div className='odc-promo-cond'>
        <div className='odc-promo-cond-list'>
          {conditions.filter(condition => condition.enabled).map((condition, index) => (
            <div
              key={index}
              className='odc-promo-cond-row'
              onClick={e => handlePromotionEdit(e, condition.attribute, condition.title)}
            >
              <div className='odc-promo-cond-main'>
                {
                  (typeof formState.changes[condition.attribute] !== 'undefined'
                    ? formState.changes[condition.attribute]
                    : Array.isArray(promotionState.promotion[condition.attribute])
                      ? promotionState.promotion[condition.attribute]?.length
                      : promotionState.promotion[condition.attribute])
                    ? (
                      <Checkbox
                        checked
                        label={condition.title}
                        className='condition-checkbox'
                        onClick={e => {
                          e.stopPropagation()
                          handleChangeItem({ [condition.attribute]: null })
                          editButtonRefs.current[condition.attribute]?.focus()
                        }}
                      />
                      )
                    : <div className='condition-checkbox odc-promo-cond-box' aria-hidden='true' />
                }
                <span>{condition.title}</span>
              </div>
              <IconButton
                ref={el => { editButtonRefs.current[condition.attribute] = el }}
                icon={Pencil}
                label={`${t('EDIT', 'Edit')}: ${condition.title}`}
                onClick={e => {
                  e.stopPropagation()
                  handlePromotionEdit(e, condition.attribute, condition.title)
                }}
              />
            </div>
          ))}
          <button
            type='button'
            className='odc-promo-cond-row'
            aria-pressed={!!includeOptions}
            onClick={() => handleIncludeOptions()}
          >
            <div className='odc-promo-cond-main'>
              <div className='odc-promo-cond-box' aria-hidden='true' data-checked={includeOptions ? '' : undefined}>
                {includeOptions && <Check className='odc-icon' />}
              </div>
              <span>{t('', 'Include options')}</span>
            </div>
          </button>
        </div>

        <div className='odc-promo-cond-foot'>
          <Button
            variant='primary'
            onClick={() => isAddMode ? handleAddPromotion() : handleUpdateClick()}
            disabled={Object.keys(formState.changes).length === 0 || actionState.loading}
          >
            {isAddMode ? t('ADD', 'Add') : t('SAVE', 'Save')}
          </Button>
        </div>
      </div>
      {openSingleModal && (
        <Dialog
          open={openSingleModal}
          size='md'
          title={selectedTitle ?? ''}
          closeLabel={closeLabel}
          onOpenChange={open => { if (!open) handleCloseModal() }}
        >
          <EnterprisePromotionEditCondition
            {...props}
            title={selectedTitle}
            condition={selectedCondition}
            onClickDone={() => handleClickSave()}
          />
        </Dialog>
      )}
      {openMultipleModal && (
        <Dialog
          scrimDismissible={false}
          open={openMultipleModal}
          size={specifics.includes(selectedCondition) ? 'lg' : 'md'}
          title={selectedTitle ?? ''}
          closeLabel={closeLabel}
          onOpenChange={open => { if (!open) handleCloseModal() }}
        >
          {selectedCondition === 'products' && (
            <EnterprisePromotionSpecficProducts
              {...props}
              onSelectBusinesses={onSelectBusinessesFor ? () => onSelectBusinessesFor('products') : undefined}
              onClickDone={() => handleClickSave()}
            />
          )}
          {selectedCondition === 'categories' && (
            <EnterprisePromotionSpecficCategory
              {...props}
              onSelectBusinesses={onSelectBusinessesFor ? () => onSelectBusinessesFor('categories') : undefined}
              onClickDone={() => handleClickSave()}
            />
          )}
          {selectedCondition === 'user_order_count' && (
            <EnterprisePromotionMaxOrders
              {...props}
              onClickDone={() => handleClickSave()}
            />
          )}
          {selectedCondition === 'order_types_allowed' && (
            <EnterprisePromotionOrderTypes
              {...props}
              onClickDone={() => handleClickSave()}
            />
          )}
          {selectedCondition === 'paymethods' && (
            <EnterprisePromotionPaymethods
              {...props}
              onClickDone={() => handleClickSave()}
            />
          )}
          {selectedCondition === 'delivery_zones' && (
            <EnterprisePromotionDeliveryzones
              {...props}
              businessIds={selectedBusinessIds}
              onClickDone={() => handleClickSave()}
            />
          )}
          {selectedCondition === 'schedule' && (
            <EnterprisePromotionSchedule
              {...props}
              onClickDone={() => handleClickSave()}
            />
          )}
        </Dialog>
      )}
    </>
  )
}
