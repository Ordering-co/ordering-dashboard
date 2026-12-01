import React from 'react'
import { useLanguage } from '../../../../../index'

import { Button } from '../../Shared/Product'
import { BusinessesPickList } from './BusinessesPickList'
import './drivers-group-businesses.css'

export const DriversGroupBusinesses = (props) => {
  const {
    driversGroupState,
    actionState,
    changesState,
    handleUpdateDriversGroup,
    handleAddDriversGroup,
    actionDisabled
  } = props

  const [, t] = useLanguage()

  const onSubmit = (event) => {
    event.preventDefault()
    if (actionState?.loading) return // redesign (AD-1): a busy Save does not send twice
    if (driversGroupState.driversGroup) {
      handleUpdateDriversGroup(changesState)
    } else {
      handleAddDriversGroup()
    }
  }

  return (
    <form
      className='gpb-root'
      data-tour='tour_select_business'
      data-disabled={actionDisabled ? '' : undefined}
      onSubmit={onSubmit}
    >
      <BusinessesPickList
        businesses={props.businesses}
        handleSelectBusiness={props.handleSelectBusiness}
        actionState={props.actionState}
        handleSelectAllBusiness={props.handleSelectAllBusiness}
        selectedBusinessIds={props.selectedBusinessIds}
        businessesLoading={props.businessesLoading}
        businessesError={props.businessesError}
        searchBusinesses={props.searchBusinesses}
        handleChangeBusinessPage={props.handleChangeBusinessPage}
        handleChangeBusinessPageSize={props.handleChangeBusinessPageSize}
        businessesPaginationProps={props.businessesPaginationProps}
        storeReturnPath={props.storeReturnPath}
        createdBusinessId={props.createdBusinessId}
        focusReturnedStore={props.focusReturnedStore}
        unsavedChanges={Boolean(driversGroupState.driversGroup) && Object.keys(changesState).length > 0}
      />
      <Button
        variant='primary'
        type='submit'
        disabled={Object.keys(changesState).length === 0}
        busy={Boolean(actionState?.loading)}
      >
        {driversGroupState.driversGroup ? t('SAVE', 'Save') : t('ADD', 'Add')}
      </Button>
    </form>
  )
}
