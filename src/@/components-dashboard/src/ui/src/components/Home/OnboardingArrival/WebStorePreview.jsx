// Compact storefront preview for the Dashboard.
// Dashboard renders the website at the card's width. Menu photos illustrate category labels;
// the interactive product list, prices and ordering belong to TestOrderCard.
import React, { useState } from 'react'

import { useLanguage } from '../../../../../index'
import { ChevronDown, Clock, Info, Menu, ShoppingBag, Truck } from '../../Shared/Icon'
import './web-store-preview.css'

// With a broken URL, leave the cover color or the category name visible. A logo that
// fails disappears entirely so it cannot become a blank tile beside the business name.
const StoreImage = ({ src, className, marker }) => {
  const [failed, setFailed] = useState(false)
  if (!src || failed) return null
  return (
    <img
      data-logo={marker}
      className={className}
      src={src}
      alt=''
      decoding='async'
      referrerPolicy='no-referrer'
      onError={() => setFailed(true)}
    />
  )
}

const orderTypes = (answers, t) => {
  const available = [
    { value: 'delivery', label: t('DELIVERY', 'Delivery'), Icon: Truck },
    { value: 'pickup', label: t('PICKUP', 'Pickup'), Icon: ShoppingBag },
    { value: 'dine_in_qr', label: t('DINE_IN', 'Dine-in') }
  ]
  const chosen = answers?.fulfill?.length
    ? available.filter(type => answers.fulfill.includes(type.value))
    : available.slice(0, 2)
  const types = answers?.drivers?.includes('no_delivery') ? chosen.filter(type => type.value !== 'delivery') : chosen
  return types.length ? types : [available[1]]
}

export const WebStorePreview = ({ name, store, answers, menu }) => {
  const [{ language }, t] = useLanguage()
  const categories = menu?.categories?.slice(0, 6) ?? []
  const photos = new Map()
  for (const product of menu?.items ?? []) {
    if (product.images && !photos.has(product.categoryId)) photos.set(product.categoryId, product.images)
  }

  return (
    <div className='odc-store-site' data-slot='arrival-store-site' role='group' aria-label={t('ONBOARDING_ARRIVAL_WEBSITE_PREVIEW', 'Preview of :name: website').replace(':name:', () => name || store?.name || '')} dir={language?.rtl ? 'rtl' : 'ltr'}>
      <div className='odc-store-site-header' aria-hidden='true'>
        <Menu className='odc-icon' />
        <div className='odc-store-site-order'>
          {orderTypes(answers, t).map(({ value, label, Icon }, index) => (
            <span key={value} data-active={index === 0 ? '' : undefined}>
              {Icon && <Icon className='odc-icon' />}
              {label}
            </span>
          ))}
          <span><Clock className='odc-icon' />{t('CHECKOUT_ASAP', 'ASAP')}<ChevronDown className='odc-icon' /></span>
        </div>
        <div className='odc-store-site-account'>
          <span className='odc-store-site-login'>{t('LOGIN', 'Login')}</span>
          <span className='odc-store-site-signup'>{t('SIGN_UP', 'Sign up')}</span>
        </div>
      </div>
      <div className='odc-store-site-body'>
        <div className='odc-store-site-cover' data-cover='site'>
          <StoreImage key={store?.header} src={store?.header} className='odc-store-site-cover-photo' />
        </div>
        <div className='odc-store-site-business'>
          <StoreImage key={store?.logo} src={store?.logo} className='odc-store-site-logo' marker='site' />
          <div>
            <p className='odc-arrival-browser-name' dir='auto'>{name}</p>
            {store?.address && <p dir='auto'>{store.address}</p>}
          </div>
        </div>
        <div className='odc-store-site-meta' aria-hidden='true'>
          <span><Info className='odc-icon' />{t('INFO', 'Info')}</span>
          <span>{t('PREORDER', 'Preorder')}</span>
        </div>
        {categories.length > 0 && (
          <div className='odc-store-site-category-bar'>
            <Menu className='odc-icon' />
            <span data-active='' aria-hidden='true'>{t('ALL', 'All')}</span>
            <ul>
              {categories.map(({ id, name }) => {
                const image = photos.get(id)
                return (
                  <li key={id} data-category-id={id} dir='auto'>
                    <StoreImage key={image} src={image} className='odc-store-site-category-photo' />
                    {name}
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
