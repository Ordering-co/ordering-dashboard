import React, { useMemo } from 'react'
import { useLanguage } from '../../../../../../index'
import { Checkbox, RadioGroup } from '../../../Shared/Product'
import { DriversGroupOrders } from '../../DriversGroupOrders'
import { DriversGroupAutoassign } from '../../DriversGroupAutoassign'
import { DriversMarkAsBusy } from '../../DriversMarkAsBusy'

import {
  LogisticsContainer,
  SubSectionContainer,
  CheckboxContainer,
  HeaderWrapper
} from './styles'

export const AdvancedLogisticsForm = (props) => {
  const {
    driversGroupState,
    changesState,
    handleChangesState,
    useAdvanced,
    handleLogistic
  } = props

  const [, t] = useLanguage()
  // The child editors initialize their timers and assignment mode when shown.
  // Keep that snapshot stable while they edit individual segments.
  const initialSettings = useMemo(() => changesState, [useAdvanced, changesState?.type])

  // the status chosen in this form, else the one the group has
  const startInStatus = changesState?.orders_group_start_in_status ?? driversGroupState.driversGroup?.orders_group_start_in_status

  const startInStatusOptions = [
    { value: 7, label: t('ACCEPT_BY_BUSINESS', 'Accepted by the business') },
    { value: 4, label: t('PREPARATION_COMPLETED', 'Preparation completed') }
  ]

  return (
    <LogisticsContainer>
      <HeaderWrapper>
        <h2>{t('ADVANCED_LOGISTICS', 'Advanced logistics')}</h2>
        <CheckboxContainer>
          <Checkbox
            id='drivers-group-use-advanced-logistic'
            checked={Boolean(useAdvanced)}
            onCheckedChange={handleLogistic}
          >
            {t('USE_ADVANCED_LOGISTICS', 'Use advanced logistics')}
          </Checkbox>
        </CheckboxContainer>
      </HeaderWrapper>
      {useAdvanced && (
        <>
          <RadioGroup
            label={t('ORDERS_GROUP_START_IN_STATUS', 'Start group in status')}
            hideLabel
            options={startInStatusOptions}
            value={startInStatus ?? null}
            onValueChange={status => handleChangesState({ orders_group_start_in_status: status })}
          />
          {changesState?.type === 0 && (
            <SubSectionContainer>
              <DriversGroupOrders {...props} curDriversGroup={initialSettings} />
            </SubSectionContainer>
          )}
          <SubSectionContainer>
            <DriversGroupAutoassign {...props} curDriversGroup={initialSettings} />
          </SubSectionContainer>
          {changesState?.type === 0 && (
            <SubSectionContainer>
              <DriversMarkAsBusy {...props} />
            </SubSectionContainer>
          )}
        </>
      )}
    </LogisticsContainer>
  )
}
