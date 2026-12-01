import React, { useState, useEffect } from 'react'
import { useLanguage } from '../../../../../index'
import { useTheme } from 'styled-components'
import { Checkbox, TextField } from '../../Shared/Product'

import {
  Container,
  InputWrapper,
  CheckboxWrapper,
  CheckboxLabel,
  AdvancedOptionContainer,
  DotLine,
  StepItem
} from './styles'

// literal `t('KEY', 'Fallback')` calls: the i18n scanner reads the keys from them (a `t(labelKey, label)` hides them)
const steps = (t) => [
  { name: 'autoassign_max_in_pending', label: t('ORDER_STATUS_PENDING', 'Pending'), image: 'status0' },
  { name: 'autoassign_max_in_accepted_by_business', label: t('ORDER_STATUS_ACCEPTEDBYRESTAURANT', 'Accepted by business'), image: 'status7' },
  { name: 'autoassign_max_in_ready_for_pickup', label: t('ORDER_READY', 'Ready for pickup'), image: 'status4' },
  { name: 'autoassign_max_in_accepted_by_driver', label: t('ORDER_CONFIRMED_ACCEPTED_BY_DRIVER', 'Accepted by driver'), image: 'status8' },
  { name: 'autoassign_max_in_driver_in_business', label: t('ORDER_STATUS_IN_BUSINESS', 'Driver arrived to business'), image: 'status3' },
  { name: 'autoassign_max_in_driver_on_way', label: t('ORDER_DRIVER_ON_WAY', 'Driver on way'), image: 'status8' },
  { name: 'autoassign_max_in_driver_almost_arrived_to_customer', label: t('ORDER_DRIVER_ALMOST_ARRIVED_CUSTOMER', 'Driver almost arrived to customer'), image: 'status19' },
  { name: 'autoassign_max_in_pickup_completed', label: t('ORDER_PICKUP_COMPLETED_BY_DRIVER', 'Pickup completed by driver'), image: 'status9' }
]

export const DriversMarkAsBusy = (props) => {
  const {
    curDriversGroup,
    changesState,
    handleChangesState
  } = props

  const [, t] = useLanguage()
  const theme = useTheme()
  const [isShowAdvancedOption, setIsShowAdvancedOption] = useState(false)

  const handleChangeInput = (e) => {
    const value = e.target.value
    const changeValue = value === '' ? 0 : parseInt(value)
    const regExp = /^[0-9\b]+$/
    if (changeValue === '' || regExp.test(changeValue)) {
      handleChangesState({ [e.target.name]: changeValue })
    }
  }

  useEffect(() => {
    if (typeof changesState?.autoassign_max_in_pending !== 'undefined' || typeof changesState?.autoassign_max_in_accepted_by_business !== 'undefined' ||
      typeof changesState?.autoassign_max_in_ready_for_pickup !== 'undefined' || typeof changesState?.autoassign_max_in_accepted_by_driver !== 'undefined' ||
      typeof changesState?.autoassign_max_in_driver_in_business !== 'undefined' || typeof changesState?.autoassign_max_in_pickup_completed !== 'undefined' ||
      typeof changesState?.autoassign_max_in_driver_almost_arrived_to_customer !== 'undefined' || typeof changesState?.autoassign_max_in_driver_on_way !== 'undefined') {
      setIsShowAdvancedOption(true)
    }
  }, [changesState])

  return (
    <Container>
      <h1>{t('MARK_DRIVER_BUSY', 'Mark Drivers As Busy')}</h1>
      <InputWrapper>
        <TextField
          label={t('MAX_AMOUNT_ORDERS_PER_DRIVER', 'Maximum amount of orders per drivers')}
          name='autoassign_max_orders'
          value={changesState?.autoassign_max_orders ?? curDriversGroup?.autoassign_max_orders ?? ''}
          onChange={(_value, e) => handleChangeInput(e)}
        />
      </InputWrapper>
      <CheckboxWrapper>
        <Checkbox
          checked={isShowAdvancedOption}
          onCheckedChange={checked => setIsShowAdvancedOption(checked)}
        >
          <CheckboxLabel>
            <span>{t('ADVANCED_OPTION', 'Advanced Options')}</span>
            <span>{t('LIMITED_MAX_PER_ORDER_AMOUNT', 'Limited maximum per orders amount status')}</span>
          </CheckboxLabel>
        </Checkbox>
      </CheckboxWrapper>
      {isShowAdvancedOption && (
        <AdvancedOptionContainer>
          <DotLine />
          {steps(t).map(({ name, label, image }, index) => (
            <StepItem key={name}>
              <div className='number'>{index + 1}</div>
              <span>{label}</span>
              <TextField
                aria-label={label}
                name={name}
                value={changesState?.[name] ?? curDriversGroup?.[name] ?? ''}
                onChange={(_value, e) => handleChangeInput(e)}
              />
              <img src={theme.images.order[image]} />
            </StepItem>
          ))}
        </AdvancedOptionContainer>
      )}
    </Container>
  )
}
