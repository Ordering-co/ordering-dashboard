import React, { useId } from 'react'

import { useLanguage } from '../../../../../index'
import { ExternalLink, Info, Store } from '../../Shared/Icon'
import '../HomePage/blocks.css'
import './onboarding-arrival.css'
import './marketplace-stores.css'

const ADD_STORE_PATH = '/stores/add'
const isPlainClick = (event) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

/**
 * «Your sample stores»: the stores a marketplace demo was made with, one row each with «View store» when its page
 * link is known. `stores` is `arrival.marketplace.stores` of `useOnboardingArrival()`. A store without a menu says so. The line
 * «You can create more stores from your dashboard» only appears with its link, and only when the person can open `/stores/add`: a
 * sentence with no action is a dead end, so it is not drawn at all otherwise.
 */
export const MarketplaceStoresCard = ({ stores, canOpen, onNavigate }) => {
  const [, t] = useLanguage()
  const headingId = useId()
  if (!Array.isArray(stores) || stores.length === 0) return null

  return (
    <section className='odc-home-block odc-arrival-card' data-slot='arrival-marketplace-stores' aria-labelledby={headingId}>
      <h3 className='odc-home-block-title' id={headingId}>{t('ONBOARDING_ARRIVAL_STORES_TITLE', 'Your sample stores')}</h3>
      <p className='odc-arrival-text'>
        {t('ONBOARDING_ARRIVAL_STORES_TEXT', 'We made these stores from places near you, so you can see your marketplace working. They are samples and are not affiliated with those businesses.')}
      </p>
      <ul className='odc-arrival-stores-list'>
        {stores.map(store => (
          <li key={store.key} className='odc-arrival-demo-row' data-slot='arrival-marketplace-store'>
            <Store className='odc-icon odc-arrival-demo-icon' />
            <div className='odc-arrival-demo-text'>
              <span className='odc-arrival-demo-name'>{store.name}</span>
              {!store.hasMenu && <span className='odc-arrival-text'>{t('ONBOARDING_ARRIVAL_STORES_NO_MENU', 'No menu yet')}</span>}
            </div>
            {store.url && (
              <a
                className='odc-btn'
                data-variant='secondary'
                data-size='md'
                href={store.url}
                target='_blank'
                rel='noopener noreferrer'
                aria-label={`${t('ONBOARDING_ARRIVAL_STORES_VIEW', 'View store')}: ${store.name}`}
              >
                {t('ONBOARDING_ARRIVAL_STORES_VIEW', 'View store')}
                <ExternalLink className='odc-icon' />
              </a>
            )}
          </li>
        ))}
      </ul>
      {canOpen?.(ADD_STORE_PATH) && (
        <div className='odc-arrival-notice' data-tone='info' data-slot='arrival-marketplace-more'>
          <div className='odc-arrival-notice-main'>
            <Info className='odc-icon odc-arrival-notice-icon' />
            <p className='odc-arrival-notice-title'>{t('ONBOARDING_ARRIVAL_STORES_MORE', 'You can create more stores from your dashboard.')}</p>
          </div>
          <div className='odc-arrival-notice-actions'>
            <a
              className='odc-btn'
              data-variant='secondary'
              data-size='md'
              href={ADD_STORE_PATH}
              onClick={(event) => {
                if (event.defaultPrevented || !isPlainClick(event) || !onNavigate) return
                event.preventDefault()
                onNavigate(ADD_STORE_PATH)
              }}
            >
              {t('ONBOARDING_ARRIVAL_STORES_ADD', 'Add a store')}
            </a>
          </div>
        </div>
      )}
    </section>
  )
}
