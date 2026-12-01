import { ONBOARDING_A_SOURCE, onboardingExternalId, readDraft } from '../../../utils/storeOnboarding'
import { marketplaceSessionOf, marketplaceStoreDraft, parseMarketplaceExternalId } from '../../../utils/onboardingMarketplace'
import { onboardingWebsiteCandidates, onboardingWebsiteUrl } from '../../../utils/storeOnboardingWebsite'

// F2 (contract v1.3): the arrival of a project that comes from the marketplace onboarding. Up to three sample stores are
// created from one session, each under the external_id `onboarding-a:<sessionId>:<key>`; the restaurant path (useOnboardingArrival) never
// runs for it. `h` carries the helpers of useOnboardingArrival (a circular import otherwise).
//
// A reload at any point resumes: the lock re-lists the stores and only the missing or still-disabled ones are created, each with its own
// journal at `<storageKey>:marketplace:<key>` and a slug that is the same on every load (so a lost journal finds the store again).
// Convex is told (`businessIds`) only when every store that can be created is live: that call purges the data a resume would need.
// A failure of the default location does not hold that call back; a failure of the call itself is not fatal either (the next load repeats it).

const POLL_MS = 15000
const MAX_POLLS = 100 // about 25 minutes of waiting for the agent to settle every slot
const LOCATION_KEYS = ['location_default_latitude', 'location_default_longitude']

const journalKey = (d, key) => `${d.storageKey}:marketplace:${key}`

// The marketplace website of the project (never a Builder site per store). Null when there is not exactly one, or it cannot be read.
const websiteUrlOf = async (d, websiteProduct) => {
  try {
    const sites = await d.api(websiteProduct).getWebsiteSites(d.signal)
    const candidates = onboardingWebsiteCandidates(sites, { websiteProduct })
    return candidates.length === 1 ? onboardingWebsiteUrl(candidates[0], { root: d.root, websiteProduct }) : null
  } catch (error) {
    if (d.signal.aborted) throw error
    return null
  }
}

// api-core lists the pickup stores near the visitor and the marketplace website starts at the project's default location: it is moved to
// the first store, so the demo shows its stores. A project without those configs, or already there, is left alone. Throws when a write fails.
const setDefaultLocation = async (d, location) => {
  const { request } = d.api()
  const rows = await request('/configs', { signal: d.signal })
  const configs = Array.isArray(rows) ? rows : []
  for (const [index, key] of LOCATION_KEYS.entries()) {
    const value = [location.lat, location.lng][index]
    const row = configs.find(config => config?.key === key)
    const same = String(row?.value ?? '').trim() !== '' && Number(row?.value) === value
    if (row && !same && Number.isInteger(Number(row.id)) && Number(row.id) > 0) await request(`/configs/${row.id}`, { method: 'PUT', body: { value: String(value) }, signal: d.signal })
  }
}

// Waits for the agent to settle every slot (`done`), asking again every 15 s. `{ session }` once it did, or `{ patch }` as the final answer.
const settle = async (d, h, first) => {
  let session = first
  d.emit({ status: 'loading', progress: { stage: 'stores', done: 0, total: 0 }, error: null })
  for (let polls = 0; !session.marketplace.done; polls++) {
    if (polls >= MAX_POLLS) return { patch: { status: 'error', error: 'unavailable' } }
    await d.wait(POLL_MS)
    if (d.signal.aborted) return { patch: null }
    try {
      const next = await d.source.get({ project: d.project, token: d.token, signal: d.signal })
      if (!next || next.id !== session.id || !next.marketplace) return { patch: h.NONE }
      session = next
    } catch (error) {
      if (d.signal.aborted) return { patch: null }
      // a short outage keeps waiting; a refusal will not change by asking again
      if (error?.code && error.retryable !== true) return { patch: h.failure(error) }
    }
  }
  return { session }
}

// Creates, in order, the stores of the session that are not live yet. Returns the stores of the project (`{ rows }`) or a final answer (`{ patch }`).
const createStores = async (d, h, session, creatable) => {
  const total = creatable.length
  const state = rows => creatable.filter(({ store }) => rows.some(row => row.external_id === onboardingExternalId(session.id, store.key) && row.enabled === true)).length
  d.emit({ status: 'applying', session, progress: { stage: 'creating-stores', done: 0, total }, error: null })
  const outcome = await h.withLock(d, async () => {
    // Another tab may have created some while this one waited for the lock; a store that is not of this session is not ours to build on.
    let live = await d.api().list(h.BUSINESS_PATH, d.signal)
    if (live.length && marketplaceSessionOf(live) !== session.id) return { patch: h.NONE }
    const api = d.api()
    let created = false
    for (const { store, draft: fresh } of creatable) {
      if (live.some(row => row.external_id === onboardingExternalId(session.id, store.key) && row.enabled === true)) continue
      const key = journalKey(d, store.key)
      const stored = readDraft(d.storage, key)
      const draft = stored?.source === ONBOARDING_A_SOURCE && stored.sessionId === session.id && stored.storeKey === store.key && !stored.journal.published ? stored : fresh
      try {
        await api.publish(draft, d.user.id, value => d.storage.setItem(key, JSON.stringify(value)))
        created = true
        try { d.storage.removeItem(key) } catch {}
      } catch (error) {
        if (d.signal.aborted) throw error
        // The API refused this one store: the others still go up, and a later load tries it again.
        if (!error?.rejected) return { patch: { status: 'error', error: 'apply_failed', session } }
      }
      live = await d.api().list(h.BUSINESS_PATH, d.signal)
      d.emit({ progress: { stage: 'creating-stores', done: state(live), total } })
    }
    if (created) try { await d.afterPublish?.() } catch {}
    return { rows: live }
  })
  return outcome
}

