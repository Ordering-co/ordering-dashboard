import React, { useState } from 'react'
import { ArrowLeft, Info, MapPin, Menu, Search, ShoppingCart, Star, UserRound } from '../../Shared/Icon'
import { useLanguage, useSession, useUtils, useConfig } from '../../../../../index'
import { useTheme } from 'styled-components'
import { DragScroll } from '../../Shared'
import { SearchField } from '../../Shared/Product'
import { Button } from '../../Shared/Product/Button'
import { useWindowSize } from '../../../hooks/useWindowSize'
import { useSearchFieldQuery } from '../../../hooks/useSearchFieldQuery'

import {
  Container,
  DesktopHeader,
  DesktopBackground,
  ProductInfoModalPreview,
  MobileContentMask,
  Contentheader,
  HeaderLogo,
  HeaderInfo,
  AddressWrapper,
  MomentWrapper,
  OrderTypeWrapper,
  CartWrapper,
  UserWrapper,
  ContentWrapper,
  BusinessInfoContainer,
  BusinessInfoContent,
  BusinessInfo,
  BusinessInfoItem,
  BusinessDetail,
  BusinessContainer,
  BusinessContent,
  WrapperBusinessLogo,
  BusinessLogo,
  BusinessMoreDetail,
  BusinessProductContainer,
  BusinessProductListWrapper,
  BusinessCartWrapper,
  CategoryWrapper,
  Tab,
  CardContainer,
  CardInfo,
  PriceWrapper,
  WrapLogo,
  CardLogo,
  SoldOut,
  BusinessProductList,
  ProductsListing,
  WrapAllCategories,
  BusinessCartContent,
  EmptyCart,
  EmptyBtnWrapper,
  MobileHeaderWrapper,
  MobileCartViewWrapper
} from './styles'
import { getMaxProductAmount } from '../../../../../utils/maxProductAmount'

const BusinessPreviewSearch = () => {
  const [, t] = useLanguage()
  const [searchValue, setSearchValue] = useState('')
  const searchField = useSearchFieldQuery(searchValue, setSearchValue)
  const searchLabel = t('SEARCH', 'Search')

  return (
    <SearchField
      value={searchField.value}
      onChange={searchField.onChange}
      onClear={searchField.onClear}
      inputRef={searchField.inputRef}
      label={searchLabel}
      placeholder={searchLabel}
      clearLabel={t('CLEAR_SEARCH', 'Clear search')}
    />
  )
}

