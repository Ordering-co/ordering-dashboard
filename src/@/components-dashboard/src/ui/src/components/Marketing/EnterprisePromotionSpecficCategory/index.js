import React, { useEffect, useState } from 'react'
import {
  useLanguage,
  useUtils
} from '../../../../../index'
import { useTheme } from 'styled-components'
import { Store } from '../../Shared/Icon'
import { Button, EmptyState, SelectField } from '../../Shared/Product'
import { SelectBusinessCategories } from '../../Shared'
import { businessIdsOf } from '../EnterprisePromotionSpecficProducts/businessIds'
import '../EnterprisePromotionSpecficProducts/specific-picker.css'

// redesign (create-flow dead end 5): same way out as the products picker (see EnterprisePromotionSpecficProducts)
export const EnterprisePromotionSpecficCategory = (props) => {
  const {
    promotionState,
    handleChangeItem,
    onClickDone,
    onSelectBusinesses,
    selectedCategoryIds,
    setSelectedCategoryIds,
    businessesList
  } = props

  const theme = useTheme()
  const [, t] = useLanguage()
  const [{ optimizeImage }] = useUtils()

  const [chosenSlug, setChosenSlug] = useState(null)

  const businessIds = businessIdsOf(props)
  const eligibleBusinesses = businessesList.businesses.filter(business => business.slug && businessIds.includes(business.id))
  const businessOptions = eligibleBusinesses.map(business => ({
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
  const savedBusinessId = promotionState?.promotion?.categories?.[0]?.business_id
  const savedBusinessSlug = eligibleBusinesses.find(business => business.id === savedBusinessId)?.slug
  const selectedBusinessSlug = eligibleBusinesses.find(business => business.slug === chosenSlug)?.slug ??
    savedBusinessSlug ?? businessOptions[0]?.value

  useEffect(() => {
    const filteredCategories = []
    Object.values(selectedCategoryIds).forEach(category => {
      filteredCategories.push({ id: category.id, include: category.include, is_condition: true })
    })
    handleChangeItem({ categories: filteredCategories })
  }, [selectedCategoryIds])

  useEffect(() => {
    if (!promotionState?.promotion?.categories) return
    const _selectedCategoryIds = promotionState?.promotion?.categories?.reduce((ids, category) => {
      ids[category.id] = { id: category.id, include: category.pivot.include }
      return ids
    }, {})
    setSelectedCategoryIds(_selectedCategoryIds)
  }, [])

  return (
    <div className='odc-promo-pick'>
      {businessOptions.length > 0
        ? (
          <>
            <SelectField
              label={t('MOBILE_BUSINESS_LIST_SELECT_RESTAURANT', 'Select Business')}
              placeholder={t('MOBILE_BUSINESS_LIST_SELECT_RESTAURANT', 'Select Business')}
              options={businessOptions}
              value={selectedBusinessSlug}
              onValueChange={val => setChosenSlug(val)}
            />
            <p className='odc-promo-pick-label'>{t('SELECT_CATEGORY_INCLUDE', 'Select category to include')}</p>
            <SelectBusinessCategories
              slug={selectedBusinessSlug}
              selectedCategoryIds={selectedCategoryIds}
              setSelectedCategoryIds={setSelectedCategoryIds}
              include
            />
            <p className='odc-promo-pick-label'>{t('SELECT_CATEGORY_EXCLUDE', 'Select category to exclude')}</p>
            <SelectBusinessCategories
              slug={selectedBusinessSlug}
              selectedCategoryIds={selectedCategoryIds}
              setSelectedCategoryIds={setSelectedCategoryIds}
              include={false}
            />
          </>
          )
        : (
          <EmptyState
            icon={Store}
            size='inline'
            title={t('SELECT_BUSINESS_BEFORE_CATEGORY', 'Please select a business before selecting your categories.')}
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
