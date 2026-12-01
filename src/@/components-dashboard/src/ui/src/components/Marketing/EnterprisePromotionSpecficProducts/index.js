import React, { useEffect, useState } from 'react'
import {
  useLanguage,
  useUtils
} from '../../../../../index'
import { useTheme } from 'styled-components'
import { Store } from '../../Shared/Icon'
import { Button, EmptyState, SelectField } from '../../Shared/Product'
import { SelectBusinessProducts } from '../../Shared'
import { businessIdsOf } from './businessIds'
import './specific-picker.css'

// redesign (create-flow dead end 5): with no business on the offer the picker says so and `onSelectBusinesses` takes the person to the
// businesses section; the draft stays in the form and the host brings them back here (see businessIds.js for which businesses count).
export const EnterprisePromotionSpecficProducts = (props) => {
  const {
    promotionState,
    handleChangeItem,
    onClickDone,
    onSelectBusinesses,
    selectedProductsIds,
    setSelectedProductsIds,
    businessesList
  } = props

  const theme = useTheme()
  const [, t] = useLanguage()
  const [{ optimizeImage }] = useUtils()

  const [chosenSlug, setChosenSlug] = useState(null)

  const businessIds = businessIdsOf(props)
  const businessOptions = businessesList.businesses.filter(business => businessIds.includes(business.id)).map(business => ({
    value: business.slug,
    keywords: [business?.name, business?.city?.name].filter(Boolean),
    label: (
        <span className='odc-promo-pick-option'>
          <img
            className='odc-promo-pick-logo'
            src={optimizeImage(business?.logo || theme.images?.dummies?.businessLogo, 'h_50,c_limit')}
            alt=''
          />
          <span className='odc-promo-pick-name'><b>{business?.name}</b>{business?.city?.name}</span>
        </span>
    )
  }))
  const selectedBusinessSlug = chosenSlug ?? businessOptions[0]?.value ?? null

  useEffect(() => {
    const filteredProducts = []
    Object.values(selectedProductsIds).forEach(product => {
      filteredProducts.push({ id: product.id, include: product.include, is_condition: true })
    })
    handleChangeItem({ products: filteredProducts })
  }, [selectedProductsIds])

  useEffect(() => {
    if (!promotionState?.promotion?.products) return
    const _selectedProductsIds = promotionState?.promotion?.products?.reduce((ids, product) => {
      ids[product.id] = { id: product.id, include: product.pivot.include }
      return ids
    }, {})
    setSelectedProductsIds(_selectedProductsIds)
  }, [])

  return (
    <div className='odc-promo-pick'>
      {selectedBusinessSlug
        ? (
          <>
            <SelectField
              label={t('MOBILE_BUSINESS_LIST_SELECT_RESTAURANT', 'Select Business')}
              placeholder={t('MOBILE_BUSINESS_LIST_SELECT_RESTAURANT', 'Select Business')}
              options={businessOptions}
              value={selectedBusinessSlug}
              onValueChange={val => setChosenSlug(val)}
            />
            <p className='odc-promo-pick-label'>{t('SELECT_PRODUCT_INCLUDE', 'Select product to include')}</p>
            <SelectBusinessProducts
              slug={selectedBusinessSlug}
              selectedProductsIds={selectedProductsIds}
              setSelectedProductsIds={setSelectedProductsIds}
              include
            />
            <p className='odc-promo-pick-label'>{t('SELECT_PRODUCT_EXCLUDE', 'Select product to exclude')}</p>
            <SelectBusinessProducts
              slug={selectedBusinessSlug}
              selectedProductsIds={selectedProductsIds}
              setSelectedProductsIds={setSelectedProductsIds}
              include={false}
            />
          </>
          )
        : (
          <EmptyState
            icon={Store}
            size='inline'
            title={t('SELECT_BUSINESS_BEFORE_PRODUCT', 'Please select a business before selecting your products.')}
            action={onSelectBusinesses && (
              <Button onClick={() => onSelectBusinesses()}>
                {t('SELECT_BUSINESSES', 'Choose businesses')}
              </Button>
            )}
          />
          )}

      <div className='odc-promo-pick-foot'>
        <Button variant='primary' onClick={() => onClickDone()}>
          {t('DONE', 'Done')}
        </Button>
      </div>
    </div>
  )
}