export const BusinessPreview = (props) => {
  const {
    business,
    isMobileView
  } = props

  const [, t] = useLanguage()
  const theme = useTheme()
  const [sessionState] = useSession()
  const [{ configs }] = useConfig()
  const { width } = useWindowSize()
  const [{ parsePrice, parseDistance, optimizeImage }] = useUtils()
  const [selectedCategory, setSelectedCateogry] = useState({ id: 'all' })
  const isWhiteLabel = configs?.white_label_module?.value
  const configTypes = configs?.order_types_allowed?.value?.split('|').map(value => Number(value)) || []
  const isDeliveryPreview = configTypes.includes(1) && (configs?.default_order_type?.value ?? 'delivery') === 'delivery'

  let pos = { top: 0, left: 0, x: 0, y: 0 }
  const ele = document.getElementById('product_mobile_view')

  const types = ['food', 'laundry', 'alcohol', 'groceries']

  const mouseDownHandler = (e) => {
    if (!isMobileView) return
    ele.style.cursor = 'grabbing'
    ele.style.userSelect = 'none'
    pos = {
      left: ele.scrollLeft,
      top: ele.scrollTop,
      x: e.clientX,
      y: e.clientY
    }
    document.addEventListener('mousemove', mouseMoveHandler)
    document.addEventListener('mouseup', mouseUpHandler)
  }

  const mouseMoveHandler = (e) => {
    const dx = e.clientX - pos.x
    const dy = e.clientY - pos.y
    ele.scrollTop = pos.top - dy
    ele.scrollLeft = pos.left - dx
  }

  const mouseUpHandler = () => {
    document.removeEventListener('mousemove', mouseMoveHandler)
    document.removeEventListener('mouseup', mouseUpHandler)
    ele.style.cursor = 'grab'
    ele.style.removeProperty('user-select')
  }

  const getBusinessType = () => {
    if (Object.keys(business).length <= 0) return t('GENERAL', 'General')
    const _types = []
    types.forEach(type => business[type] && _types.push(
      t(`BUSINESS_TYPE_${type?.replace(/\s/g, '_')?.toUpperCase()}`, type)
    ))
    return _types.join(', ')
  }

  const convertHoursToMinutes = (time) => {
    const [, t] = useLanguage()
    if (!time) return '0min'
    const [hour, minute] = time.split(':')
    const result = (parseInt(hour, 10) * 60) + parseInt(minute, 10)
    return `${result}${t('MIN', 'min')}`
  }

  return (
    <Container
      isMobileView={isMobileView}
    >
      {!isMobileView && (
        <DesktopHeader>
          <div />
          <div />
          <div />
        </DesktopHeader>
      )}
      <DesktopBackground
        isMobileView={isMobileView}
      >
        <ProductInfoModalPreview
          isMobileView={isMobileView}
          src={theme.images.general.mobileCase}
        >
          <MobileContentMask
            isMobileView={isMobileView}
            src={theme.images.general.mobileMask}
            id='product_mobile_view'
            onMouseDown={mouseDownHandler}
          >
            {
              (!isMobileView && width > 650) && (
                <Contentheader>
                  {!isWhiteLabel && (
                    <HeaderLogo>
                      <img alt='Logotype' width='120px' height='30px' src={theme?.images?.logos?.logotype} loading='lazy' />
                    </HeaderLogo>
                  )}
                  <HeaderInfo>
                    <AddressWrapper>
                      <MapPin />
                      <span>New York</span>
                    </AddressWrapper>
                    <MomentWrapper>
                      <span>{t('ASAP_ABBREVIATION', 'ASAP')}</span>
                    </MomentWrapper>
                    <OrderTypeWrapper>
                      <span>{isDeliveryPreview ? t('DELIVERY', 'Delivery') : t('PICKUP', 'Pickup')}</span>
                    </OrderTypeWrapper>
                  </HeaderInfo>
                  <CartWrapper>
                    <ShoppingCart />
                    <span>0</span>
                  </CartWrapper>
                  <UserWrapper>
                    <Menu />
                    <div>
                      {sessionState?.user?.photo
                        ? (
                        <img src={sessionState?.user?.photo} />
                          )
                        : (
                        <UserRound />
                          )}
                    </div>
                  </UserWrapper>
                </Contentheader>
              )
            }
            <ContentWrapper>
              {!isMobileView && (
                <BusinessInfoContainer isMobileView={isMobileView}>
                  <BusinessInfoContent>
                    <BusinessInfo className='info'>
                      <BusinessInfoItem>
                        <h2 className='bold'>{business?.name}</h2>
                        <p className='type'>{getBusinessType()}</p>
                        <BusinessDetail>
                          {isDeliveryPreview && (
                            <>
                              <h5>
                                <span>{t('DELIVERY_FEE', 'Delivery fee')}</span>
                                {business && parsePrice(business?.delivery_price || 0)}
                              </h5>
                              <span className='dot'>•</span>
                            </>
                          )}
                          {isDeliveryPreview
                            ? (
                            <>
                              <h5>
                                {convertHoursToMinutes(business?.delivery_time)}
                              </h5>
                              <span className='dot'>•</span>
                            </>
                              )
                            : (
                            <>
                              <h5>
                                {convertHoursToMinutes(business?.pickup_time)}
                              </h5>
                              <span className='dot'>•</span>
                            </>
                              )}
                          <h5>
                            {parseDistance(business?.distance || 0)}
                          </h5>
                          <span className='dot'>•</span>
                          <div className='review'>
                            <Star className='start' />
                            <p>{business?.reviews?.total}</p>
                          </div>
                        </BusinessDetail>
                        <div className='preorder-Reviews'>
                          <span>{t('PREORDER', 'Preorder')}</span>
                          <span className='dot'>•</span>
                          {business.reviews?.reviews && <span>{t('REVIEWS', 'Reviews')}</span>}
                        </div>
                      </BusinessInfoItem>
                    </BusinessInfo>
                  </BusinessInfoContent>
                  <BusinessPreviewSearch />
                </BusinessInfoContainer>
              )}
              {isMobileView && (
                <MobileHeaderWrapper>
                  <ArrowLeft />
                  <Search />
                </MobileHeaderWrapper>
              )}
              <BusinessContainer bgimage={business?.header} id='container' isClosed={!business?.open} isMobileView={isMobileView}>
                {!business?.open && <h1>{t('CLOSED', 'Closed')}</h1>}
                {!isMobileView && (
                  <BusinessContent>
                    <WrapperBusinessLogo>
                      <BusinessLogo bgimage={optimizeImage(business?.logo || theme.images?.dummies?.businessLogo, 'h_200,c_limit')} />
                    </WrapperBusinessLogo>
                  </BusinessContent>
                )}
                <BusinessMoreDetail>
                  <Info />
                </BusinessMoreDetail>
              </BusinessContainer>
              {isMobileView && (
                <WrapperBusinessLogo isMobileView={isMobileView}>
                  <BusinessLogo bgimage={optimizeImage(business?.logo || theme.images?.dummies?.businessLogo, 'h_200,c_limit')} />
                </WrapperBusinessLogo>
              )}
              {isMobileView && (
                <BusinessInfoContent>
                  <BusinessInfo className='info'>
                    <BusinessInfoItem>
                      <h2 className='bold'>{business?.name}</h2>
                      <p className='type'>{getBusinessType()}</p>
                      <BusinessDetail>
                        {isDeliveryPreview && (
                          <>
                            <h5>
                              <span>{t('DELIVERY_FEE', 'Delivery fee')}</span>
                              {business && parsePrice(business?.delivery_price || 0)}
                            </h5>
                            <span className='dot'>•</span>
                          </>
                        )}
                        {isDeliveryPreview
                          ? (
                          <>
                            <h5>
                              {convertHoursToMinutes(business?.delivery_time)}
                            </h5>
                            <span className='dot'>•</span>
                          </>
                            )
                          : (
                          <>
                            <h5>
                              {convertHoursToMinutes(business?.pickup_time)}
                            </h5>
                            <span className='dot'>•</span>
                          </>
                            )}
                        <h5>
                          {parseDistance(business?.distance || 0)}
                        </h5>
                        <span className='dot'>•</span>
                        <div className='review'>
                          <Star className='start' />
                          <p>{business?.reviews?.total}</p>
                        </div>
                      </BusinessDetail>
                      <div className='preorder-Reviews'>
                        <span>{t('PREORDER', 'Preorder')}</span>
                        <span className='dot'>•</span>
                        {business.reviews?.reviews && <span>{t('REVIEWS', 'Reviews')}</span>}
                      </div>
                    </BusinessInfoItem>
                  </BusinessInfo>
                </BusinessInfoContent>
              )}
              <BusinessProductContainer>
                <BusinessProductListWrapper isMobileView={isMobileView}>
                  <CategoryWrapper className='order_status_filter'>
                    <DragScroll>
                      {business?.categories?.length > 0 && [{ id: 'all', name: t('ALL', 'All') }, ...business?.categories].map((category, i) => (
                        <Tab
                          key={i}
                          active={category?.id === selectedCategory?.id}
                          onClick={() => setSelectedCateogry(category)}
                        >
                          {category?.name}
                        </Tab>
                      ))}
                    </DragScroll>
                  </CategoryWrapper>
                  <BusinessProductList>
                    {selectedCategory?.id !== 'all' && (
                      <ProductsListing>
                        {
                          selectedCategory?.products?.map(product => (
                            <SingleProductCard
                              key={product?.id}
                              isSoldOut={(product.inventoried && !product.quantity)}
                              product={product}
                              isMobileView={isMobileView}
                            />
                          ))
                        }
                      </ProductsListing>
                    )}
                    {
                      selectedCategory?.id === 'all' && business?.categories?.map((category, i) => {
                        return (
                          <React.Fragment key={i}>
                            {
                              category?.products?.length > 0 && (
                                <WrapAllCategories id={`category${category?.id}`}>
                                  <div className='category-title'>
                                    {
                                      category?.image && (
                                        <img src={category.image} />
                                      )
                                    }
                                    <h3>{category?.name}</h3>
                                  </div>
                                  <ProductsListing>
                                    {
                                      category?.products?.map(product => (
                                        <SingleProductCard
                                          key={product?.id}
                                          isSoldOut={product.inventoried && !product.quantity}
                                          product={product}
                                          isMobileView={isMobileView}
                                        />
                                      ))
                                    }
                                  </ProductsListing>
                                </WrapAllCategories>
                              )
                            }
                          </React.Fragment>
                        )
                      })
                    }
                  </BusinessProductList>
                </BusinessProductListWrapper>
                <BusinessCartWrapper isMobileView={isMobileView}>
                  <BusinessCartContent>
                    <EmptyCart>
                      <div className='empty-content'>
                        <ShoppingCart />
                        <p>{t('ADD_PRODUCTS_IN_YOUR_CART', 'Add products in your cart')}</p>
                      </div>
                      <EmptyBtnWrapper>
                        <span>$0.00</span>
                        <Button>{t('EMPTY_CART', 'Empty cart')}</Button>
                      </EmptyBtnWrapper>
                    </EmptyCart>
                  </BusinessCartContent>
                </BusinessCartWrapper>
              </BusinessProductContainer>
            </ContentWrapper>
            {isMobileView && (
              <MobileCartViewWrapper>
                <span>{parsePrice(0)}</span>
                <Button variant='primary'>{t('VIEW_CART', 'View cart')}</Button>
              </MobileCartViewWrapper>
            )}
          </MobileContentMask>
        </ProductInfoModalPreview>
      </DesktopBackground>
    </Container>
  )
}

