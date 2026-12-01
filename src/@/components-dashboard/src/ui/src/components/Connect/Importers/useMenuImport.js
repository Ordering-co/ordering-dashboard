import { useCallback, useEffect, useRef, useState } from 'react'
import { useApi, useLanguage, useSession, useToast, ToastType } from '~components'
import { classifyMenuImportError, classifyStoreFailure } from './menuImportErrors'
import { getMenuImportApiUrl } from './menuImportConfig'
import { logMenuImportSync, resolveMenuImportSourceUrl } from './logMenuImportSync'
import { getRun, hasLiveJob, saveRun } from './menuImportRuns'
import { fetchBusinessMenuSnapshot } from './useBusinessMenuSnapshot'
import { importJobId, pollImportJob, retryImportJob, validImageProgress } from './menuImportJob'

const nowIso = () => new Date().toISOString()

// the service's 502 when Ordering refused every store (app.py `_execute_import`); any other 502 is about the source
const ALL_STORES_FAILED = /^Failed to send menu to Ordering API: /
const RATE_LIMITED = 'MENU_IMPORT_RATE_LIMITED'
const IMAGES_PENDING = 'MENU_IMPORT_IMAGES_PENDING'

/**
 * which stores of a multi-store import got the menu. The service sends the menu store by store, in the order of
 * `businessIds`, and stops at a quota cut: the first `appliedCount + failures` stores were tried, the rest were left.
 */
export const splitStoreOutcome = (businessIds, { appliedCount = 0, partialFailures = [] } = {}) => {
  const failedIds = new Set(partialFailures.map(({ businessId }) => String(businessId)))
  const tried = businessIds.slice(0, appliedCount + partialFailures.length)
  return {
    applied: tried.filter((id) => !failedIds.has(String(id))),
    failed: partialFailures,
    pending: businessIds.slice(tried.length)
  }
}

