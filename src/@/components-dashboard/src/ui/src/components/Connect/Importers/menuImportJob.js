const POLL_INTERVAL = 2000
const POLL_LIMIT = 5 * 60 * 1000
const REQUEST_TIMEOUT = 30000

export const importJobId = id => typeof id === 'string' && /^[a-z0-9_-]{1,128}$/i.test(id)

export const validImageProgress = progress => {
  const { total, stored, pending } = progress ?? {}
  return [total, stored, pending].every(count => Number.isSafeInteger(count) && count >= 0) && total === stored + pending
    ? { total, stored, pending }
    : null
}

const requestJob = async ({ baseUrl, id, scope, token, signal }, retry = false) => {
  const path = `${baseUrl}/api/import/jobs/${encodeURIComponent(id)}${retry ? '/retry' : ''}`
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT)
  const response = await fetch(retry ? path : `${path}?${new URLSearchParams(scope)}`, {
    method: retry ? 'POST' : 'GET',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.any([signal, timeout]),
    headers: { Authorization: `Bearer ${token}`, ...(retry && { 'Content-Type': 'application/json' }) },
    ...(retry && { body: JSON.stringify(scope) })
  })
  const data = await response.json().catch(() => null)
  return { response, data }
}

export const retryImportJob = async options => {
  const { response, data } = await requestJob(options, true)
  if (response.status === 202 && (data?.jobId !== options.id || data.status !== 'queued')) throw new Error('unconfirmed_retry')
  return { status: response.status, detail: data?.detail || data?.error }
}

const waitForPoll = signal => new Promise(resolve => {
  const done = () => {
    clearTimeout(timer)
    signal.removeEventListener('abort', done)
    resolve()
  }
  const timer = setTimeout(done, POLL_INTERVAL)
  signal.addEventListener('abort', done, { once: true })
})

export const pollImportJob = async (options, onProgress) => {
  const deadline = Date.now() + POLL_LIMIT
  while (!options.signal.aborted && Date.now() < deadline) {
    const result = await requestJob(options)
    const { response, data } = result
    if (!response.ok || data?.jobId !== options.id || !['queued', 'running'].includes(data.status) ||
      data.errorCode === 'MENU_IMPORT_IMAGES_PENDING') return result
    onProgress(validImageProgress(data.imageProgress))
    await waitForPoll(options.signal)
  }
  return {}
}
