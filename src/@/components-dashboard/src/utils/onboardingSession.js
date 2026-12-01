import { validLocation, validSchedule, validOnboardingSessionId } from './storeOnboarding'
import { validWebsiteColor } from './storeOnboardingAppearance'

// consumer side of the Convex contract. The session comes from outside the dashboard, so every
// field is validated or stripped here before anything else (drafts, the publisher, the UI) reads it.

export const MAX_ONBOARDING_CATEGORIES = 200
export const MAX_ONBOARDING_PRODUCTS = 2000
export const ONBOARDING_FIXTURE_STORAGE_KEY = 'ordering:onboarding-fixture'

// Error messages are the code only: a message can reach logs and the UI, and the request carries the owner's token.
export class OnboardingSessionError extends Error {
  constructor (code, { retryable = false } = {}) {
    super(code)
    this.name = 'OnboardingSessionError'
    this.code = code
    this.retryable = retryable
  }
}

const FULFILL = ['delivery', 'pickup', 'dine_in_qr']
const DRIVERS = ['own_drivers', 'delivery_apps_only', 'courier_service', 'no_delivery']
const VOLUMES = ['under_50', '50_200', '200_500', 'over_500']
const POS = ['square', 'toast', 'clover', 'other', 'none']
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const oneOf = (list, value) => list.includes(value) ? value : null

// Keeps only known values, unique. A legacy single string (before v1.2 drivers) counts as a one-item list.
const manyOf = (list, value) => [...new Set((Array.isArray(value) ? value : [value]).filter(item => list.includes(item)))]

// Control characters out (newlines stay only in multiline fields), trimmed and length-capped. Empty becomes null.
const text = (value, max, { multiline = false } = {}) => {
  if (typeof value !== 'string') return null
  const clean = value.replace(multiline ? /(?![\n\t])\p{Cc}/gu : /\p{Cc}+/gu, ' ').trim().slice(0, max)
  return clean || null
}
// A URL is never truncated (that would point somewhere else) and the URL parser silently drops tabs and newlines, so both are refused.
const httpsUrl = value => {
  const candidate = typeof value === 'string' ? value.trim() : ''
  if (!candidate || candidate.length > 2048 || /\p{Cc}/u.test(candidate)) return null
  try {
    const url = new URL(candidate)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null
  } catch { return null }
}
const integer = value => Number.isInteger(value) && Math.abs(value) <= 1e9 ? value : null
// Contract v1.1: the id of the late menu import, echoed back to `menu/applied`.
export const validOnboardingImportId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value)
const validTimezone = value => {
  const zone = text(value, 64)
  if (!zone) return null
  try { new Intl.DateTimeFormat('en', { timeZone: zone }).format(); return zone } catch { return null }
}
const cleanSchedule = schedule => validSchedule(schedule)
  ? schedule.map(day => ({
    enabled: day.enabled,
    lapses: day.enabled ? day.lapses.map(({ open, close }) => ({ open: { hour: open.hour, minute: open.minute }, close: { hour: close.hour, minute: close.minute } })) : []
  }))
  : null

const cleanCategory = raw => {
  if (!isObject(raw)) return null
  const externalId = text(raw.external_id, 200)
  const name = text(raw.name, 150)
  if (!externalId || !name) return null
  return { external_id: externalId, name, description: text(raw.description, 2000, { multiline: true }), image: httpsUrl(raw.image), rank: integer(raw.rank), enabled: typeof raw.enabled === 'boolean' ? raw.enabled : true }
}
const cleanProduct = raw => {
  if (!isObject(raw)) return null
  const externalId = text(raw.external_id, 200)
  const categoryId = text(raw.category_external_id, 200)
  const name = text(raw.name, 150)
  if (!externalId || !categoryId || !name || typeof raw.price !== 'number' || !Number.isFinite(raw.price) || raw.price < 0 || raw.price > 1e6) return null
  return {
    external_id: externalId,
    category_external_id: categoryId,
    name,
    description: text(raw.description, 2000, { multiline: true }),
    image: httpsUrl(raw.image),
    price: raw.price,
    rank: integer(raw.rank),
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : true,
    is_hidden: raw.is_hidden === true
  }
}
// Caps apply to the raw arrays, before mapping, so a hostile payload cannot make us walk millions of rows.
// Only categories and products are kept: menus, extras, options, suboptions and metafields are not applied yet.
const cleanMenuData = raw => isObject(raw)
  ? {
      categories: (Array.isArray(raw.categories) ? raw.categories : []).slice(0, MAX_ONBOARDING_CATEGORIES).map(cleanCategory).filter(Boolean),
      products: (Array.isArray(raw.products) ? raw.products : []).slice(0, MAX_ONBOARDING_PRODUCTS).map(cleanProduct).filter(Boolean)
    }
  : null

