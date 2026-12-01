import React, { useState } from 'react'
import { useLanguage } from '../../../../../index'
import { Select } from '../../Shared/Product'

export const WebhookDelaySelector = (props) => {
  const {
    defaultValue,
    handleChangeDelay
  } = props

  const [, t] = useLanguage()
  // The select keeps its own choice: the controller owns it only while a webhook is being added
  const [value, setValue] = useState(defaultValue)

  const minutes = (count) => `${count} ${t('MINUTES', 'Minutes')}`
  const delayOptions = [
    { value: '0', label: minutes(0) },
    { value: '300', label: minutes(5) },
    { value: '600', label: minutes(10) },
    { value: '900', label: minutes(15) },
    { value: 'delivery_time', label: t('DELIVERY_TIME', 'Delivery time') },
    { value: 'pickup_time', label: t('PICKUP_TIME', 'Pickup time') },
    { value: 'preparation_time', label: t('PREPARATION_TIME', 'Preparation time') }
  ]
  return (
    <Select
      label={t('TIME', 'Time')}
      options={delayOptions}
      value={value}
      onValueChange={delay => {
        setValue(delay)
        handleChangeDelay?.(delay)
      }}
    />
  )
}
