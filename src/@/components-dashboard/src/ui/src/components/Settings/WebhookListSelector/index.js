import React, { useState } from 'react'
import { useLanguage } from '../../../../../index'
import { Select } from '../../Shared/Product'

export const WebhookListSelector = (props) => {
  const {
    defaultValue,
    handleChangeHook
  } = props

  const [, t] = useLanguage()
  // The select keeps its own choice: the controller owns it only while a webhook is being added
  const [value, setValue] = useState(defaultValue)

  const hookOptions = [
    { value: 'users_register', label: t('USERS_REGISTER', 'New user') },
    { value: 'orders_register', label: t('NOTIFICATION_NEW_ORDER', 'New order') },
    { value: 'orders_status_updated', label: t('ORDERS_STATUS_UPDATED', 'Order status update') },
    { value: 'orders_update_driver', label: t('ORDERS_UPDATE_DRIVER', 'Order update by driver') },
    { value: 'orders_pending', label: t('ORDERS_PENDING', 'Order pending') },
    { value: 'orders_completed', label: t('TUTORIAL_ORDER_COMPLETED', 'Order completed') },
    { value: 'orders_rejected', label: t('ORDERS_REJECTED', 'Order rejected') },
    { value: 'orders_canceled_customer', label: t('ORDERS_CANCELED_CUSTOMER', 'Order cancelled by customer') },
    { value: 'orders_rejected_business', label: t('ORDERS_REJECTED_BUSINESS', 'Order rejected by business') },
    { value: 'orders_rejected_driver', label: t('ORDERS_REJECTED_DRIVER', 'Order rejected by driver') },
    { value: 'orders_accepted_business', label: t('ORDERS_ACCEPTED_BUSINESS', 'Order accepted by business') },
    { value: 'orders_accepted_driver', label: t('ORDERS_ACCEPTED_DRIVER', 'Order accepted by driver') },
    { value: 'orders_pickup_completed_driver', label: t('ORDERS_PICKUP_COMPLETED_DRIVER', 'Order pickup completed by driver') },
    { value: 'orders_pickup_failed_driver', label: t('ORDERS_PICKUP_FAILED_DRIVER', 'Order pickup failed by driver') },
    { value: 'orders_delivery_completed_driver', label: t('ORDERS_DELIVERY_COMPLETED_DRIVER', 'Order delivery completed by driver') },
    { value: 'orders_delivery_failed_driver', label: t('ORDERS_DELIVERY_FAILED_DRIVER', 'Order delivery failed by driver') },
    { value: 'orders_unassigned_driver', label: t('ORDERS_UNASSIGNED_DRIVER', 'Order unassigned driver') },
    { value: 'orders_driver_waiting_for_customer', label: t('ORDERS_DRIVER_WAITING_FOR_CUSTOMER', 'Order driver waiting for customer') },
    { value: 'preorder_updated', label: t('PREORDER_UPDATED', 'Preorder updated') },
    { value: 'drivers_changes', label: t('DRIVERS_CHANGES', 'Driver changes') }
  ]

  return (
    <Select
      label={t('TRIGGER', 'Trigger')}
      placeholder={t('SELECT_HOOK', 'Select a hook')}
      value={value}
      options={hookOptions}
      onValueChange={hook => {
        setValue(hook)
        handleChangeHook?.(hook)
      }}
    />
  )
}
