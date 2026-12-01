import { useApi } from '../contexts/ApiContext'
import { useSession } from '../contexts/SessionContext'
import { acceptsDashboardProjectHeader, DASHBOARD_PROJECT_HEADER, isValidDashboardProjectSlug } from '../../../../utils/dashboardProject'
import { normalizeTimezone } from './index'

export const fetchStoreTimezone = async (
  { lat, lng } = {},
  { token, project, hostname = window.location.hostname },
  fetchImpl = (...args) => window.fetch(...args)
) => {
  if (!token || !Number.isFinite(lat) || !Number.isFinite(lng)) return { ok: false }
  const headers = { accept: 'application/json', authorization: `Bearer ${token}` }
  if (acceptsDashboardProjectHeader(hostname)) {
    if (!isValidDashboardProjectSlug(project)) return { ok: false }
    headers[DASHBOARD_PROJECT_HEADER] = project
  }

  const query = new URLSearchParams({ lat: String(lat), lng: String(lng) })
  try {
    const response = await fetchImpl(`/api/store-timezone?${query}`, { headers, redirect: 'error' })
    if (response.ok) {
      const result = await response.json()
      if (typeof result?.timezone === 'string' && result.timezone) {
        return { ok: true, timezone: normalizeTimezone(result.timezone) }
      }
    }
  } catch {
    // The forms can still use a manually selected time zone after a lookup fails.
  }
  return { ok: false }
}

export const useStoreTimezone = () => {
  const [{ project }] = useApi()
  const [{ token }] = useSession()
  return point => fetchStoreTimezone(point, { token, project })
}
