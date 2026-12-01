import React, { useId, useMemo, useRef, useState } from 'react'

import { useLanguage, useUtils } from '../../../../../index'
import { Button, InlineNotice, Skeleton } from '../../Shared/Product'
import '../HomePage/blocks.css'
import { useRetryFocus } from './useRetryFocus'
import './onboarding-arrival.css'

// A storefront mock shows a handful of products, as the prototype does
const MENU_LIMIT = 4

const priceOf = (product) => Number(product?.price) || 0
const isPlainClick = (event) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

/**
 * «Try a demo order»: a small mock of the demo storefront in the brand color, with up to four products from
 * the business, a cart bar and the three steps. `state` is `useTestOrders`: it loads the products and places the order.
 * The test order is marked in api-core and carries no charge and no third-party notification, so the copy says no card is
 * needed. Nothing is placed while the menu waits for the customer (`menuPending`) or the business has no products yet.
 */
export const TestOrderCard = ({ name, brand, menuPending, state, canOpen, onNavigate, headingRef }) => {
  const [, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  const headingId = useId()
  const [cart, setCart] = useState({})
  const ownHeadingRef = useRef(null)
  const titleRef = headingRef || ownHeadingRef

  const { products, placing, placeError, placedId, place, reloadProducts } = state
  const menu = useMemo(
    () => products.items.filter(product => product?.id != null && product?.name).slice(0, MENU_LIMIT),
    [products.items]
  )

  const lines = menu.filter(product => cart[product.id] > 0).map(product => ({ id: product.id, quantity: cart[product.id] }))
  const count = lines.reduce((sum, line) => sum + line.quantity, 0)
  const total = menu.reduce((sum, product) => sum + priceOf(product) * (cart[product.id] || 0), 0)

  const loading = !menuPending && ['idle', 'loading'].includes(products.status) && menu.length === 0
  const loadFailed = !menuPending && products.status === 'error'
  const retry = useRetryFocus(loadFailed, titleRef)
  const noProducts = !menuPending && products.status === 'ready' && menu.length === 0
  const canPlace = !menuPending && count > 0

  const handlePlace = async () => {
    if (!canPlace || placing) return
    if (await place(lines)) setCart({})
  }
  const add = (product) => setCart(current => ({ ...current, [product.id]: (current[product.id] || 0) + 1 }))

  const itemsText = count === 1
    ? t('ONBOARDING_ARRIVAL_ITEM_ONE', '1 item')
    : t('ONBOARDING_ARRIVAL_ITEMS', ':count: items').replace(':count:', count)
  const productsPath = canOpen?.('/stores/products') ? '/stores/products' : null
  const style = brand ? { '--odc-arrival-brand': brand.color } : undefined

  return (
    <section className='odc-home-block odc-arrival-card odc-arrival-test-order' data-slot='arrival-test-order' aria-labelledby={headingId}>
      <h3 className='odc-home-block-title' id={headingId} ref={titleRef} tabIndex={-1}>
        {t('ONBOARDING_ARRIVAL_TEST_TITLE', 'Try a demo order')}
      </h3>
      <p className='odc-arrival-text'>
        {t('ONBOARDING_ARRIVAL_TEST_TEXT', 'A quick demo of how an order works. This is not your website: place an order here, then accept it in Live orders as your staff would.')}
      </p>

      <div className='odc-arrival-test-layout'>
        <div className='odc-arrival-phone' style={style} data-on={brand?.on} data-slot='arrival-storefront'>
          <div className='odc-arrival-phone-head'>
            <span className='odc-arrival-logo' aria-hidden='true'>{String(name || '?').trim().charAt(0).toUpperCase()}</span>
            <span className='odc-arrival-phone-name'>{name}</span>
          </div>
          <ul className='odc-arrival-menu' aria-label={t('ONBOARDING_ARRIVAL_MENU_LABEL', 'Products in your demo')} aria-busy={loading ? 'true' : undefined}>
            {loading && [0, 1, 2].map(index => (
              <li key={index} className='odc-arrival-item' aria-hidden='true'>
                <span className='odc-arrival-item-text'><Skeleton size='70%' /><Skeleton size='30%' /></span>
              </li>
            ))}
            {menu.map(product => (
              <li key={product.id} className='odc-arrival-item'>
                <span className='odc-arrival-item-text'>
                  <span className='odc-arrival-item-name'>{product.name}</span>
                  <span className='odc-arrival-item-price odc-figure'>{parsePrice(priceOf(product))}</span>
                </span>
                {cart[product.id] > 0 && <span className='odc-arrival-qty odc-figure'><bdi>×{cart[product.id]}</bdi></span>}
                <Button
                  size='sm'
                  disabled={placing}
                  aria-label={t('ONBOARDING_ARRIVAL_ADD_NAMED', 'Add :name:').replace(':name:', product.name)}
                  onClick={() => add(product)}
                >
                  {t('ONBOARDING_ARRIVAL_ADD', 'Add')}
                </Button>
              </li>
            ))}
            {!loading && menu.length === 0 && (
              <li className='odc-arrival-item odc-arrival-item-empty'>{t('ONBOARDING_ARRIVAL_MENU_EMPTY', 'Your products will appear here.')}</li>
            )}
          </ul>
          <Button
            variant='primary'
            className='odc-arrival-cartbar'
            disabled={!canPlace}
            busy={placing}
            onClick={handlePlace}
          >
            <span>{count > 0 ? itemsText : t('ONBOARDING_ARRIVAL_CART_EMPTY', 'Cart is empty')}</span>
            {count > 0 && (
              <span>
                {placing ? t('ONBOARDING_ARRIVAL_PLACING', 'Placing order…') : t('ONBOARDING_ARRIVAL_PLACE', 'Place order')}
                {' · '}
                <span className='odc-figure'><bdi>{parsePrice(total)}</bdi></span>
              </span>
            )}
          </Button>
        </div>

        <div className='odc-arrival-test-side'>
          <ol className='odc-arrival-steps'>
            <li>{t('ONBOARDING_ARRIVAL_STEP_1', 'Tap Add on one or two items.')}</li>
            <li>{t('ONBOARDING_ARRIVAL_STEP_2', 'Place the order. No card needed in the demo.')}</li>
            <li>{t('ONBOARDING_ARRIVAL_STEP_3', 'Accept it in Live orders, as your staff would.')}</li>
          </ol>
          {count > 0 && (
            <Button variant='ghost' disabled={placing} onClick={() => setCart({})}>
              {t('ONBOARDING_ARRIVAL_CLEAR_CART', 'Clear cart')}
            </Button>
          )}
          {menuPending && (
            <InlineNotice tone='warning' live={false}>
              {t('ONBOARDING_ARRIVAL_TEST_LOCKED', 'Demo orders unlock as soon as your menu is imported.')}
            </InlineNotice>
          )}
          {noProducts && (
            <InlineNotice
              tone='info'
              live={false}
              action={productsPath && (
                <a
                  className='odc-btn'
                  data-variant='link'
                  data-size='sm'
                  href={productsPath}
                  onClick={(event) => {
                    if (event.defaultPrevented || !isPlainClick(event) || !onNavigate) return
                    event.preventDefault()
                    onNavigate(productsPath)
                  }}
                >
                  {t('ONBOARDING_ARRIVAL_ADD_PRODUCTS', 'Add products')}
                </a>
              )}
            >
              {t('ONBOARDING_ARRIVAL_NO_PRODUCTS', 'Your store has no products yet, so there is nothing to order.')}
            </InlineNotice>
          )}
          {loadFailed && (
            <InlineNotice
              tone='danger'
              role='alert'
              action={<Button size='sm' busy={products.retrying === true} onClick={() => retry(reloadProducts)}>{t('TRY_AGAIN', 'Try again')}</Button>}
            >
              {t('ONBOARDING_ARRIVAL_PRODUCTS_ERROR', 'We could not load your products.')}
            </InlineNotice>
          )}
          {placeError && (
            <InlineNotice tone='danger' role='alert'>
              {t('ONBOARDING_ARRIVAL_PLACE_ERROR', 'We could not place the demo order. Your cart is still here: place it again.')}
              {placeError.message && <> {placeError.message}</>}
              {placeError.code && (() => {
                const [before, after] = t('ONBOARDING_ARRIVAL_PLACE_ERROR_CODE', 'Error code: :code:').split(':code:')
                return <> {before}<bdi dir='ltr' className='odc-mono'>{placeError.code}</bdi>{after}</>
              })()}
            </InlineNotice>
          )}
          <p className='odc-arrival-text' role='status'>
            {placedId && (typeof placedId === 'number' || typeof placedId === 'string'
              ? t('ONBOARDING_ARRIVAL_PLACED', 'Demo order #:id: placed. Accept it in Live orders.').replace(':id:', placedId)
              : t('ONBOARDING_ARRIVAL_PLACED_NO_ID', 'Demo order placed. Accept it in Live orders.'))}
          </p>
        </div>
      </div>
    </section>
  )
}
