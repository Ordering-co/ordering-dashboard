import React from 'react'
import { Button, TextField } from '../../Shared/Product'
import { useLanguage } from '../../../../../index'
import { Businesses } from './Businesses'
import {
  AddBannerContainer,
  FormController,
  BusinessesWrapper
} from './styles'

export const AddBanner = (props) => {
  const {
    changesState,
    handleChangeItem,
    handleAddBanner,
    actionState,
    businessList,
    selectedBusinessIds,
    handleSelectBusiness,
    handleSelectAllBusiness,
    handleChangeBusinessPage,
    searchBusinesses,
    defaultPosition
  } = props

  const [, t] = useLanguage()

  return (
    <AddBannerContainer>
      <FormController>
        <TextField
          label={t('NAME', 'Name')}
          defaultValue={changesState.changes?.name || ''}
          onChange={name => handleChangeItem({ name })}
        />
      </FormController>
      {(defaultPosition === 'web_business_page' || defaultPosition === 'app_business_page') && (
        <BusinessesWrapper>
          <p>{t('BUSINESSES', 'Businesses')}</p>
          <Businesses
            isAddMode
            actionState={actionState}
            businessList={businessList}
            selectedBusinessIds={selectedBusinessIds}
            handleSelectBusiness={handleSelectBusiness}
            handleSelectAllBusiness={handleSelectAllBusiness}
            handleChangeBusinessPage={handleChangeBusinessPage}
            searchBusinesses={searchBusinesses}
          />
        </BusinessesWrapper>
      )}
      <Button
        variant='primary'
        disabled={Object.keys(changesState.changes).length === 0 || changesState.loading}
        onClick={() => handleAddBanner()}
      >
        {t('ADD', 'Add')}
      </Button>
    </AddBannerContainer>
  )
}
