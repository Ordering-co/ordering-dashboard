import React, { useState, useEffect } from 'react'
import { useLanguage } from '../../../../../index'
import { useWindowSize } from '../../../hooks/useWindowSize'
import { RadioGroup } from '../../Shared/Product'
import { DriversGroupAutoassignService } from '../DriversGroupAutoassignService'

import { LogisticsContainer } from './styles'

export const DriversGroupsLogisticsService = (props) => {
  const {
    driversGroupState,
    changesState,
    handleChangesState,
    handleParentSidebarMove,
    actionDisabled
  } = props

  const [, t] = useLanguage()
  const { width } = useWindowSize()

  const [openConfig, setOpenConfig] = useState(false)

  useEffect(() => {
    if (width < 1200) {
      handleParentSidebarMove(0)
    } else {
      if (openConfig) handleParentSidebarMove(700)
    }
  }, [width, openConfig])

  useEffect(() => {
    setOpenConfig(false)
  }, [driversGroupState.driversGroup?.id])

  const startStatus = typeof changesState?.orders_group_start_in_status === 'undefined'
    ? driversGroupState.driversGroup?.orders_group_start_in_status
    : changesState.orders_group_start_in_status

  return (
    <LogisticsContainer
      disabled={actionDisabled}
    >
      <RadioGroup
        label={t('WHEN_WOULD_LIKE_AUTOMATIC_ASSIGNMENT', 'When should this automatic assignment process begin?')}
        disabled={actionDisabled}
        value={startStatus ?? null}
        onValueChange={status => handleChangesState({ orders_group_start_in_status: status })}
        options={[
          { value: 7, label: t('ACCEPT_BY_BUSINESS', 'Accepted by the business') },
          { value: 4, label: t('READY_FOR_PICKUP', 'Ready for pickup') }
        ]}
      />
      <DriversGroupAutoassignService {...props} />
    </LogisticsContainer>
  )
}
