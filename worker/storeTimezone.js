import { getBearerToken, readJsonLimited, verifyDashboardSession } from './dashboardSession.js'

const INTEGRATION_TIMEZONE_URL = 'https://dashboard-timezone.my-integrations.app/v1/store-timezone'
const INTEGRATION_TIMEOUT_MS = 5000
const MAX_RESPONSE_BYTES = 4096
// Same roles as the Dashboard store routes.
const STORE_EDITOR_LEVELS = new Set([0, 2])

const json = (body, status, headers = {}) => Response.json(body, {
  status,
  headers: {
    'cache-control': 'private, no-store',
    'x-content-type-options': 'nosniff',
    ...headers
  }
})

export const timezoneUnavailable = (status = 503) => json({ error: 'timezone_unavailable' }, status)
export const invalidTimezoneProject = () => json({ error: 'invalid_project_selection' }, 400)

const getCoordinates = (params) => {
  if (params.size !== 2) return null
  const lat = params.get('lat')
  const lng = params.get('lng')
  if (!lat?.trim() || !lng?.trim()) return null
  const latitude = Number(lat)
  const longitude = Number(lng)
  if (!(Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180)) return null
  return { latitude, longitude }
}

export const storeTimezonePreflight = (request, url) => {
  if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405, { allow: 'GET' })
  if (!getBearerToken(request)) return json({ error: 'authentication_required' }, 401)
  if (!getCoordinates(url.searchParams)) return json({ error: 'invalid_coordinates' }, 400)
  return null
}

export const handleStoreTimezoneRequest = async (request, url, env, config, fetchImpl = fetch) => {
  const auth = await verifyDashboardSession(request, config, fetchImpl)
  if (auth.error) return json({ error: auth.error }, auth.status)
  if (!STORE_EDITOR_LEVELS.has(auth.user.level)) return json({ error: 'forbidden' }, 403)

  const serviceToken = env.DASHBOARD_TIMEZONE_SERVICE_TOKEN?.trim()
  if (!serviceToken) return timezoneUnavailable()

  const { latitude, longitude } = getCoordinates(url.searchParams)
  try {
    const response = await fetchImpl(INTEGRATION_TIMEZONE_URL, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        authorization: `Bearer ${serviceToken}`,
        'content-type': 'application/json'
      },
      body: JSON.stringify({ lat: latitude, lng: longitude }),
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(INTEGRATION_TIMEOUT_MS)
    })
    if (response.status === 404 || response.status === 503) return timezoneUnavailable(response.status)
    if (!response.ok) return timezoneUnavailable(502)
    const result = await readJsonLimited(response, MAX_RESPONSE_BYTES)
    if (typeof result?.timezone === 'string' && result.timezone) {
      return json({ timezone: result.timezone }, 200)
    }
  } catch (_) {
    // Keep errors generic so a failed internal request cannot expose its credentials.
  }
  return timezoneUnavailable(502)
}
