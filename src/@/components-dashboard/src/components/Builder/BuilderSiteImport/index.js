import React, { useEffect, useRef, useState } from 'react'

import { useApi } from '../../../contexts/ApiContext'
import { useSession } from '../../../contexts/SessionContext'
import { applySiteImport, readLatestSiteImport, readSiteImport, startSiteImport } from '../siteImportApi'

const POLL_MS = 3000
// Answers that never come (or never match) in a row before the polling stops and says it can't reach the import
const POLL_MAX_MISSES = 5

/** What the latest answer says about the site beyond its last import; older services send none of it. */
const metaOf = (data) => ({ importerVersion: data?.importerVersion ?? null, importsLeft: data?.importsLeft ?? null, history: Array.isArray(data?.history) ? data.history : [] })

const IDLE_START = { busy: false, error: null, retryAt: null }
const IDLE_APPLY = { busy: false, results: null, imagesPending: null, error: false }

/** A body that comes wrapped in FastAPI's `detail` or as is. */
const bodyOf = (data) => (data?.detail && typeof data.detail === 'object' ? data.detail : data) || {}

/**
 * Import of a Full Website's current site: its latest import (`importState`: `loading`, `record` as the service
 * sends it, `nextImportAt`, `importerVersion` of the service, `importsLeft` and the `history` of the site, `pollError` ∈
 * unreachable | session while a running import can't be followed: the import itself is not
 * failed, `retryPoll()` follows it again), the start (`startImport(url)`, `starting`: `busy`, `error` ∈ invalid_url | rate_limited | denied |
 * failed, `retryAt`), the polling of a running one (every `pollMs`, it doesn't block anything), `loadImport(id)` for one opened
 * by its address, and `applyImport(approvals)` (`applying`: `busy`, `results` of any 200, `imagesPending` with the service's
 * `imageProgress` and the `itemIds` whose images are pending, `error`). Only `status: applied` marks the import applied. Nothing is
 * requested while `serviceUrl` is empty. `onApplied` runs once the service wrote at least one item.
 */
