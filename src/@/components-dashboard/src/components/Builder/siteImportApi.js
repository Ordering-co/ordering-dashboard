// Client of the site import service (menu-import `services/menu-import/docs/SITE_IMPORT_CONTRACT.md`): the owner pastes
// the address of the old website, the service proposes pages, navigation, FAQ, store details and hours, and only what the owner
// approves is written. Every answer is `{ status, data }`: `status` 0 is a request that never got an answer.

const headers = (token) => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}` })

const call = async (url, options) => {
  try {
    const response = await fetch(url, { cache: 'no-store', ...options })
    let data = null
    try {
      data = await response.json()
    } catch (err) {
      data = null
    }
    return { status: response.status, data }
  } catch (err) {
    return { status: 0, data: null }
  }
}

const withQuery = (path, query) => `${path}?${new URLSearchParams(query)}`

/** `scope`: `{ project, orderingApiBaseUrl }`, what the service asks of every read. */
export const startSiteImport = (serviceUrl, token, body, useFixture = false) =>
  call(`${serviceUrl}/api/site-import${useFixture ? '?useFixture=true' : ''}`, { method: 'POST', headers: headers(token), body: JSON.stringify(body) })

export const readSiteImport = (serviceUrl, token, importId, scope, signal) =>
  call(withQuery(`${serviceUrl}/api/site-import/${encodeURIComponent(importId)}`, scope), { headers: headers(token), signal })

export const readLatestSiteImport = (serviceUrl, token, siteId, scope, signal) =>
  call(withQuery(`${serviceUrl}/api/site-import`, { ...scope, siteId }), { headers: headers(token), signal })

/** `approvals`: `[{ itemId, confirmOverwrite? }]`. */
export const applySiteImport = (serviceUrl, token, importId, scope, approvals) =>
  call(`${serviceUrl}/api/site-import/${encodeURIComponent(importId)}/apply`, { method: 'POST', headers: headers(token), body: JSON.stringify({ ...scope, approvals }) })