export const useMenuImport = (source = 'doordash', { open, businessId } = {}) => {
  const [, t] = useLanguage()
  const [, { showToast }] = useToast()
  const [{ token }] = useSession()
  const [ordering] = useApi()
  const [status, setStatus] = useState('idle')
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [startedAt, setStartedAt] = useState(null)
  const active = useRef(null)
  const jobContext = useRef(null)

  const cancel = useCallback(() => {
    active.current?.abort()
    active.current = null
    jobContext.current = null
  }, [])

  const reset = useCallback(() => {
    cancel()
    setStatus('idle')
    setResult(null)
    setError(null)
    setStartedAt(null)
  }, [cancel])

  const fail = useCallback((verdict, onError) => {
    setStatus('failed')
    setError(verdict)
    onError?.(new Error(verdict.message))
  }, [])

  const loseConnection = useCallback((onError) => {
    const message = t(
      'IMPORTER_ERROR_CONNECTION_LOST',
      'We lost the connection to the importer. The import may still be running.'
    )
    setStatus('unknown')
    setError({ message, retryable: true })
    onError?.(new Error(message))
  }, [t])

  const execute = useCallback(async (params, { onSuccess, onError, existingJob, retry = false } = {}) => {
    if (active.current) return
    const baseUrl = getMenuImportApiUrl()
    if (!baseUrl) {
      const message = t(
        'IMPORTER_STATUS_API_NOT_CONFIGURED',
        'Menu import API is not configured. Set VITE_MENU_IMPORT_API_URL in your environment.'
      )
      fail({ message, retryable: false }, onError)
      return
    }

    const controller = new AbortController()
    active.current = controller
    const { signal } = controller
    const startedAt = existingJob?.createdAt || nowIso()
    setStatus(existingJob ? 'queued' : 'importing')
    setStartedAt(startedAt)
    setError(null)
    setResult(existingJob ? { jobId: existingJob.id, total: existingJob.businessIds.length } : null)

    // each store keeps its own run (state, menu before and after), as one store did
    const businessIds = (params.businessIds || []).filter((id) => id != null)
    const project = params.project || ordering?.project
    let job = existingJob ?? null
    const scope = { project, orderingApiBaseUrl: params.orderingApiBaseUrl || ordering?.root }
    const runs = new Map(businessIds.map(businessId => [businessId, existingJob ? getRun({ project, businessId, source }) : null]))
    const persist = (ids, patch) => {
      if (!project || signal.aborted) return
      ids.forEach((businessId) => {
        const run = { ...runs.get(businessId), ...patch }
        runs.set(businessId, run)
        saveRun({ project, businessId, source }, run)
      })
    }
    // one read at a time: a burst of reads spends the quota that would cut the import short
    const snapshots = async (ids) => {
      const menus = []
      for (const businessId of ids) menus.push(project ? await fetchBusinessMenuSnapshot(ordering, businessId) : null)
      return menus
    }
    const failRun = (verdict) => {
      if (signal.aborted) return
      persist(businessIds, { status: 'failed', finishedAt: nowIso(), errorMessage: verdict.message })
      fail(verdict, onError)
    }
    const loseRun = () => {
      if (signal.aborted) return
      persist(businessIds, { status: 'unknown' })
      loseConnection(onError)
    }
    const wasConfirmed = id => job && runs.get(id)?.job?.id === job.id && runs.get(id).status === 'success'
    const finishRuns = async (ids, appliedCount, keepJob = false) => {
      const newIds = ids.filter(id => !wasConfirmed(id))
      const after = await snapshots(newIds)
      if (signal.aborted) return []
      newIds.forEach((businessId, index) => persist([businessId], {
        status: 'success', finishedAt: nowIso(), appliedCount, menuAfter: after[index], errorMessage: null
      }))
      if (job) persist(ids, { job: keepJob ? job : null })
      return newIds
    }

    const rememberJob = () => { jobContext.current = { params, job, onSuccess, onError } }
    const settleStores = async ({ applied, failed, pending }, quotaDetail, status, {
      canRetryJob = false, imageProgress, sourceParams = params
    } = {}) => {
      const quotaMessage = quotaDetail ? classifyMenuImportError(source, quotaDetail, status, t).message : null
      const failures = failed.map(({ businessId, error }) => ({ businessId, message: classifyStoreFailure(error, t) }))
      const newlyApplied = await finishRuns(applied, applied.length, canRetryJob)
      if (signal.aborted) return
      const jobPatch = job ? { job: canRetryJob ? job : null } : {}
      failures.forEach(({ businessId, message }) => persist([businessId], { ...jobPatch, status: 'failed', finishedAt: nowIso(), errorMessage: message }))
      persist(pending, { ...jobPatch, status: 'failed', finishedAt: nowIso(), errorMessage: quotaMessage })
      if (newlyApplied.length) logMenuImportSync({ token, source, params: { ...sourceParams, businessIds: newlyApplied } })
      if (canRetryJob) rememberJob()
      else jobContext.current = null
      setStatus('partial')
      setResult({
        appliedCount: applied.length,
        total: businessIds.length,
        failed: failures,
        pending,
        quotaMessage,
        ...(job && { jobId: job.id, canRetryJob, imageProgress })
      })
    }
    const multi = businessIds.length > 1

    const jobState = (state, patch = {}) => {
      if (signal.aborted) return
      const keep = patch.canRetryJob || ['queued', 'job-unknown', 'images-pending'].includes(state)
      if (keep) rememberJob()
      else jobContext.current = null
      setStatus(state)
      setResult({ jobId: job.id, total: businessIds.length, ...patch })
      persist(businessIds.filter(id => !wasConfirmed(id)), {
        status: keep ? (state === 'job-error' ? 'failed' : state) : 'failed',
        job: keep ? job : null,
        ...(state !== 'queued' && { finishedAt: nowIso(), errorMessage: patch.message ?? null })
      })
      if (!keep) persist(businessIds.filter(wasConfirmed), { job: null })
    }
    const finishSuccess = async (data, successParams) => {
      const newlyApplied = await finishRuns(businessIds, data.appliedCount ?? null)
      if (signal.aborted) return
      jobContext.current = null
      if (!job || newlyApplied.length) {
        logMenuImportSync({ token, source, params: job ? { ...successParams, businessIds: newlyApplied } : successParams })
      }
      showToast(ToastType.Success, t('IMPORTER_STATUS_SUCCESS', 'Menu imported successfully'))
      setStatus('success')
      setResult({ appliedCount: data.appliedCount ?? null, jobId: data.jobId ?? null })
      onSuccess?.(data, successParams)
    }
    const endJob = (state, detail, httpStatus, patch) => {
      const verdict = detail ? classifyMenuImportError(source, detail, httpStatus, t) : null
      jobState(state, { ...patch, message: verdict?.message })
    }
    const followJob = async () => {
      const options = { baseUrl, id: job.id, scope, token, signal }
      if (retry) {
        const response = await retryImportJob(options)
        if (![202, 409].includes(response.status)) {
          if (response.status === 404 || response.status === 410) endJob('job-expired')
          else if (response.status === 429 || response.status >= 500) {
            endJob('job-error', response.detail, response.status, { canRetryJob: true })
          } else endJob('job-error', response.detail, response.status)
          return
        }
        jobState('queued')
      }
      const { response, data } = await pollImportJob(options, imageProgress => {
        if (!signal.aborted) setResult({ jobId: job.id, total: businessIds.length, imageProgress })
      })
      if (signal.aborted) return
      if (response?.status === 404 || response?.status === 410) {
        endJob('job-expired')
        return
      }
      if (!response?.ok || data?.jobId !== job.id) {
        endJob('job-unknown', data?.detail || data?.error, response?.status)
        return
      }
      const imageProgress = validImageProgress(data.imageProgress)
      if (data.errorCode === IMAGES_PENDING) {
        jobState('images-pending', { imageProgress, canRetryJob: true })
        return
      }
      if (!['failed', 'succeeded'].includes(data.status)) {
        endJob('job-unknown')
        return
      }
      const quota = data.errorCode === RATE_LIMITED || String(data.error || '').includes(RATE_LIMITED)
      const detail = quota && !String(data.error || '').includes(RATE_LIMITED)
        ? `${RATE_LIMITED} ${data.error || ''}`.trim()
        : data.error || data.errorCode || data.message
      const canRetryJob = data.status === 'failed' && imageProgress?.pending === 0
      const sourceParams = !existingJob || resolveMenuImportSourceUrl(source, params)
        ? params
        : { ...params, ...(source === 'doordash' ? { doordashUrl: data.url } : { url: data.url }) }
      const partialFailures = Array.isArray(data.partialFailures) ? data.partialFailures : []
      const appliedCount = data.appliedCount ?? 0
      if (!Number.isInteger(appliedCount) || appliedCount < 0 || appliedCount + partialFailures.length > businessIds.length) {
        endJob('job-unknown')
        return
      }
      if (partialFailures.length || (multi && (quota || (appliedCount > 0 && appliedCount < businessIds.length)))) {
        await settleStores(splitStoreOutcome(businessIds, { appliedCount, partialFailures }), quota ? detail : null, quota ? 429 : response.status, {
          canRetryJob, imageProgress, sourceParams
        })
      } else if (data.status === 'succeeded' && !data.errorCode && !data.error && data.appliedCount === businessIds.length && businessIds.length > 0) {
        await finishSuccess(data, sourceParams)
      } else {
        endJob('job-error', detail, quota ? 429 : response.status, { canRetryJob, imageProgress })
      }
    }

    try {
      if (existingJob) {
        await followJob()
        return
      }
      const before = await snapshots(businessIds)
      if (signal.aborted) return
      businessIds.forEach((businessId, index) => persist([businessId], {
        status: 'importing',
        startedAt,
        finishedAt: null,
        sourceUrl: resolveMenuImportSourceUrl(source, params),
        appliedCount: null,
        errorMessage: null,
        menuBefore: before[index],
        menuAfter: null
      }))
      const path = `/api/import/${source}`
      const url = new URL(`${baseUrl}${path}`)

      url.searchParams.set('async', 'true')
      if (params.useFixture) {
        url.searchParams.set('useFixture', 'true')
      }

      const headers = { 'Content-Type': 'application/json' }
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      const { useFixture: _uf, gloriafoodMasterKey: _masKey, ...body } = params
      Object.assign(body, { source })

      const response = await fetch(url.toString(), {
        method: 'POST',
        headers,
        signal,
        body: JSON.stringify(body)
      })
      let data = null
      try {
        data = await response.json()
      } catch {
        data = null
      }
      const detail = data && typeof data === 'object'
        ? (data.detail || data.message || data.error)
        : null

      if (signal.aborted) return
      if (response.status === 202 && importJobId(data?.jobId)) {
        job = { id: data.jobId, businessIds, orderingApiBaseUrl: scope.orderingApiBaseUrl, createdAt: startedAt }
        jobState('queued')
        await followJob()
        return data
      }

      if (!response.ok) {
        if ((response.status === 502 || response.status === 504) && !detail) {
          loseRun()
          return
        }
        if (multi && response.status === 429) {
          await settleStores({ applied: [], failed: [], pending: businessIds }, detail, response.status)
          return data
        }
        if (multi && response.status === 502 && ALL_STORES_FAILED.test(detail)) {
          const error = String(detail).replace(ALL_STORES_FAILED, '')
          await settleStores({ applied: [], failed: businessIds.map((businessId) => ({ businessId, error })), pending: [] }, null, response.status)
          return data
        }
        failRun(classifyMenuImportError(source, detail, response.status, t))
        return
      }

      if (data?.success === false) {
        if (multi && data.appliedCount != null) {
          const quotaDetail = String(data.error || '').includes(RATE_LIMITED) ? data.error : null
          await settleStores(splitStoreOutcome(businessIds, data), quotaDetail, response.status)
          return data
        }
        failRun(classifyMenuImportError(source, data.error || data.message, response.status, t))
        return
      }

      // a queued import (202 + jobId) or a count short of the stores is not a success yet: the runs stay importing, nothing is logged
      if (multi && !(data?.success === true && data.appliedCount === businessIds.length)) {
        setStatus('queued')
        setResult({ jobId: data?.jobId ?? null, total: businessIds.length })
        return data
      }

      if (data?.success !== true || response.status === 202) {
        loseRun()
        return data
      }
      await finishSuccess(data, params)
      return data
    } catch {
      if (job) endJob('job-unknown')
      else loseRun()
    } finally {
      if (active.current === controller) active.current = null
    }
  }, [fail, loseConnection, ordering, showToast, source, t, token])

  const executeRef = useRef(execute)
  executeRef.current = execute
  const project = ordering?.project
  const root = ordering?.root
  useEffect(() => {
    if (open === undefined) return cancel
    reset()
    if (!open || !token || !businessId || !project || !root) return cancel
    const saved = getRun({ project, businessId, source })
    const job = saved?.job
    if (hasLiveJob(saved) && job.orderingApiBaseUrl === root && Array.isArray(job.businessIds) && job.businessIds.some(id => String(id) === String(businessId))) {
      executeRef.current({ project, orderingApiBaseUrl: root, businessIds: job.businessIds }, { existingJob: job })
    }
    return cancel
  }, [open, businessId, project, root, source, token, cancel, reset])

  const resume = retry => {
    const current = jobContext.current
    if (!current) return
    return execute(current.params, { ...current, existingJob: current.job, retry })
  }

  return {
    status,
    result,
    error,
    startedAt,
    triggerImport: execute,
    retryJob: () => resume(true),
    checkJob: () => resume(false),
    reset,
    isImporting: status === 'importing'
  }
}
