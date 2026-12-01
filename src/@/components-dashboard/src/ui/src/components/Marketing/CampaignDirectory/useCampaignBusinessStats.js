import { useCallback, useEffect, useRef, useState } from 'react'

import { useApi } from '../../../../../contexts/ApiContext'
import { useSession } from '../../../../../contexts/SessionContext'

// What a campaign sold at each business: `GET marketing_campaigns/{id}/business_stats`, standard pagination, ordered by revenue
// (highest first). A row is `{ business_id, name, slug, orders_count, orders_total }`; the rows add up to the campaign's own orders
// and revenue. The view reads it on its own (the campaign record does not carry it), once per page the person asks for.
//
// Returns `{ available, loading, error, rows, pagination, setPage, setPageSize, reload }`:
//   - `available`: the request can be made (an id, the API and a session). Without it nothing is asked and the view draws nothing.
//   - `error`: what the API (or the network) said, as a list of messages; `null` when the last page loaded.
//   - `pagination`: `{ currentPage, pageSize, totalItems, totalPages }`, as the list's controller names it.
// Only the latest request paints: a slower answer to an older page or another campaign is dropped.

const DEFAULT_PAGE_SIZE = 10

export const useCampaignBusinessStats = (campaignId, { enabled = true, pageSize: initialPageSize = DEFAULT_PAGE_SIZE } = {}) => {
  const [ordering] = useApi()
  const [{ token }] = useSession()
  const root = ordering?.root
  const available = Boolean(enabled && campaignId != null && campaignId !== '' && root && token)

  const [page, setPage] = useState(1)
  const [pageSize, setPageSizeState] = useState(initialPageSize)
  const [reloadKey, setReloadKey] = useState(0)
  const [state, setState] = useState({ loading: available, error: null, rows: [], pagination: null })
  const requestCounter = useRef(0)

  // another campaign starts on its first page
  useEffect(() => { setPage(1) }, [campaignId])

  useEffect(() => {
    const requestId = ++requestCounter.current
    if (!available) {
      setState({ loading: false, error: null, rows: [], pagination: null })
      return undefined
    }
    const controller = typeof AbortController === 'function' ? new AbortController() : null
    const isLatest = () => requestId === requestCounter.current
    setState(prev => ({ ...prev, loading: true, error: null }))
    const run = async () => {
      try {
        const response = await fetch(`${root}/marketing_campaigns/${campaignId}/business_stats?page=${page}&page_size=${pageSize}`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          signal: controller?.signal
        })
        const content = await response.json()
        if (!isLatest()) return
        if (content.error) {
          setState(prev => ({ ...prev, loading: false, error: Array.isArray(content.result) ? content.result : [content.result] }))
          return
        }
        const rows = Array.isArray(content.result) ? content.result : []
        const meta = content.pagination
        setState({
          loading: false,
          error: null,
          rows,
          pagination: {
            currentPage: Number(meta?.current_page) || page,
            pageSize: Number(meta?.page_size) || pageSize,
            totalItems: meta?.total != null ? Number(meta.total) : rows.length,
            totalPages: Number(meta?.total_pages) || 1
          }
        })
      } catch (err) {
        if (!isLatest() || err?.name === 'AbortError') return
        setState(prev => ({ ...prev, loading: false, error: [err.message] }))
      }
    }
    run()
    return () => controller?.abort()
  }, [available, root, token, campaignId, page, pageSize, reloadKey])

  // a new size goes with the page that keeps the first row in view (the Pagination foot says which); the first one without it
  const setPageSize = useCallback((size, nextPage = 1) => {
    setPageSizeState(size)
    setPage(nextPage)
  }, [])
  const reload = useCallback(() => setReloadKey(key => key + 1), [])

  return { available, ...state, setPage, setPageSize, reload }
}
