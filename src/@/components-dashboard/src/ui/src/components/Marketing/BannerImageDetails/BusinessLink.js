import React from 'react'
import { InlineNotice, Skeleton } from '../../Shared/Product'
import { useLanguage, useUtils } from '../../../../../index'
import { useTheme } from 'styled-components'
import { Circle, CircleDot } from '../../Shared/Icon'
import { MarketingPagination } from '../MarketingPagination'
import { MarketingSearch } from '../MarketingSearch'
import {
  BusinessListWrapper,
  BusinessItemContainer,
  WrapperImage,
  BusinessName,
  Image,
  SearchBarWrapper,
  RadioButton
} from './styles'

export const BusinessLink = (props) => {
  const {
    searchValue,
    onSearch,
    businessList,
    selectedBusinessId,
    setSelectedBusinessId,
    handleChangeBusinessPage
  } = props

  const [, t] = useLanguage()
  const [{ optimizeImage }] = useUtils()
  const theme = useTheme()
  const { businesses, error, loading, pagination } = businessList
  const failed = !loading && (Array.isArray(error) ? error.length > 0 : Boolean(error))

  return (
    <>
      <SearchBarWrapper>
        <MarketingSearch search={searchValue} onSearch={onSearch} />
      </SearchBarWrapper>
      {loading
        ? (
        <BusinessListWrapper aria-busy='true'>
          <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
          {[...Array(10).keys()].map(i => (
            <BusinessItemContainer key={i}>
              <Skeleton shape='box' size='var(--od-x-icon-md)' block='var(--od-x-icon-md)' />
              <WrapperImage>
                <Skeleton shape='box' block='100%' />
              </WrapperImage>
              <BusinessName>
                <Skeleton size='calc(var(--od-space-10) * 2 + var(--od-space-5))' />
              </BusinessName>
            </BusinessItemContainer>
          ))}
        </BusinessListWrapper>
          )
        : (
        <BusinessListWrapper>
          {failed && (
            <InlineNotice tone='danger' role='alert'>
              {t('AD_BANNERS_BUSINESSES_ERROR', "We couldn't load the businesses.")}
            </InlineNotice>
          )}
          {businesses.map(business => (
            <BusinessItemContainer key={business.id}>
              <RadioButton
                onClick={() => setSelectedBusinessId(business.id)}
              >
                {selectedBusinessId === business.id
                  ? (
                  <CircleDot color={theme.colors.primary} />
                    )
                  : (
                  <Circle color={theme.colors.secundaryLight} />
                    )}
              </RadioButton>
              <WrapperImage>
                <Image bgimage={optimizeImage(business?.logo || theme.images?.dummies?.businessLogo, 'h_40,c_limit')} />
              </WrapperImage>
              <BusinessName>{business?.name}</BusinessName>
            </BusinessItemContainer>
          ))}
          {!failed && businesses.length === 0 && (
            <InlineNotice tone='info'>
              {searchValue
                ? t('PROFESSIONALS_NO_STORES', 'No stores match this search')
                : t('AD_BANNERS_NO_BUSINESSES', 'No businesses found.')}
            </InlineNotice>
          )}
        </BusinessListWrapper>
          )}
      {pagination?.total_pages > 1 && (
        <MarketingPagination
          page={pagination.current_page}
          pageSize={pagination.page_size}
          totalPages={pagination.total_pages}
          totalItems={pagination.total}
          onPageChange={handleChangeBusinessPage}
        />
      )}
    </>
  )
}
