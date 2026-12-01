import { useCallback, useEffect, useRef, useState } from 'react'

// The list an audience picker reads (the businesses, the products of the project…), a page at a time and matched by name. The controller owns
// the request (`getAudienceOptions(kind, { search, page, pageSize })` answers `{ ok, items, total, error }`); this keeps what the picker shows:
// the pages loaded so far, whether there are more, and the state of the request. A late answer to an older search is dropped.
//
// `items` are `{ id, name, secondary }`. `search(text)` starts again from page one, `more()` appends the next page, `retry()` asks the
// same page again. Without a `fetchOptions` the list is an error (nothing can be read), never an endless «loading».

const PAGE_SIZE = 20

const mergeById = (current, next) => {
  const seen = new Set(current.map(item => String(item.id)))
  return [...current, ...next.filter(item => !seen.has(String(item.id)))]
}

export const useAudienceOptions = (fetchOptions, kind, { pageSize = PAGE_SIZE, enabled = true } = {}) => {
  const [state, setState] = useState({ items: [], total: 0, page: 0, failed: 1, search: '', loading: enabled, error: false })
  const latest = useRef(0)
  const alive = useRef(true)
  // the owner's function changes on every render of the controller: the hook always calls the latest one
  const fetcher = useRef(fetchOptions)
  fetcher.current = fetchOptions

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  const load = useCallback(async (search, page) => {
    const mine = ++latest.current
    if (typeof fetcher.current !== 'function') {
      setState(current => ({ ...current, loading: false, error: true }))
      return
    }
    setState(current => ({ ...current, search, loading: true, error: false }))
    let answer
    try {
      answer = await fetcher.current(kind, { search, page, pageSize })
    } catch (error) {
      answer = { ok: false }
    }
    if (!alive.current || mine !== latest.current) return
    setState(current => (answer?.ok
      ? {
          items: page > 1 ? mergeById(current.items, answer.items || []) : (answer.items || []),
          total: Number(answer.total) || 0,
          page,
          failed: 1,
          search,
          loading: false,
          error: false
        }
      : { ...current, search, failed: page, loading: false, error: true }))
  }, [kind, pageSize])

  useEffect(() => {
    if (enabled) load('', 1)
  }, [enabled, load])

  return {
    items: state.items,
    total: state.total,
    loading: state.loading,
    error: state.error,
    searchText: state.search,
    hasMore: !state.error && state.items.length < state.total,
    search: (text) => load(String(text ?? ''), 1),
    more: () => load(state.search, state.page + 1),
    retry: () => load(state.search, state.failed)
  }
}