const SingleProductCard = (props) => {
  const { product, isSoldOut, isMobileView } = props

  const theme = useTheme()
  const [, t] = useLanguage()
  const [stateConfig] = useConfig()
  const [{ parsePrice, optimizeImage }] = useUtils()

  const editMode = typeof product?.code !== 'undefined'

  // The preview cart is always empty, so only the product's own limits apply
  const removeToBalance = editMode ? product?.quantity : 0

  const maxCartProductConfig = getMaxProductAmount(stateConfig.configs) + removeToBalance

  let maxCartProductInventory = (product?.inventoried ? product?.quantity : undefined) + removeToBalance
  maxCartProductInventory = !isNaN(maxCartProductInventory) ? maxCartProductInventory : maxCartProductConfig

  const maxProductQuantity = Math.min(maxCartProductConfig, maxCartProductInventory)

  return (
    <CardContainer
      soldOut={isSoldOut || maxProductQuantity <= 0}
      isMobileView={isMobileView}
    >
      <CardInfo soldOut={isSoldOut || maxProductQuantity <= 0}>
        <h1>{product?.name}</h1>
        <PriceWrapper>
          <span>{parsePrice(product?.price)}</span>
        </PriceWrapper>
        <p>{product?.description}</p>
      </CardInfo>
      <WrapLogo>
        <CardLogo
          className='image'
          soldOut={isSoldOut || maxProductQuantity <= 0}
          bgimage={optimizeImage(product?.images || theme.images?.dummies?.product, 'h_200,c_limit')}
        />
      </WrapLogo>
      {(isSoldOut || maxProductQuantity <= 0) && <SoldOut>{t('SOLD_OUT', 'SOLD OUT')}</SoldOut>}
    </CardContainer>
  )
}
