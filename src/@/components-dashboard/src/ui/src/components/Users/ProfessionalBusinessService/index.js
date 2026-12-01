import React, { useEffect, useState } from 'react'
import { ChevronRight, Square, SquareCheck } from '../../Shared/Icon'
import {
  useLanguage,
  useUtils,
  ProfessionalBusinessService as ProfessionalBusinessServiceController
} from '../../../../../index'
import { SideBar } from '../../Shared'
import { AlertDialog, Button, InlineNotice, Pagination, SearchField, Skeleton } from '../../Shared/Product'
import { useSearchFieldQuery } from '../../../hooks/useSearchFieldQuery'
import { useTheme } from 'styled-components'
import { ProfessionalServices } from '../ProfessionalServices'
import {
  BrandBUSIDetailContainer,
  SearchWrapper,
  BusinessListWrapper,
  BusinessItemContainer,
  WrapperImage,
  Image,
  BusinessName,
  SelectButtonGroup,
  CheckWrapper
} from './styles'

const PAGE_SIZES = [10, 25, 50]

const ProfessionalBusinessServiceUI = (props) => {
  const {
    searchValue,
    onSearch,
    businessList,
    handleChangeCheckBox,
    businessIds,
    setExtraOpen,
    handleUpdateBusinessIds,
    userServiceList,
    user,
    handleUpdateServices,
    extraSelected,
    setExtraSelected
  } = props
  const [, t] = useLanguage()
  const [{ optimizeImage }] = useUtils()
  const theme = useTheme()

  const searchField = useSearchFieldQuery(searchValue, onSearch)
  const { businesses, error, loading } = businessList

  const failed = !loading && (Array.isArray(error) ? error.length > 0 : Boolean(error))

  // Change page
  const [currentPage, setCurrentPage] = useState(1)
  const [pagesPerPage, setPagesPerPage] = useState(10)
  const currentBusinesses = businesses.slice((currentPage - 1) * pagesPerPage, currentPage * pagesPerPage)

  // Get current business
  const [selectedBusinessId, setSelectedBusinessId] = useState(null)
  const [alertState, setAlertState] = useState({ open: false, content: [] })

  const handleOpenService = (businessId) => {
    if (businessId) {
      setSelectedBusinessId(businessId)
      setExtraSelected(null)
      setExtraOpen(true)
    } else {
      setSelectedBusinessId(null)
      setExtraOpen(false)
    }
  }

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const handleSelectAllBusinesses = (index) => {
    if (index && businessList?.businesses?.length) {
      const ids = businessList.businesses.reduce((prev, current) => [...prev, current.id], [])
      handleUpdateBusinessIds(ids)
      return
    }
    handleOpenService(null)
    handleUpdateBusinessIds([])
  }

  const handleChangePage = (page) => {
    setCurrentPage(page)
  }

  const handleChangePageSize = (pageSize) => {
    const expectedPage = Math.ceil(((currentPage - 1) * pagesPerPage + 1) / pageSize)
    setCurrentPage(expectedPage)
    setPagesPerPage(pageSize)
  }

  const handleClickItem = (e, businessId) => {
    if (e.target.closest('.check-box')) return
    if (!businessIds?.includes(businessId)) {
      setAlertState({ open: true, content: t('YOU_NEED_TO_SELECT_BUSINESS', 'You need to select a business') })
      return
    }
    handleOpenService(businessId)
  }

  const handleClickCheckBox = (businessId) => {
    handleChangeCheckBox && handleChangeCheckBox(businessId)
    if (businessIds?.includes(businessId) && businessId === selectedBusinessId) handleOpenService(null)
  }

  useEffect(() => {
    if (searchValue) setCurrentPage(1)
  }, [searchValue])

  useEffect(() => {
    if (extraSelected) setSelectedBusinessId(null)
  }, [extraSelected])

  return (
    <>
      <BrandBUSIDetailContainer>
        <SearchWrapper>
          <SearchField
            value={searchField.value}
            onChange={searchField.onChange}
            onClear={searchField.onClear}
            inputRef={searchField.inputRef}
            label={t('SEARCH', 'Search')}
            placeholder={t('SEARCH', 'Search')}
            clearLabel={t('CLEAR_SEARCH', 'Clear search')}
          />
        </SearchWrapper>
        {loading
          ? (
          <BusinessListWrapper aria-busy='true'>
            <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
            {
              [...Array(5).keys()].map(i => (
                <BusinessItemContainer key={i}>
                  <CheckWrapper>
                    <Skeleton size='var(--od-x-icon)' block='var(--od-x-icon)' shape='box' />
                    <label>
                      <WrapperImage>
                        <Skeleton className='d-flex h-100' />
                      </WrapperImage>
                      <BusinessName>
                        <Skeleton size='60%' />
                      </BusinessName>
                    </label>
                  </CheckWrapper>
                  <Skeleton size='var(--od-x-icon)' block='var(--od-x-icon)' shape='box' />
                </BusinessItemContainer>
              ))
            }
          </BusinessListWrapper>
            )
          : (
          <BusinessListWrapper>
            {failed && (
              <InlineNotice tone='danger' role='alert'>
                {t('PROFESSIONALS_STORES_LOAD_ERROR', "We couldn't load the stores.")}
              </InlineNotice>
            )}
            <SelectButtonGroup>
              <Button
                variant='secondary'
                disabled={businesses.length === 0}
                onClick={() => handleSelectAllBusinesses(true)}
              >
                {t('SELECT_ALL', 'Select all')}
              </Button>
              <Button
                variant='secondary'
                onClick={() => handleSelectAllBusinesses(false)}
              >
                {t('SELECT_NONE', 'Select none')}
              </Button>
            </SelectButtonGroup>
            {currentBusinesses.map(business => (
              <BusinessItemContainer
                key={business.id}
                onClick={(e) => handleClickItem(e, business?.id)}
                active={business.id === selectedBusinessId}
                notAllow={!businessIds?.includes(business?.id)}
              >
                <CheckWrapper>
                  <span className='check-box' onClick={() => handleClickCheckBox(business.id)}>
                    {businessIds?.includes(business.id)
                      ? (
                      <SquareCheck className='active' />
                        )
                      : (
                      <Square />
                        )}
                  </span>
                  <label htmlFor={business?.id}>
                    <WrapperImage>
                      <Image bgimage={optimizeImage(business?.logo || theme.images?.dummies?.businessLogo)} />
                    </WrapperImage>
                    <BusinessName>{business?.name}</BusinessName>
                  </label>
                </CheckWrapper>
                <ChevronRight />
              </BusinessItemContainer>
            ))}
            {!failed && businesses.length === 0 && (
              <InlineNotice tone='info'>
                {searchValue
                  ? t('PROFESSIONALS_NO_STORES', 'No stores match this search')
                  : t('AD_BANNERS_NO_BUSINESSES', 'No businesses found.')}
              </InlineNotice>
            )}
            {businesses.length > 0 && (
              <Pagination
                page={currentPage}
                pageSize={pagesPerPage}
                total={businesses.length}
                pageSizeOptions={PAGE_SIZES}
                onPageChange={handleChangePage}
                onPageSizeChange={handleChangePageSize}
                showPageInput
                label={t('PAGINATION', 'Pagination')}
                previousLabel={t('PREVIOUS_PAGE', 'Previous page')}
                nextLabel={t('NEXT_PAGE', 'Next page')}
                pageSizeLabel={t('ITEMS_PER_PAGE', 'Items per page')}
                pageLabel={t('PAGE', 'Page')}
                pageOfLabel={(pages) => t('PAGE_OF_TOTAL', 'of _total_').replace('_total_', String(pages))}
                pageStatusLabel={(page, pages) => t('PAGE_STATUS', 'Page _page_ of _total_').replace('_page_', String(page)).replace('_total_', String(pages))}
                rangeLabel={(from, to, total) => t('SHOWING_RANGE', 'Showing _from_–_to_ of _total_').replace('_from_', String(from)).replace('_to_', String(to)).replace('_total_', String(total))}
              />
            )}
          </BusinessListWrapper>
            )}
      </BrandBUSIDetailContainer>
      {selectedBusinessId && (
        <SideBar
          sidebarId='user_service'
          defaultSideBarWidth={500}
          isBorderShow
          IconTop='30px'
          open={selectedBusinessId}
          onClose={() => handleOpenService()}
        >
          <ProfessionalServices
            businessId={selectedBusinessId}
            services={userServiceList?.services}
            userId={user.id}
            handleUpdateServices={handleUpdateServices}
          />
        </SideBar>
      )}
      <AlertDialog
        title={t('BUSINESS_AND_SERVICES', 'Business & Services')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={() => closeAlert()}
      />
    </>
  )
}

export const ProfessionalBusinessService = (props) => {
  const professionalBusinessServiceProps = {
    ...props,
    UIComponent: ProfessionalBusinessServiceUI,
    propsToFetch: ['id', 'name', 'logo'],
    isSearchByName: true
  }
  return <ProfessionalBusinessServiceController {...professionalBusinessServiceProps} />
}
