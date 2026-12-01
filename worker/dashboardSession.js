const MAX_IDENTITY_BYTES = 16 * 1024
const IDENTITY_TIMEOUT_MS = 5000

export const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
export const isNonEmptyString = (value, max = 4096) => typeof value === 'string' && value.trim().length > 0 && value.length <= max

const apiMeUrl = (config) => {
  const apiUrl = config?.api?.url
  const version = config?.api?.version || 'v400'
  const language = config?.api?.language || 'en'
  const project = config?.project
  if (!isNonEmptyString(apiUrl, 2048) || !isNonEmptyString(version, 32) || !isNonEmptyString(language, 16) || !isNonEmptyString(project, 128)) return null

  let parsedApiUrl
  try {
    parsedApiUrl = new URL(apiUrl)
  } catch (_) {
    return null
  }
  const localHttp = ['localhost', '127.0.0.1', '[::1]'].includes(parsedApiUrl.hostname)
  if (parsedApiUrl.protocol !== 'https:' && !(localHttp && parsedApiUrl.protocol === 'http:')) return null

  const base = apiUrl.replace(/\/+$/, '')
  return `${base}/${encodeURIComponent(version)}/${encodeURIComponent(language)}/${encodeURIComponent(project)}/users/me?params=id,level,enabled`
}

export const readJsonLimited = async (response, maxBytes) => {
  const contentLength = Number(response.headers.get('content-length'))
  if (Number.isFinite(contentLength) && contentLength > maxBytes) return null
  if (!response.body) return null

  const reader = response.body.getReader()
  const chunks = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > maxBytes) {
        await reader.cancel()
        return null
      }
      chunks.push(value)
    }
  } catch (_) {
    return null
  }

  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch (_) {
    return null
  }
}

export const getBearerToken = request =>
  /^Bearer\s+([^\s,]+)$/i.exec(request.headers.get('authorization') || '')?.[1]

export const verifyDashboardSession = async (request, config, fetchImpl) => {
  const token = getBearerToken(request)
  if (!token) return { status: 401, error: 'authentication_required' }

  const url = apiMeUrl(config)
  if (!url) return { status: 503, error: 'identity_service_unavailable' }
  const headers = {
    accept: 'application/json',
    authorization: `Bearer ${token}`
  }
  if (isNonEmptyString(config?.app_id, 256)) headers['x-app-x'] = config.app_id

  let upstream
  try {
    upstream = await fetchImpl(url, {
      method: 'GET',
      headers,
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(IDENTITY_TIMEOUT_MS)
    })
  } catch (_) {
    return { status: 503, error: 'identity_service_unavailable' }
  }

  if (upstream.status >= 300 && upstream.status < 400) {
    return { status: 503, error: 'identity_service_unavailable' }
  }
  if (upstream.status === 401) {
    return { status: 401, error: 'invalid_session' }
  }
  if (!upstream.ok) return { status: 503, error: 'identity_service_unavailable' }

  const payload = await readJsonLimited(upstream, MAX_IDENTITY_BYTES)
  const user = payload?.result
  if (!isRecord(payload) || payload.error !== false || !isRecord(user) ||
      (typeof user.id !== 'string' && typeof user.id !== 'number') ||
      (typeof user.id === 'string' && !user.id.trim()) ||
      !Number.isInteger(user.level) || typeof user.enabled !== 'boolean') {
    return { status: 503, error: 'identity_response_invalid' }
  }
  if (!user.enabled) return { status: 403, error: 'forbidden' }
  return { user }
}
