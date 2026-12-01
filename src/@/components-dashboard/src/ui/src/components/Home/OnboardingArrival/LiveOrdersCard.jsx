import React, { useContext, useId, useRef } from 'react'

import { useLanguage, useUtils } from '../../../../../index'
import { nextTestOrderStep, testOrderStepLabel } from '../../../../../utils/onboardingTestOrder'
import { ConfigFileContext } from '../../../contexts/ConfigFileContext'
import { getOrderStatusPrefix } from '../../../utils/orderStatus'
import { getOrderStatusFamily } from '../../../utils/orderStatusFamily'
import { Button, EmptyState, InlineNotice, Skeleton, StatusBadge, TestTag } from '../../Shared/Product'
import { Inbox } from '../../Shared/Icon'
import '../HomePage/blocks.css'
import { useRetryFocus } from './useRetryFocus'
import './onboarding-arrival.css'

const isPlainClick = (event) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

const orderTotal = (order) => {
  const total = Number(order?.summary?.total ?? order?.total)
  return Number.isFinite(total) ? total : null
}

const orderItems = (order) => (Array.isArray(order?.products) ? order.products : [])
  .map(product => (Number(product?.quantity) > 1 ? `${product.quantity}× ${product.name}` : product?.name))
  .filter(Boolean)
  .join(', ')

/**
 * «Live orders» of the arrival screen: the business's test orders, newest first, each with its number, total,
 * status, items, the «Test» tag and the button of its next step (`nextTestOrderStep`: Accept, Mark ready, Complete). A
 * finished order has no button. The list is whatever `useTestOrders` last read from the API; if the last refresh failed, the
 * list stays under a notice with «Try again». `onStartTestOrder` (only when a test order can be placed) gives the empty state its action.
 */
export const LiveOrdersCard = ({ state, canOpen, onNavigate, onStartTestOrder }) => {
  const [{ dictionary }, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  const configFile = useContext(ConfigFileContext)?.[0]
  const headingId = useId()
  const idPrefix = useId()
  const prefix = String(configFile?.app_internal_name || '').toUpperCase()

  const { orders, advancingId, advanceError, advance, reloadOrders } = state
  const ordersPath = canOpen?.('/orders') ? '/orders' : null

  const statusLabel = (order) => (dictionary ? getOrderStatusPrefix(order.status, dictionary, prefix) : String(order.status))

  const headingRef = useRef(null)
  const retry = useRetryFocus(orders.status === 'error', headingRef)
  const refreshError = (
    <InlineNotice
      tone='danger'
      role='alert'
      action={<Button size='sm' busy={orders.retrying === true} onClick={() => retry(reloadOrders)}>{t('TRY_AGAIN', 'Try again')}</Button>}
    >
      {t('ONBOARDING_ARRIVAL_ORDERS_ERROR', 'We could not load your demo orders.')}
    </InlineNotice>
  )

  let body
  // `idle` is the first paint, before the request starts: it reads as loading, never as «no orders yet»
  if (['idle', 'loading'].includes(orders.status) && orders.items.length === 0) {
    body = (
      <div className='odc-arrival-orders' aria-hidden='true'>
        {[0, 1].map(index => <Skeleton key={index} size='100%' block='calc(var(--od-x-control-height) * 2)' shape='box' />)}
      </div>
    )
  } else if (orders.items.length === 0 && orders.status === 'error') {
    body = refreshError
  } else if (orders.items.length === 0) {
    body = (
      <EmptyState
        icon={Inbox}
        title={t('ONBOARDING_ARRIVAL_ORDERS_EMPTY_TITLE', 'No orders yet')}
        description={t('ONBOARDING_ARRIVAL_ORDERS_EMPTY_TEXT', 'Your demo order will appear here.')}
        action={onStartTestOrder && <Button onClick={onStartTestOrder}>{t('ONBOARDING_ARRIVAL_CHECK_TEST_ORDER', 'Try a demo order')}</Button>}
      />
    )
  } else {
    body = (
      <>
        {orders.status === 'error' && refreshError}
        <ul className='odc-arrival-orders'>
          {orders.items.map(order => {
            const step = nextTestOrderStep(order)
            const total = orderTotal(order)
            const refId = `${idPrefix}-${order.id}`
            const items = orderItems(order)
            return (
              <li key={order.id} className='odc-arrival-order' data-order-id={order.id}>
                <span className='odc-arrival-order-id' id={refId}>
                  <span className='odc-figure'><bdi>#{order.id}{total != null && ` · ${parsePrice(total)}`}</bdi></span>
                  <TestTag label={t('ORDER_TEST_TAG', 'Test')} />
                </span>
                <StatusBadge family={getOrderStatusFamily(order.status)} label={statusLabel(order)} />
                <span className='odc-arrival-order-meta'><bdi>{items}</bdi></span>
                {step && (
                  <Button size='sm' aria-describedby={refId} busy={advancingId === order.id} onClick={() => advance(order)}>
                    {testOrderStepLabel(t, step)}
                  </Button>
                )}
                {advanceError === order.id && (
                  <p className='odc-arrival-order-error' role='alert'>
                    {t('ONBOARDING_ARRIVAL_ADVANCE_ERROR', 'We could not update this order. Try again.')}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      </>
    )
  }

  return (
    <section className='odc-home-block odc-arrival-card' data-slot='arrival-live-orders' aria-labelledby={headingId}>
      <div className='odc-arrival-card-head'>
        <h3 className='odc-home-block-title' id={headingId} ref={headingRef} tabIndex={-1}>{t('ONBOARDING_ARRIVAL_ORDERS_TITLE', 'Live orders')}</h3>
        {ordersPath && (
          <a
            className='odc-btn'
            data-variant='ghost'
            data-size='md'
            href={ordersPath}
            onClick={(event) => {
              if (event.defaultPrevented || !isPlainClick(event) || !onNavigate) return
              event.preventDefault()
              onNavigate(ordersPath)
            }}
          >
            {t('ONBOARDING_ARRIVAL_ORDERS_OPEN', 'Open Live orders')}
          </a>
        )}
      </div>
      {body}
    </section>
  )
}