// The ready screen: the live stores in project order. `hasMenu` is read from the store itself (after the apply Convex has no menu left).
const readyOf = async (d, h, session, rows) => {
  const { websiteProduct } = await d.waitForProject()
  // the marketplace is born private like a restaurant (same publisher): its links carry the preview token, derived from `siteUrl`
  // and `privacy` by the arrival state (mergeArrivalState), so a Revoke or a Make public also reaches every store link.
  const [websiteUrl, privacy] = await Promise.all([websiteUrlOf(d, websiteProduct), h.readPrivacy(d)])
  const stores = await Promise.all(rows.map(async row => {
    let hasMenu = false
    try { hasMenu = (await d.api().list(`/business/${Number(row.id)}/categories?params=id&page_size=1`, d.signal)).length > 0 } catch (error) { if (d.signal.aborted) throw error }
    return { key: parseMarketplaceExternalId(row.external_id).key, id: Number(row.id), name: row.name ?? null, slug: row.slug ?? null, enabled: true, hasMenu, siteUrl: websiteUrl && row.slug ? `${websiteUrl}/store/${encodeURIComponent(row.slug)}` : null }
  }))
  const main = stores.find(store => store.hasMenu) || stores[0]
  d.emit({ status: 'ready', session, business: h.toBusiness(rows.find(row => Number(row.id) === main.id)), marketplace: { stores }, progress: null, siteUrl: websiteUrl, privacy, error: null, menuUpdate: null })
}

/**
 * `rows` are the stores the project already has (all of this session, or none). `session` is Convex's, when it is known already.
 * Returns the final patch, or null when the ready screen was emitted (the late work after it has finished).
 */
export const marketplaceArrive = async (d, h, { rows, session: known = null, dismissed = false }) => {
  d.emit({ status: 'loading' })
  let session = known || await h.getSession(d)
  // Stores already exist and Convex does not answer: stay silent (the normal Home) and let the next load try again; never `ready` without its session.
  if (!session && rows.length) return h.NONE
  // A dismissal counts only once Convex was told (`appliedAt`); before that the arrival goes on, so no store is left half-made and `applied` is sent.
  if (dismissed && session?.appliedAt != null) return h.NONE
  // Only the session these stores came from may add stores to them or be told they are live.
  if (session && rows.length && session.id !== marketplaceSessionOf(rows)) session = null
  let live = rows
  let creatable = []
  if (session?.marketplace && session.appliedAt == null && session.businessId == null) {
    if (!session.marketplace.done) {
      const settled = await settle(d, h, session)
      if (!settled.session) return settled.patch
      session = settled.session
    }
    if (session.appliedAt == null && session.marketplace.done) {
      creatable = session.marketplace.stores.map(store => ({ store, draft: marketplaceStoreDraft(session, store, { email: d.user.email }) })).filter(item => item.draft)
      if (creatable.length) {
        const outcome = await createStores(d, h, session, creatable)
        if (!outcome.rows) return outcome.patch
        live = outcome.rows
      }
    }
  }
  const enabled = live.filter(row => row.enabled === true)
  if (!enabled.length) return live.length ? { status: 'error', error: 'store_inactive' } : creatable.length ? { status: 'error', error: 'apply_failed', session } : h.NONE
  if (h.appliedLongAgo(session?.appliedAt)) return h.NONE
  await readyOf(d, h, session, enabled.sort((a, b) => Number(a.id) - Number(b.id)))
  // Convex learns about the stores here; a failure is not fatal, the next load finds them and tries again.
  if (creatable.length && session.appliedAt == null) {
    const rowOf = ({ store }) => live.find(row => row.external_id === onboardingExternalId(session.id, store.key))
    const rowsOf = creatable.map(rowOf)
    if (rowsOf.every(row => row?.enabled === true)) {
      // Two tries: a project whose configs cannot be written still tells Convex.
      try { await setDefaultLocation(d, creatable[0].draft.form.location) } catch (error) { if (d.signal.aborted) throw error }
      try {
        await d.source.markApplied({ project: d.project, token: d.token, sessionId: session.id, businessIds: rowsOf.map(row => Number(row.id)), signal: d.signal })
      } catch (error) {
        if (d.signal.aborted) throw error
      }
    }
  }
  return null
}
