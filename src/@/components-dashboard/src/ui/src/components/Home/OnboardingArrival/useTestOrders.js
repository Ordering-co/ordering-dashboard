import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useApi, useSession } from '../../../../../index'
import { createTestOrderApi } from '../../../../../utils/onboardingTestOrder'

const EMPTY_MENU = { items: [], categories: [] }
const asList = (value) => (Array.isArray(value) ? value : Array.isArray(value?.result) ? value.result : [])
// newest first: the id grows with every order
const newestFirst = (orders) => [...orders].sort((a, b) => Number(b?.id) - Number(a?.id))

/**
 * State of the test order card and of Live orders: the products of the business, its test orders, placing one
 * and moving one to its next step. The requests are `createTestOrderApi` (the logic half); this only orders them in time.
 *
 * - `products` loads once `enabled` (the menu is imported) and is retryable (`reloadProducts`).
 * - `orders` loads on mount and again after every place and advance, so the list is what the API says, not what we assume.
 * - `place` and `advance` take their lock synchronously (a ref), so a double click or Enter never sends two requests.
 */
export const useTestOrders = ({ businessId, enabled = true } = {}) => {
  const [ordering] = useApi()
  const [{ token }] = useSession()
  const api = useMemo(() => createTestOrderApi({ root: ordering?.root, token }), [ordering?.root, token])

  const alive = useRef(true)
  const productsRun = useRef(0)
  const ordersRun = useRef(0)
  const placingRef = useRef(false)
  const advancingRef = useRef(false)

  const [products, setProducts] = useState({ status: 'idle', ...EMPTY_MENU })
  const [orders, setOrders] = useState({ status: 'idle', items: [] })
  const [placing, setPlacing] = useState(false)
  const [placeError, setPlaceError] = useState(null)
  const [placedId, setPlacedId] = useState(null)
  const [advancingId, setAdvancingId] = useState(null)
  const [advanceError, setAdvanceError] = useState(null)

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  // A retry from `error` keeps `status: 'error'` (with `retrying`) until the request ends, so the notice that holds the «Try again» button
  // stays mounted and busy instead of vanishing under the person's focus. Resolves true when the list was read.
  const loadProducts = useCallback(async () => {
    if (!businessId) return false
    const run = ++productsRun.current
    setProducts(current => (current.status === 'error' ? { ...current, retrying: true } : { ...current, status: 'loading' }))
    try {
      const menu = await api.listMenu(businessId)
      if (!alive.current || run !== productsRun.current) return false
      setProducts({ status: 'ready', ...menu })
      return true
    } catch {
      if (alive.current && run === productsRun.current) setProducts({ status: 'error', ...EMPTY_MENU })
      return false
    }
  }, [api, businessId])

  const loadOrders = useCallback(async () => {
    if (!businessId) return false
    const run = ++ordersRun.current
    setOrders(current => (current.status === 'error' ? { ...current, retrying: true } : { status: current.status === 'ready' ? 'ready' : 'loading', items: current.items }))
    try {
      const items = newestFirst(asList(await api.list(businessId)))
      if (!alive.current || run !== ordersRun.current) return false
      setOrders({ status: 'ready', items })
      return true
    } catch {
      if (alive.current && run === ordersRun.current) setOrders(current => ({ status: 'error', items: current.items }))
      return false
    }
  }, [api, businessId])

  useEffect(() => { if (enabled) loadProducts() }, [enabled, loadProducts])
  useEffect(() => { loadOrders() }, [loadOrders])

  /** `lines`: `[{ id, quantity }]`. Resolves true when the order was placed. */
  const place = useCallback(async (lines) => {
    if (placingRef.current || !businessId || !lines?.length) return false
    placingRef.current = true
    setPlacing(true)
    setPlaceError(null)
    setPlacedId(null)
    try {
      const order = await api.place({ businessId, products: lines })
      if (alive.current) setPlacedId(order?.id ?? true)
      await loadOrders()
      return true
    } catch (error) {
      // the API's own refusal (code + translated message), so the card can say why instead of a generic sentence
      if (alive.current) setPlaceError({ code: error?.codes?.[0] || (error?.status ? `HTTP ${error.status}` : error?.message), message: error?.messages?.[0] || null })
      return false
    } finally {
      placingRef.current = false
      if (alive.current) setPlacing(false)
    }
  }, [api, businessId, loadOrders])

  const advance = useCallback(async (order) => {
    if (advancingRef.current || !order) return false
    advancingRef.current = true
    setAdvancingId(order.id)
    setAdvanceError(null)
    try {
      await api.advance(order)
      // the "placed, accept it" hint is stale once the order moves
      if (alive.current) setPlacedId(current => (current === order.id || current === true ? null : current))
      await loadOrders()
      return true
    } catch {
      if (alive.current) setAdvanceError(order.id)
      return false
    } finally {
      advancingRef.current = false
      if (alive.current) setAdvancingId(null)
    }
  }, [api, loadOrders])

  return {
    products,
    orders,
    placing,
    placeError,
    placedId,
    advancingId,
    advanceError,
    place,
    advance,
    reloadProducts: loadProducts,
    reloadOrders: loadOrders
  }
}
