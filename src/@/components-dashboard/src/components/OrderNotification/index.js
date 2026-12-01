import React, { useEffect, useRef } from 'react'
import PropTypes from 'prop-types'
import { useSession } from '../../contexts/SessionContext'
import { useApi } from '../../contexts/ApiContext'
import { useWebsocket } from '../../contexts/WebsocketContext'
import { useEvent } from '../../contexts/EventContext'
import { useResync } from '../../utils/useResync'
import { toApiDateTime } from '../../utils/relativeTime'

// An order is registered a little before its `created_at` reaches the database clock we compare with: ask with margin,
// the ids already told keep it from being told twice.
export const MISSED_ORDERS_MARGIN_MS = 60000

export const OrderNotification = (props) => {
  const {
    UIComponent
  } = props

  const socket = useWebsocket()
  const [ordering] = useApi()
  const [{ user, loading, token }] = useSession()
  const [events] = useEvent()
  // every order told once, by the socket or by the catch-up, whichever comes first
  const toldIds = useRef(new Set())
  const since = useRef(Date.now())

  const tell = (order) => {
    if (!order?.id || toldIds.current.has(order.id)) return
    toldIds.current.add(order.id)
    events.emit('order_added', order)
  }

  useEffect(() => {
    if (!user) return
    socket.on('orders_register', tell)
    return () => {
      socket.off('orders_register', tell)
    }
  }, [socket, loading, user])

  // orders placed while the socket was down never reach `orders_register`: ask for the ones created since
  // the last catch-up (or since this page opened) and tell the new ones.
  useResync(async () => {
    if (!user || !token) return
    const startedAt = Date.now()
    try {
      const { content: { error, result } } = await ordering.setAccessToken(token).orders().asDashboard().where([
        { attribute: 'created_at', value: { condition: '>=', value: encodeURI(toApiDateTime(new Date(since.current - MISSED_ORDERS_MARGIN_MS))) } }
      ]).get({ query: { orderBy: 'id', page: 1, page_size: 50 } })
      if (error || !Array.isArray(result)) return
      since.current = startedAt
      result.forEach(tell)
    } catch {
      // a missed notice is not worth an error: the list itself shows the orders, and the next catch-up asks again
    }
  })

  return (
    <>
      {UIComponent && (
        <UIComponent
          {...props}
        />
      )}
    </>
  )
}

OrderNotification.propTypes = {
  /**
   * UI Component, this must be containt all graphic elements and use parent props
   */
  UIComponent: PropTypes.elementType
}