export const BuilderSiteImport = (props) => {
  const { UIComponent, serviceUrl, useFixture, siteId, businessId, language, pollMs = POLL_MS, onApplied } = props
  const [ordering] = useApi()
  const [{ token }] = useSession()
  const [importState, setImportState] = useState({ loading: true, record: null, nextImportAt: null, ...metaOf() })
  const [starting, setStarting] = useState(IDLE_START)
  const [applying, setApplying] = useState(IDLE_APPLY)
  const [pollRun, setPollRun] = useState(0)
  const latestRequest = useRef(0)
  const scope = { project: ordering?.project, orderingApiBaseUrl: ordering?.root }
  const matchesSite = record => !!scope.project && !!record && String(record.siteId) === String(siteId) && (record.project === undefined || record.project === scope.project)
  // Keep records from older services tied to the project that requested them.
  const scopedRecord = record => record.project === undefined ? { ...record, project: scope.project } : record
  const ready = !!serviceUrl && !!token && !!siteId

  const loadLatest = async () => {
    if (!ready) return
    const id = ++latestRequest.current
    const { status, data } = await readLatestSiteImport(serviceUrl, token, siteId, scope)
    if (id !== latestRequest.current) return
    // The latest is `{ import, nextImportAt }`; an answer that is the import itself is taken as it is
    const record = status === 200 ? (data?.import !== undefined ? data.import : (data?.id ? data : null)) : null
    setImportState({ loading: false, record: matchesSite(record) ? scopedRecord(record) : null, nextImportAt: data?.nextImportAt ?? record?.nextImportAt ?? null, ...metaOf(data) })
  }

  /** The history and the imports left change with every import and apply; the record in hand stays as it is. */
  const refreshMeta = async () => {
    if (!ready) return
    const { status, data } = await readLatestSiteImport(serviceUrl, token, siteId, scope)
    if (status === 200 && Array.isArray(data?.history)) setImportState(prev => ({ ...prev, ...metaOf(data) }))
  }

  useEffect(() => {
    loadLatest()
    return () => { latestRequest.current++ }
  }, [serviceUrl, token, siteId, ordering?.root, ordering?.project])

  const running = importState.record?.status === 'running' ? importState.record.id : null
  useEffect(() => {
    if (!running) return
    let stopped = false
    let misses = 0
    let timer = null
    const stop = (pollError) => setImportState(prev => ({ ...prev, pollError }))
    const tick = async () => {
      const { status, data } = await readSiteImport(serviceUrl, token, running, scope)
      if (stopped) return
      if (status === 401 || status === 403) return stop('session')
      if (status === 200 && data?.id === running && matchesSite(data)) {
        misses = 0
        if (data.status !== 'running') {
          setImportState(prev => ({ ...prev, record: scopedRecord(data), nextImportAt: data.nextImportAt ?? prev.nextImportAt, pollError: null }))
          refreshMeta()
          return
        }
      } else if (++misses >= POLL_MAX_MISSES) {
        return stop('unreachable')
      }
      timer = setTimeout(tick, pollMs)
    }
    timer = setTimeout(tick, pollMs)
    return () => { stopped = true; clearTimeout(timer) }
  }, [running, serviceUrl, token, pollMs, pollRun, siteId, ordering?.project])

  /** Follows a running import again after the polling gave up. */
  const retryPoll = () => {
    setImportState(prev => ({ ...prev, pollError: null }))
    setPollRun(count => count + 1)
  }

  const startImport = async (url) => {
    setStarting({ ...IDLE_START, busy: true })
    setApplying(IDLE_APPLY)
    const { status, data } = await startSiteImport(serviceUrl, token, {
      ...scope,
      siteId,
      businessId,
      url,
      language,
      builderInternalName: ordering?.appInternalName || 'dashboard'
    }, useFixture)
    if (status === 202 && data?.importId) {
      latestRequest.current++
      setImportState(prev => ({ ...prev, loading: false, record: { id: data.importId, status: 'running', url, project: scope.project, siteId, businessId, language, sources: [], items: [] }, nextImportAt: null, pollError: null }))
      setStarting(IDLE_START)
      refreshMeta()
      return { ok: true }
    }
    if (status === 429) {
      // What the site already has (running, ready or applied) is what the banner shows next to the date
      setStarting({ busy: false, error: 'rate_limited', retryAt: bodyOf(data).retryAt || null })
      loadLatest()
      return { ok: false, error: 'rate_limited' }
    }
    const error = status === 400 ? 'invalid_url' : status === 401 || status === 403 ? 'denied' : 'failed'
    setStarting({ busy: false, error, retryAt: null })
    return { ok: false, error }
  }

  /** Reads one import by its id (the address of a review). Answers `{ ok, notFound }`. */
  const loadImport = async (importId) => {
    const { status, data } = await readSiteImport(serviceUrl, token, importId, scope)
    if (status === 200 && data?.id === importId && matchesSite(data)) {
      setImportState(prev => ({ ...prev, loading: false, record: scopedRecord(data), nextImportAt: data.nextImportAt ?? prev.nextImportAt }))
      return { ok: true }
    }
    return { ok: false, notFound: status === 404 || status === 200 }
  }

  const applyImport = async (approvals) => {
    if (!matchesSite(importState.record)) return { ok: false, error: 'failed' }
    const importId = importState.record.id
    setApplying({ ...IDLE_APPLY, busy: true })
    const { status, data } = await applySiteImport(serviceUrl, token, importId, { ...scope, siteId }, approvals)
    const body = bodyOf(data)
    // Any 200 with results is an end: what was written and what was left out, item by item
    const results = Array.isArray(body.results) ? body.results : body.status === 'applied' ? [] : null
    if (status === 200 && results) {
      setApplying({ ...IDLE_APPLY, results })
      const conflicts = new Map(results.filter(r => r.status === 'conflict').map(r => [r.itemId, r.current]))
      setImportState(prev => {
        if (prev.record?.id !== importId) return prev
        const items = (prev.record.items || []).map(item => conflicts.has(item.id)
          ? { ...item, current: conflicts.get(item.id), diff: 'edited', checked: false, conflict: true }
          : item)
        const appliedIds = [...new Set([...(prev.record.appliedIds || []), ...results.filter(r => r.status === 'applied' || r.code === 'already_applied').map(r => r.itemId)])]
        const thumbnailTickets = { ...prev.record.thumbnailTickets, ...body.thumbnailTickets }
        return { ...prev, record: { ...prev.record, items, appliedIds, thumbnailTickets, status: body.status === 'applied' ? 'applied' : prev.record.status } }
      })
      if (results.some(result => result.status === 'applied')) {
        onApplied && onApplied()
        refreshMeta()
      }
      return { ok: true }
    }
    if (status === 409 && body.status === 'images_pending') {
      const progress = body.imageProgress || { total: 0, stored: 0, pending: 0 }
      setApplying({ ...IDLE_APPLY, imagesPending: { ...progress, itemIds: body.itemIds || progress.itemIds || [] } })
      return { ok: false, error: 'images_pending' }
    }
    setApplying({ ...IDLE_APPLY, error: true })
    return { ok: false, error: 'failed' }
  }

  return UIComponent
    ? (
      <UIComponent
        {...props}
        importState={importState.record && !matchesSite(importState.record) ? { ...importState, record: null } : importState}
        reloadImport={loadLatest}
        retryPoll={retryPoll}
        starting={starting}
        startImport={startImport}
        loadImport={loadImport}
        applying={applying}
        applyImport={applyImport}
      />
      )
    : null
}
