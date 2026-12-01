import React, { useEffect, useState } from 'react'
import { useLanguage, useUtils } from '../../../../../index'
import { useTheme } from 'styled-components'
import { Button } from '../Product/Button'
import { useSearchFieldQuery } from '../../../hooks/useSearchFieldQuery'
import { PickerPagination, PickerSearchField } from './picker-controls'
import { Skeleton } from '../Product/Feedback'
import { PaginationWrapper } from '../../../styles/MultiSelect/styles'

import {
  Container,
  SearchBarWrapper,
  ButtonGroup,
  BusinessesContainer,
  BusinessWrapper,
  WrapperImage,
  Image
} from './select-businesses-styles'
import { Checkbox } from '../../../styles/Checkbox'

export const SelectBusinesses = (props) => {
  const {
    isSkeleton,
    isAddMode,
    isDisabled,
    isLocked, // redesign bugs F opt-in, freezes checkboxes and bulk buttons (isDisabled only rules Save)
    allBusinesses,
    handleSelectBusiness,
    selectedBusinessIds,
    handleSelectAllBusinesses,
    handleSelectNoneBusinesses,
    handleUpdateClick,
    handleAddClick,
    searchBusinesses,
    handleChangeBusinessPage,
    handleChangeBusinessPageSize,
    businessesPaginationProps
  } = props

  const isServerSide = !!searchBusinesses
  const theme = useTheme()
  const [, t] = useLanguage()
  const [{ optimizeImage }] = useUtils()

  const [searchValue, setSearchValue] = useState(null)
  const [filteredBusinesses, setFilteredBusinesses] = useState([])

  useEffect(() => {
    if (isServerSide) return
    let _filteredBusinesses = []
    if (searchValue) {
      _filteredBusinesses = allBusinesses.filter(business => business?.name?.toLowerCase().includes(searchValue?.toLowerCase()))
    } else {
      _filteredBusinesses = [...(allBusinesses || [])]
    }
    setFilteredBusinesses(_filteredBusinesses)
  }, [searchValue, allBusinesses, isServerSide])

  const searchQuery = useSearchFieldQuery(isServerSide ? undefined : searchValue, val => {
    if (isServerSide) searchBusinesses(val ?? '')
    else setSearchValue(val)
  }, isServerSide ? undefined : 0)

  const displayBusinesses = isServerSide ? allBusinesses : filteredBusinesses

  return (
    <Container>
      <SearchBarWrapper>
        <PickerSearchField
          placeholder={t('SEARCH', 'Search')}
          query={searchQuery}
        />
      </SearchBarWrapper>
      <ButtonGroup>
        <Button
          variant='secondary'
          disabled={isLocked}
          onClick={() => handleSelectAllBusinesses()}
        >
          {t('SELECT_ALL', 'Select all')}
        </Button>
        <Button
          variant='secondary'
          disabled={isLocked}
          onClick={() => handleSelectNoneBusinesses()}
        >
          {t('SELECT_NONE', 'Select none')}
        </Button>
      </ButtonGroup>
      <BusinessesContainer>
        {isSkeleton
          ? (
              [...Array(10).keys()].map(i => (
            <BusinessWrapper key={i}>
              <Skeleton size='var(--od-x-icon-md)' block='var(--od-x-icon-md)' shape='box' />
              <WrapperImage isSkeleton>
                <Skeleton size='100%' block='100%' shape='box' />
              </WrapperImage>
              <p><Skeleton size='calc(var(--od-x-entity-thumb) * 2 + var(--od-x-icon-md))' /></p>
            </BusinessWrapper>
              ))
            )
          : (
              displayBusinesses?.map(business => (
            <BusinessWrapper
              key={business.id}
            >
              <Checkbox
                aria-label={business?.name}
                checked={selectedBusinessIds.includes(business.id)}
                disabled={isLocked}
                onChange={e => handleSelectBusiness(business.id, e.target.checked)}
              />
              <WrapperImage>
                <Image bgimage={optimizeImage(business?.logo || theme.images?.dummies?.businessLogo, 'h_50,c_limit')} />
              </WrapperImage>
              <p>{business?.name}</p>
            </BusinessWrapper>
              ))
            )}
      </BusinessesContainer>
      {businessesPaginationProps && businessesPaginationProps?.totalPages > 1 && (
        <PaginationWrapper>
          <PickerPagination
            page={businessesPaginationProps.currentPage}
            pageSize={businessesPaginationProps.pageSize}
            pageCount={businessesPaginationProps.totalPages}
            total={businessesPaginationProps.totalItems}
            onPageChange={handleChangeBusinessPage}
            onPageSizeChange={handleChangeBusinessPageSize}
          />
        </PaginationWrapper>
      )}
      <Button
        variant='primary'
        disabled={isDisabled}
        onClick={() => {
          isAddMode ? handleAddClick() : handleUpdateClick()
        }}
      >
        {isAddMode ? t('ADD', 'Add') : t('SAVE', 'Save')}
      </Button>
    </Container>
  )
}
