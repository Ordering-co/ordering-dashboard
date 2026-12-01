const SHARED_DASHBOARD_HOSTS = new Set([
  'dashboard.orderingplus.com',
  'dashboard.tryordering.com',
  'dashboard.ordering.co',
  'dashboard-beta.ordering.co',
  'dashboardcf.orderingplus.com'
])

export const DASHBOARD_PROJECT_HEADER = 'x-ordering-project'

export const isOfficialOrderingDashboardHost = hostname =>
  SHARED_DASHBOARD_HOSTS.has(String(hostname || '').toLowerCase())

export const isValidDashboardProjectSlug = project =>
  typeof project === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(project)

export const isDashboardPreviewHost = hostname =>
  Boolean(hostname && (hostname.endsWith('.workers.dev') || hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'))

export const acceptsDashboardProjectHeader = hostname =>
  isOfficialOrderingDashboardHost(hostname) || isDashboardPreviewHost(hostname)
