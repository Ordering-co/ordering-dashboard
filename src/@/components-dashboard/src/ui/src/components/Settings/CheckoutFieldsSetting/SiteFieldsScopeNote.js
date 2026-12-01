import React from 'react'
import { Link } from 'react-router-dom'

import { useLanguage } from '../../../../../index'
import { buildSettingsPath } from '../../../../../utils/settingsRedirects'
import { InlineNotice } from '../../Shared/Product'

import './site-fields-scope-note.css'

// (point 2, option A): the hub section «Sign-up, profile and address fields» edits `validation_field_sites` (per
// website or app). It does not control the checkout: that reads the fields per order type, which are edited in two other sections
// of the same hub. This note says so on the screen, links to both, and lists what the screen does control.
export const SITE_FIELDS_CHECKOUT_LINKS = {
  account: buildSettingsPath({ group: 'orders', category: 'checkout_fields' }),
  guest: buildSettingsPath({ group: 'orders', category: 'pro_guest_checkout' })
}

export const SiteFieldsScopeNote = () => {
  const [, t] = useLanguage()

  const usedIn = [
    t('SITE_FIELDS_USED_SIGNUP', 'Sign-up'),
    t('SITE_FIELDS_USED_PROFILE', 'Profile'),
    t('SITE_FIELDS_USED_ADDRESSES', 'Addresses'),
    t('SITE_FIELDS_USED_CARD_ZIP', 'Card ZIP code')
  ]

  return (
    <div className='odc-site-fields-scope'>
      <InlineNotice tone='info' live={false} className='odc-site-fields-scope-notice'>
        <span className='odc-site-fields-scope-text'>
          {t('SITE_FIELDS_SCOPE_NOTE', 'These fields control sign-up, profile, addresses and card details, for each website or app. They don\'t control checkout. Checkout fields are set per order type:')}
        </span>
        <span className='odc-site-fields-scope-links'>
          <Link className='odc-btn' data-variant='link' to={SITE_FIELDS_CHECKOUT_LINKS.account}>
            {t('SITE_FIELDS_SCOPE_LINK_ACCOUNT', 'Customers with an account')}
          </Link>
          <Link className='odc-btn' data-variant='link' to={SITE_FIELDS_CHECKOUT_LINKS.guest}>
            {t('SITE_FIELDS_SCOPE_LINK_GUESTS', 'Guests')}
          </Link>
        </span>
      </InlineNotice>
      <div className='odc-site-fields-used-in'>
        <span className='odc-site-fields-used-in-label' id='odc-site-fields-used-in'>{t('SITE_FIELDS_USED_IN', 'Used in')}</span>
        <ul className='odc-site-fields-badges' aria-labelledby='odc-site-fields-used-in'>
          {usedIn.map(label => <li key={label} className='odc-badge'>{label}</li>)}
        </ul>
      </div>
      <p className='odc-site-fields-scope-cart'>
        {t('SITE_FIELDS_CART_NOTE', 'The cart also reads coupon, tip and comments from here until they move to checkout fields.')}
      </p>
    </div>
  )
}