// The business of the session and of each marketplace store (same shape, same cleaning). Null without a usable name.
const imageSource = value => typeof value === 'string' && /^[a-z0-9_-]{1,40}$/.test(value) ? value : null
const cleanBusiness = raw => {
  const business = isObject(raw) ? raw : {}
  const name = text(business.name, 120)
  if (!name) return null
  const location = validLocation(business.location) ? { lat: business.location.lat, lng: business.location.lng } : null
  const email = text(business.email, 254)
  return {
    name,
    phone: text(typeof business.phone === 'string' ? business.phone.replace(/[^\d+()\-. ]/g, '') : null, 40),
    email: email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null,
    address: text(business.address, 300),
    addressNotes: text(business.addressNotes, 500, { multiline: true }),
    location,
    timezone: validTimezone(business.timezone),
    schedule: cleanSchedule(business.schedule),
    logoUrl: httpsUrl(business.logoUrl),
    coverUrl: httpsUrl(business.coverUrl),
    ...(imageSource(business.logoSource) && { logoSource: business.logoSource }),
    ...(imageSource(business.coverSource) && { coverSource: business.coverSource }),
    placeId: text(business.placeId, 300)
  }
}

// Contract v1.3: a marketplace session carries up to three stores, each with its own business and menu. The key is the index of the
// Google candidate (unique, digits only); a store without a usable name or key is dropped.
export const MAX_MARKETPLACE_STORES = 3
const cleanMarketplace = raw => {
  if (!isObject(raw)) return null
  const keys = new Set()
  const stores = []
  for (const item of (Array.isArray(raw.stores) ? raw.stores : []).slice(0, MAX_MARKETPLACE_STORES)) {
    if (!isObject(item) || typeof item.key !== 'string' || !/^\d{1,3}$/.test(item.key) || keys.has(item.key)) continue
    const business = cleanBusiness(item.business)
    if (!business) continue
    keys.add(item.key)
    const menu = isObject(item.menu) ? item.menu : {}
    const imported = menu.status === 'imported'
    stores.push({
      key: item.key,
      business,
      menu: {
        status: imported ? 'imported' : 'pending',
        provider: typeof menu.provider === 'string' && /^[a-z0-9_-]{1,40}$/i.test(menu.provider) ? menu.provider : null,
        sourceUrl: httpsUrl(menu.sourceUrl),
        data: imported ? cleanMenuData(menu.data) : null
      }
    })
  }
  return { done: raw.done === true, stores }
}

