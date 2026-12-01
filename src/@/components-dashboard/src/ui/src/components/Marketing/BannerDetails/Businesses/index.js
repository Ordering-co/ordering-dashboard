import React from 'react'
import { Button, Skeleton } from '../../../Shared/Product'
import { useLanguage } from '../../../../../../index'

import { Checkbox } from '../../../../styles'
import { MarketingPagination } from '../../MarketingPagination'
import { MarketingSearch } from '../../MarketingSearch'

import {
  Container,
  SearchBarWrapper,
  ButtonGroup,
  BusinessesContainer,
  BusinessWrapper,
  WrapperImage,
  Image
} from './styles'

export const Businesses = (props) => {
  const {
    isAddMode,
    businessList,
    handleSelectBusiness,
    actionState,
    handleSelectAllBusiness,
    selectedBusinessIds,
    handleUpdateClick,
    searchBusinesses,
    handleChangeBusinessPage
  } = props

  const [, t] = useLanguage()
  const pagination = businessList?.pagination

  const onSaveBusinesses = () => {
    handleUpdateClick && handleUpdateClick({
      businesses: selectedBusinessIds
    })
  }

  return (
    <Container>
      <SearchBarWrapper>
        <MarketingSearch onSearch={searchBusinesses} />
      </SearchBarWrapper>
      <ButtonGroup>
        <Button
          type='button'
          variant='secondary'
          onClick={() => handleSelectAllBusiness(true)}
        >
          {t('SELECT_ALL', 'Select all')}
        </Button>
        <Button
          type='button'
          variant='secondary'
          onClick={() => handleSelectAllBusiness(false)}
        >
          {t('SELECT_NONE', 'Select none')}
        </Button>
      </ButtonGroup>
      <BusinessesContainer aria-busy={businessList.loading}>
        {businessList.loading
          ? (
              [...Array(10).keys()].map(index => (
            <BusinessWrapper key={index}>
              <Skeleton shape='box' size='var(--od-space-5)' block='var(--od-space-5)' />
              <WrapperImage>
                <Skeleton shape='box' size='var(--od-x-control-height-lg)' block='var(--od-x-control-height-lg)' />
              </WrapperImage>
              <p><Skeleton size='var(--od-x-sk-foot-jump)' /></p>
            </BusinessWrapper>
              ))
            )
          : (
              businessList?.businesses?.map(business => (
            <BusinessWrapper
              key={business.id}
              isDisabed={actionState.loading}
            >
              <Checkbox
                checked={selectedBusinessIds?.includes(business.id)}
                onChange={e => handleSelectBusiness(business.id, e.target.checked)}
              />
              <WrapperImage>
                <Image bgimage={business?.logo} alt='logo' />
              </WrapperImage>
              <p>{business?.name}</p>
            </BusinessWrapper>
              ))
            )}
      </BusinessesContainer>
      {pagination?.total_pages > 1 && (
        <MarketingPagination
          page={pagination.current_page}
          pageSize={pagination.page_size}
          totalPages={pagination.total_pages}
          totalItems={pagination.total}
          onPageChange={handleChangeBusinessPage}
        />
      )}
      {!isAddMode && (
        <Button
          type='button'
          variant='primary'
          disabled={actionState.loading || selectedBusinessIds.length === 0}
          onClick={() => onSaveBusinesses()}
        >
          {t('SAVE', 'Save')}
        </Button>
      )}
    </Container>
  )
}
