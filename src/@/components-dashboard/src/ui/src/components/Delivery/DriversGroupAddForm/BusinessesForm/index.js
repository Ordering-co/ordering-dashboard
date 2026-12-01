import React from 'react'
import { useLanguage } from '../../../../../../index'

import { BusinessesPickList } from '../../DriversGroupBusinesses/BusinessesPickList'

export const BusinessesForm = (props) => {
  const [, t] = useLanguage()

  return (
    <div>
      <h2>{t('BUSINESSES', 'Businesses')}</h2>
      {/* (P-2 of batch R): the add form's «Select at least one business.» above the list it describes */}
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
        selectionError={props.fieldErrors?.business}
        storeReturnPath={props.storeReturnPath}
        createdBusinessId={props.createdBusinessId}
        focusReturnedStore={props.focusReturnedStore}
        showPageInput
        hideLegend
      />
    </div>
  )
}