// Returns the session reduced to the contract types, or null when it is unusable (no id or no business name).
export const sanitizeOnboardingSession = raw => {
  if (!isObject(raw) || !validOnboardingSessionId(raw.id)) return null
  const business = cleanBusiness(raw.business)
  if (!business) return null
  const vertical = typeof raw.vertical === 'string' && /^[a-z_]{1,40}$/.test(raw.vertical) ? raw.vertical : null
  const answers = isObject(raw.answers) ? raw.answers : {}
  const menu = isObject(raw.menu) ? raw.menu : {}
  const imported = menu.status === 'imported'
  const importId = validOnboardingImportId(menu.importId) ? menu.importId : null
  const appliedAt = typeof raw.appliedAt === 'number' && Number.isFinite(raw.appliedAt) ? raw.appliedAt : text(raw.appliedAt, 40)
  return {
    id: raw.id,
    projectCode: typeof raw.projectCode === 'string' && /^[a-z0-9]{3,64}$/.test(raw.projectCode) ? raw.projectCode : null,
    vertical,
    business,
    branding: { color: isObject(raw.branding) && validWebsiteColor(raw.branding.color) ? raw.branding.color : null },
    answers: {
      fulfill: [...new Set(Array.isArray(answers.fulfill) ? answers.fulfill.filter(value => FULFILL.includes(value)) : [])],
      drivers: manyOf(DRIVERS, answers.drivers),
      volume: oneOf(VOLUMES, answers.volume),
      pos: oneOf(POS, answers.pos)
    },
    menu: {
      status: imported ? 'imported' : 'pending',
      provider: typeof menu.provider === 'string' && /^[a-z0-9_-]{1,40}$/i.test(menu.provider) ? menu.provider : null,
      sourceUrl: httpsUrl(menu.sourceUrl),
      // Contract v1.1: true only when an email asking for the menu was sent; absent means no.
      emailRequested: menu.emailRequested === true,
      data: imported ? cleanMenuData(menu.data) : null,
      // v1.1 late arrival: the menu came after the store existed (`appliedAt` is set). Without a usable import id there is nothing to acknowledge, so it is not late.
      lateArrival: imported && menu.lateArrival === true && importId !== null,
      reviewCount: Number.isInteger(menu.reviewCount) && menu.reviewCount >= 0 && menu.reviewCount <= 100000 ? menu.reviewCount : 0,
      importId,
      // Contract v1.4: the id of the session's current imported menu, present whenever the menu is imported (absent from older Convex).
      currentImportId: imported && validOnboardingImportId(menu.currentImportId) ? menu.currentImportId : null
    },
    appliedAt: appliedAt ?? null,
    businessId: Number.isInteger(raw.businessId) && raw.businessId > 0 ? raw.businessId : null,
    // Only a marketplace has these (restaurant and franchise sessions keep their shape). `marketplace: null`: Convex before v1.3.
    ...(vertical === 'marketplace' && {
      marketplace: cleanMarketplace(raw.marketplace),
      businessIds: Array.isArray(raw.businessIds) ? raw.businessIds.map(String).filter(id => /^[1-9]\d{0,11}$/.test(id)).slice(0, MAX_MARKETPLACE_STORES) : null
    })
  }
}

const REQUEST_TIMEOUT = 15000
const failure = status => {
  if (status === 401) return new OnboardingSessionError('unauthorized')
  if (status === 403) return new OnboardingSessionError('forbidden')
  if (status === 408 || status === 429 || status >= 500) return new OnboardingSessionError('unavailable', { retryable: true })
  if (status === 409) return new OnboardingSessionError('conflict')
  return new OnboardingSessionError('bad_response')
}

// `fetcher` is injectable for tests. Calls go to the Convex site URL from `config.json`, never to a URL the server sent.
export const createOnboardingSessionSource = ({ siteUrl, fetcher = (...args) => fetch(...args) }) => {
  const base = String(siteUrl).replace(/\/+$/, '')
  const call = async (path, { method, token, body, signal }) => {
    if (typeof token !== 'string' || !token) throw new OnboardingSessionError('unauthorized')
    if (signal?.aborted) throw new OnboardingSessionError('cancelled')
    const abort = new AbortController()
    const cancel = () => abort.abort()
    signal?.addEventListener('abort', cancel, { once: true })
    const timer = setTimeout(cancel, REQUEST_TIMEOUT)
    try {
      let response
      try {
        response = await fetcher(`${base}${path}`, {
          method,
          signal: abort.signal,
          credentials: 'omit',
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) },
          ...(body && { body: JSON.stringify(body) })
        })
      } catch { throw new OnboardingSessionError(signal?.aborted ? 'cancelled' : 'unavailable', { retryable: !signal?.aborted }) }
      let content = null
      if (response.status !== 404) {
        try { content = await response.json() } catch { if (response.ok) throw new OnboardingSessionError('bad_response') }
      }
      return { response, content }
    } finally { clearTimeout(timer); signal?.removeEventListener('abort', cancel) }
  }
  const get = async ({ project, token, signal }) => {
    if (typeof project !== 'string' || !project) throw new OnboardingSessionError('bad_response')
    const { response, content } = await call(`/dashboard/onboarding/session?project=${encodeURIComponent(project)}`, { method: 'GET', token, signal })
    if (response.status === 404) return null
    if (!response.ok) throw failure(response.status)
    if (!isObject(content) || content.version !== 1) throw new OnboardingSessionError('bad_response')
    const session = sanitizeOnboardingSession(content.session)
    // A session that names another project is not ours to apply.
    if (!session || (session.projectCode && session.projectCode !== project)) throw new OnboardingSessionError('invalid_session')
    return session
  }
  // A marketplace sends `businessIds` (1..3 unique positive integers, contract v1.3); everything else sends `businessId`.
  // v1.4: a restaurant may also send `importId`, the import its store's menu came from (an invalid or absent one is left out: the legacy call).
  const markApplied = async ({ project, token, sessionId, businessId, businessIds, importId, signal }) => {
    const valid = id => Number.isInteger(Number(id)) && Number(id) > 0
    const many = businessIds !== undefined
    if (!validOnboardingSessionId(sessionId) || (many
      ? !Array.isArray(businessIds) || businessIds.length < 1 || businessIds.length > MAX_MARKETPLACE_STORES || !businessIds.every(valid) || new Set(businessIds.map(Number)).size !== businessIds.length
      : !valid(businessId))) throw new OnboardingSessionError('bad_response')
    const body = many ? { project, sessionId, businessIds: businessIds.map(Number) } : { project, sessionId, businessId: Number(businessId), ...(validOnboardingImportId(importId) && { importId }) }
    const { response } = await call('/dashboard/onboarding/session/applied', { method: 'POST', token, signal, body })
    if (!response.ok) throw failure(response.status)
    return { ok: true }
  }
  // v1.1: tells Convex the late menu is in the store, so it deletes that import's files. Idempotent. Two 409s are told apart by the body:
  // `not_late` (not a late import, or already acknowledged) is a success; `session_not_applied` means Convex never got `session/applied`, so
  // it is sent first (needs `businessId`) and this is retried once.
  const markMenuApplied = async ({ project, token, sessionId, importId, businessId, signal }) => {
    if (!validOnboardingSessionId(sessionId) || !validOnboardingImportId(importId)) throw new OnboardingSessionError('bad_response')
    const send = () => call('/dashboard/onboarding/menu/applied', { method: 'POST', token, signal, body: { project, sessionId, importId } })
    const code = result => result.response.status === 409 && isObject(result.content) ? result.content.error : null
    let result = await send()
    if (code(result) === 'session_not_applied' && businessId != null) {
      await markApplied({ project, token, sessionId, businessId, signal })
      result = await send()
    }
    if (code(result) === 'not_late') return { ok: true, alreadyApplied: true }
    const { response } = result
    if (!response.ok) throw failure(response.status)
    return { ok: true }
  }
  return { get, markApplied, markMenuApplied }
}

// The fixtures chunk is only requested when a fixture is selected, which resolveOnboardingSessionSource allows in development only.
const lazyFixtureSource = name => {
  let loaded
  const source = () => { loaded = loaded || import('./onboardingSessionFixtures').then(module => module.createFixtureOnboardingSessionSource(name)); return loaded }
  return { get: async args => (await source()).get(args), markApplied: async args => (await source()).markApplied(args), markMenuApplied: async args => (await source()).markMenuApplied(args) }
}

const FIXTURE_NAME = /^[a-z-]{1,30}$/
const convexSiteUrl = (value, development) => {
  try {
    const url = new URL(String(value).trim())
    const local = development === true && ['localhost', '127.0.0.1'].includes(url.hostname)
    return (url.protocol === 'https:' || (local && url.protocol === 'http:')) && !url.username && !url.password ? url.origin : null
  } catch { return null }
}

// Development with ?onboarding_fixture=<name> (remembered for the tab) uses a fixture; otherwise the configured Convex site; otherwise
// null, which keeps the whole feature off.
export const resolveOnboardingSessionSource = ({ config, development, search = '' }) => {
  if (development === true) {
    let name = null
    try { name = new URLSearchParams(search).get('onboarding_fixture') } catch {}
    try {
      if (name && FIXTURE_NAME.test(name)) sessionStorage.setItem(ONBOARDING_FIXTURE_STORAGE_KEY, name)
      else name = sessionStorage.getItem(ONBOARDING_FIXTURE_STORAGE_KEY)
    } catch {}
    if (name && FIXTURE_NAME.test(name)) return lazyFixtureSource(name)
  }
  const siteUrl = convexSiteUrl(config?.onboarding?.convex_site_url, development)
  return siteUrl ? createOnboardingSessionSource({ siteUrl }) : null
}
