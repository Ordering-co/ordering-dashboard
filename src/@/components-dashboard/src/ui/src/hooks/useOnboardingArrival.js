import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import settings from '~/config'
import { useApi } from '../../../contexts/ApiContext'
import { useSession } from '../../../contexts/SessionContext'
import { useConfig } from '../../../contexts/ConfigContext'
import { useLanguage } from '../../../contexts/LanguageContext'
import { useProjectState } from '../contexts/ProjectContext'
import { createOnboardingApi } from '../../../utils/storeOnboardingApi'
import { draftKey, readDraft, validateForm, validOnboardingSessionId, ONBOARDING_A_SOURCE } from '../../../utils/storeOnboarding'
import { marketplaceSessionOf } from '../../../utils/onboardingMarketplace'
import { marketplaceArrive } from './marketplaceArrival'
import { changeStorePreview, onStorePreviewChange, readStorePreview, storePreviewUrl } from './useStorePreview'
import { ensureOnboardingWebsite } from '../../../utils/storeOnboardingBuilderSite'
import { resolveOnboardingSessionSource, validOnboardingImportId } from '../../../utils/onboardingSession'
import { onboardingBuilderLogo, readImageJournal } from '../../../utils/onboardingProjectImages'
import { draftFromOnboardingSession, menuFromData } from '../../../utils/onboardingSessionDraft'

// the single entry point the UI uses for "this project came from the website onboarding". The gate and Home both call it;
// one module-level entry per api root + user runs the work once and both read the same state.
//
//   status: checking | none | loading | applying | ready | needs-review | error
//   `checking` (the store list, every level-0 owner) must render the normal Home; `loading` only starts once the project may come
//   from the onboarding, so owners of other projects never see the arrival skeleton.
//   error codes: unauthorized, forbidden, unavailable (Convex), bad_response, apply_failed, storage_unavailable, store_inactive, invalid_session (status none).
//   Only `unavailable` and `apply_failed` are worth a retry button.
//   The arrival does not replace Home forever: a session applied more than 30 days ago, or one the owner dismissed ("Show full Home"),
//   reads as `none`. The dismissal is a per-project+user localStorage flag. A dismissed arrival still asks Convex once per load, until
//   30 days after the apply, whether a late menu arrived (contract v1.1); one that did un-dismisses the arrival.
//   `privacy` (null while unread | { unknown: true } | { private, token, hasPassword }) is the store's preview switch; `websiteUrl` is `siteUrl` with ?preview=<token> while
//   private. `updatePreview({ private?, password? })` and `revokePreview()` change it and reject when api-core refuses.
//   `menuUpdate` (null | { status: 'applying', done, total } | { status: 'done', reviewCount, importId } | { status: 'skipped', importId }
//   | { status: 'pending', importId, categories, products, reviewCount } | { status: 'error' }) is the late menu being added to the existing
//   store; it rides on `status: 'ready'`. `pending`: the store already has categories of its own (the owner imported a menu meanwhile), so the
//   emailed one waits for the owner: `addMenu()` adds it, `dismissMenu()` skips it (`skipped`: Convex is told so it stops reporting it). It
//   shows again after a reload until one of them runs. A failed category lookup is `error`, never an apply. `retryMenu()` repeats a failed
//   one without leaving the screen.

const BUSINESS_FIELDS = 'id,name,slug,enabled,external_id,logo,header,address'
const BUSINESS_PATH = `/business?params=${BUSINESS_FIELDS}&page_size=4`
const PREFIX = `${ONBOARDING_A_SOURCE}:`
// Failures of the optional website color. The store goes live without it instead of staying stuck on a website lookup.
const COLOR_ERRORS = new Set(['invalid_website_color', 'website_target_changed', 'website_color_unconfirmed', 'invalid_website_theme', 'ambiguous_website_theme', 'invalid_website_catalog', 'incomplete_website_catalog', 'ambiguous_website'])
// Static t() calls on purpose: the i18n scan only sees keys written this way.
export const progressLabel = (t, stage) => {
  if (stage === 'store') return t('ONBOARDING_ARRIVAL_PROGRESS_STORE', 'Creating your store…')
  if (stage === 'menu') return t('ONBOARDING_ARRIVAL_PROGRESS_MENU', 'Adding your menu…')
  if (stage === 'finishing') return t('ONBOARDING_ARRIVAL_PROGRESS_FINISHING', 'Getting your store ready…')
  if (stage === 'stores') return t('ONBOARDING_ARRIVAL_PROGRESS_STORES', 'Finding menus for your stores…')
  if (stage === 'creating-stores') return t('ONBOARDING_ARRIVAL_PROGRESS_CREATING_STORES', 'Creating your stores…')
  return ''
}
const NONE = Object.freeze({ status: 'none', session: null, business: null, progress: null, websiteUrl: null, siteUrl: null, privacy: null, error: null, menuUpdate: null, marketplace: null })
const RECHECK = Symbol('recheck')
const MAX_ARRIVAL_AGE = 30 * 24 * 60 * 60 * 1000
const dismissKey = storageKey => `${storageKey}:arrival-dismissed`
// When the demo was applied, kept with the dismissal so a dismissed arrival knows locally when its 30 days end.
const appliedAtKey = storageKey => `${storageKey}:arrival-applied-at`
const menuJournalKey = (storageKey, importId) => `${storageKey}:menu-journal:${importId}`
const menuDoneKey = storageKey => `${storageKey}:menu-done`
// Contract v1.4: the import the published store's menu came from, told to Convex with `applied` so a different current one reads as late.
// It is kept outside the draft because the walkthrough deletes the draft when it publishes, and `applied` can fail and be repeated next load.
const menuImportKey = storageKey => `${storageKey}:menu-import`
// A sample menu is not the session's menu. The owner's edits of the emailed menu cannot be told apart, so it still counts.
const rememberImport = (d, draft) => {
  const importId = draft.form.menuMode === 'sample' ? null : draft.menuImportId ?? null
  try { d.storage.setItem(menuImportKey(d.storageKey), JSON.stringify({ sessionId: draft.sessionId, importId })) } catch {}
}
const rememberedImport = (d, session) => {
  try {
    const { sessionId, importId } = JSON.parse(d.storage.getItem(menuImportKey(d.storageKey)))
    return sessionId === session.id && validOnboardingImportId(importId) ? importId : null
  } catch { return null }
}
// `appliedAt` is a number (ms) or a date string; an unknown or unparseable value is not "old".
const appliedMs = appliedAt => {
  const at = typeof appliedAt === 'number' ? appliedAt : Date.parse(appliedAt)
  return Number.isFinite(at) ? at : null
}
const appliedLongAgo = appliedAt => {
  const at = appliedMs(appliedAt)
  return at !== null && Date.now() - at > MAX_ARRIVAL_AGE
}
const stored = (d, key) => { try { return d.storage.getItem(key) } catch { return null } }
const dismissed = d => stored(d, dismissKey(d.storageKey)) === '1'

// A restaurant's external_id is `onboarding-a:<sessionId>` (session ids have no `:`): `onboarding-a:<sessionId>:<key>` is a marketplace store.
const fromOnboarding = row => typeof row?.external_id === 'string' && row.external_id.startsWith(PREFIX) && validOnboardingSessionId(row.external_id.slice(PREFIX.length))
const toBusiness = row => ({
  id: Number(row.id),
  name: row.name ?? null,
  slug: row.slug ?? null,
  enabled: row.enabled === true,
  external_id: row.external_id,
  logo: row.logo ?? null,
  header: row.header ?? null,
  address: row.address ?? null
})

// Progress is read from the publish journal: one unit per resource the publisher creates, plus the activation.
export const progressOf = draft => {
  const { journal, form } = draft
  const products = form.categories.reduce((count, category) => count + category.products.length, 0)
  const total = 2 + (form.orderTypes.includes(1) ? 1 : 0) + form.payments.length + form.categories.length + products
  const categories = Object.keys(journal.categories).length
  const items = Object.keys(journal.products).length
  const done = Math.min(total, (journal.businessId ? 1 : 0) + (journal.zoneId ? 1 : 0) + Object.keys(journal.payments).length + categories + items + (journal.published ? 1 : 0))
  const stage = Object.keys(journal.payments).length < form.payments.length ? 'store' : categories < form.categories.length || items < products ? 'menu' : 'finishing'
  return { stage, done, total }
}

const failure = error => {
  if (error?.code === 'invalid_session') return { ...NONE, error: 'invalid_session' }
  return { status: 'error', error: error?.code && error.code !== 'cancelled' ? error.code : 'unavailable' }
}

const withLock = (d, run) => d.locks ? d.locks.request(d.storageKey, { signal: d.signal }, run) : run()
const saveDraft = (d, draft) => d.storage.setItem(d.storageKey, JSON.stringify(draft))

// The walkthrough takes over: the draft is seeded where it reads it, at the first step that needs the owner.
const review = async (d, draft, session) => {
  const invalid = validateForm(draft.form)[0]
  draft.step = invalid ? (invalid.step === 4 ? 3 : invalid.step) : 5
  rememberImport(d, draft)
  try { await withLock(d, () => saveDraft(d, draft)) } catch (error) {
    if (d.signal.aborted) throw error
    return { status: 'error', error: 'storage_unavailable', session }
  }
  return { status: 'needs-review', session }
}

// Publishes under the same lock name the walkthrough uses, so a second tab or the walkthrough cannot publish at the same time.
// Returns `{ row }` (the published business) or a final state.
const apply = async (d, draft, session, websiteProduct) => {
  let publishingDraft = draft
  d.emit({ status: 'applying', session, progress: progressOf(publishingDraft), error: null })
  const save = value => { saveDraft(d, value); d.emit({ progress: progressOf(value) }) }
  const publish = async api => {
    try { return await api.publish(publishingDraft, d.user.id, save) } catch (error) {
      if (!publishingDraft.form.websiteColor || !COLOR_ERRORS.has(error?.message)) throw error
      publishingDraft.form.websiteColor = ''
      delete publishingDraft.form.websiteAppearanceTarget
      return api.publish(publishingDraft, d.user.id, save)
    }
  }
  try {
    const outcome = await withLock(d, async () => {
      // A second tab can save its image checkpoint while this one waits, even before the store exists.
      const saved = readDraft(d.storage, d.storageKey)
      if (saved?.journal.started && saved.sessionId === draft.sessionId) publishingDraft = saved
      if (!publishingDraft.journal.started && (await d.api().list(BUSINESS_PATH, d.signal)).length) return RECHECK
      rememberImport(d, publishingDraft)
      const api = d.api(websiteProduct)
      await publish(api)
      try { d.storage.removeItem(d.storageKey) } catch {}
      return api
    })
    if (outcome === RECHECK) return RECHECK
    try { await d.afterPublish?.() } catch {}
    return { row: await outcome.request(`/business/${publishingDraft.journal.businessId}?params=${BUSINESS_FIELDS}`) }
  } catch (error) {
    if (d.signal.aborted) throw error
    // The API refused the store before creating it: the owner can see and fix what it did not like in the walkthrough.
    if (error?.rejected && !publishingDraft.journal.started && !publishingDraft.journal.businessId) return review(d, publishingDraft, session)
    return { status: 'error', error: 'apply_failed', session }
  }
}

// "Your demo" is the Builder website the onboarding creates for the store. Its own lock name, so the link never waits behind the menu.
// The journal remembers the site this load created, so a crash resumes it instead of making a second one.
const builderSiteKey = storageKey => `${storageKey}:builder-site`
const findWebsiteUrl = async (d, business, session) => {
  const key = builderSiteKey(d.storageKey)
  // Read inside the lock: another tab may have created the site while this one waited.
  const run = () => {
    let journal = null
    try { journal = JSON.parse(d.storage.getItem(key)) } catch {}
    return ensureOnboardingWebsite({
      request: d.api().request,
      business,
      color: session?.branding?.color,
      logo: onboardingBuilderLogo(business.logo, session?.business, d.project),
      description: [business.name, session?.business?.address].filter(Boolean).join(' · '),
      journal: Number(journal?.businessId) === business.id ? journal : null,
      save: next => { try { d.storage.setItem(key, JSON.stringify(next)) } catch {} }
    })
  }
  try {
    return await (d.locks ? d.locks.request(key, { signal: d.signal }, run) : run())
  } catch { return null }
}

// the store's privacy (hooks/useStorePreview): the demo links carry ?preview=<token> while the store is private.
// null until the GET answers, then { private, token, hasPassword } or { unknown: true } (no controls, no public claim, plain url).
const readPrivacy = d => readStorePreview(d.api().request, { signal: d.signal, wait: d.wait })

const getSession = async d => {
  try { return await d.source.get({ project: d.project, token: d.token, signal: d.signal }) } catch { return null }
}

// Contract v1.1: a menu that arrived after the store was applied. Returns what to add to the store, or null.
// shortcut: slugs come from the item's position in this import, so a second late import of the same store that reorders items would
// create them again; Convex sends one late import per store today. Upgrade: match by a hash of external_id when that changes.
const lateMenuOf = session => {
  const { lateArrival, importId, data, provider, reviewCount } = session?.menu ?? {}
  if (!lateArrival || !importId || !data) return null
  const categories = menuFromData(data)
  return { importId, provider, reviewCount, categories, total: categories.length + categories.reduce((sum, category) => sum + category.products.length, 0) }
}
// What the late menu already created, per import: category and product keys to their ids. It is only a record for a crash and for a
// retry after Convex could not be told, so nothing is created twice or switched back on.
const readMenuJournal = (d, key) => {
  try {
    const journal = JSON.parse(d.storage.getItem(key))
    const ids = map => Object.fromEntries(Object.entries(Array.isArray(map) ? {} : map).filter(([, id]) => Number.isInteger(id) && id > 0))
    const images = readImageJournal(journal.images, d.project)
    return { categories: ids(journal.categories), products: ids(journal.products), ...(Object.keys(images).length && { images }) }
  } catch { return { categories: {}, products: {} } }
}
// The notice of a menu that was added (or skipped) and not closed yet survives a reload.
const readMenuDone = d => {
  try {
    const { importId, reviewCount, skipped } = JSON.parse(d.storage.getItem(menuDoneKey(d.storageKey)))
    if (!validOnboardingImportId(importId)) return null
    if (skipped === true) return { status: 'skipped', importId }
    return Number.isInteger(reviewCount) && reviewCount >= 0 ? { status: 'done', importId, reviewCount } : null
  } catch { return null }
}

const skippedBefore = (d, importId) => { const done = readMenuDone(d); return done?.status === 'skipped' && done.importId === importId }

// Adds the late menu to the existing store, then tells Convex. A failure of the apply is `menuUpdate.status: 'error'` (retryable); one of
// telling Convex is silent: the next load finds the journal complete, creates nothing and tells Convex again.
// Dedup: with an empty journal (this import created nothing yet) a store that has categories other than this import's own already has a
// menu, so the owner decides (`pending`): add it or dismiss it, and Convex is told either way (it deletes the emailed files). The journal is
// localStorage: after a crash and another browser it is empty while the store holds this import's own categories, which is why those do not
// count as foreign.
const PENDING = Symbol('pending')
const lateMenu = async (d, business, session, { importId, provider, reviewCount, categories, total }) => {
  const journalKey = menuJournalKey(d.storageKey, importId)
  let busy = false
  let failed = false
  let pending = false
  // The owner's choice ('add' | 'dismiss') outlives a failed add, so retrying does not ask again.
  let choice = null
  const run = async () => {
    if (busy) return
    busy = true
    failed = false
    pending = false
    let skipped = false
    const journal = readMenuJournal(d, journalKey)
    const progress = () => d.emit({ menuUpdate: { status: 'applying', done: Math.min(total, Object.keys(journal.categories).length + Object.keys(journal.products).length), total, importId } })
    progress()
    try {
      if (total) {
        const checkpoint = () => {
          try { d.storage.setItem(journalKey, JSON.stringify(journal)) } catch {}
          progress()
        }
        // re-read under the lock: another tab may have finished part of this import while this one waited
        skipped = await withLock(d, async () => {
          Object.assign(journal, readMenuJournal(d, journalKey))
          const api = d.api()
          const untouched = !Object.keys(journal.categories).length && !Object.keys(journal.products).length
          // Skipped before (Convex could not be told, so it still reports this import): never decide again, whatever the store holds now.
          if (skippedBefore(d, importId) || choice === 'dismiss') return true
          if (untouched && !choice && await api.foreignMenu({ businessId: business.id, categories, signal: d.signal })) return PENDING
          await api.applyMenu({ businessId: business.id, categories, provider, journal, checkpoint })
          return false
        })
        if (skipped === PENDING) {
          pending = true
          d.emit({ menuUpdate: { status: 'pending', importId, categories: categories.length, products: total - categories.length, reviewCount } })
          return
        }
      }
      try { d.storage.setItem(menuDoneKey(d.storageKey), JSON.stringify({ importId, reviewCount, ...(skipped && { skipped: true }) })) } catch {}
      d.emit({
        session: { ...session, menu: { ...session.menu, status: 'imported', data: null, lateArrival: false } },
        menuUpdate: skipped ? { status: 'skipped', importId } : { status: 'done', importId, reviewCount }
      })
      try {
        await d.source.markMenuApplied({ project: d.project, token: d.token, sessionId: session.id, importId, businessId: business.id, signal: d.signal })
        try { d.storage.removeItem(journalKey) } catch {}
      } catch {}
    } catch (error) {
      if (d.signal.aborted) throw error
      failed = true
      d.emit({ menuUpdate: { status: 'error', importId } })
    } finally { busy = false }
  }
  // `onMenuRetry` gets one function: no action retries a failed apply, 'add' | 'dismiss' answers a pending one.
  d.onMenuRetry?.(action => {
    if (action ? !pending : !failed) return
    if (action) choice = action
    return run().catch(() => {})
  })
  await run()
}

// Only the session the store was created from may add a menu to it or be told it was applied (Convex deletes that import's files).
const sessionOfStore = (session, row) => (session && `${PREFIX}${session.id}` === row.external_id ? session : null)

const ready = async (d, row, known) => {
  const business = toBusiness(row)
  const session = sessionOfStore(known || await getSession(d), row)
  if (appliedLongAgo(session?.appliedAt)) return NONE
  const late = lateMenuOf(session)
  d.emit({ status: 'ready', session, business, progress: null, websiteUrl: null, siteUrl: null, privacy: null, error: null, menuUpdate: late ? { status: 'applying', done: 0, total: late.total, importId: late.importId } : readMenuDone(d) })
  // Convex learns about the store here; a failure is not fatal, the next load finds the store and tries again.
  if (session && business.enabled && session.appliedAt == null) {
    try {
      await d.source.markApplied({ project: d.project, token: d.token, sessionId: session.id, businessId: business.id, importId: rememberedImport(d, session), signal: d.signal })
      try { d.storage.removeItem(menuImportKey(d.storageKey)) } catch {}
    } catch {}
  }
  const website = async () => {
    // The privacy is published as soon as it is known, and the site url on its own: `websiteUrl` is derived from the two (mergeArrivalState), so
    // a Revoke or a Make public that happens while the site is still being found is not overwritten by the first reading.
    const [, siteUrl] = await Promise.all([readPrivacy(d).then(privacy => d.emit({ privacy })), findWebsiteUrl(d, business, session)])
    if (siteUrl) d.emit({ siteUrl })
  }
  // The menu can take minutes: the store link does not wait for it.
  await Promise.all([website(), late && lateMenu(d, business, session, late)])
  return null
}

// Contract v1.4: the owner replied again with a new menu before the store was published. The unpublished draft takes its categories and
// keeps everything else the owner entered. Re-read under the lock: the walkthrough or another tab may have saved or published meanwhile.
// A draft whose menu may be edited (saved before v1.4, so without an id, or seeded while the menu was pending and now holding the owner's own)
// is left as it is, id included: the new menu stays "different", so after publishing Convex reports it as late and the owner chooses.
const reseedMenu = async (d, session) => {
  const { currentImportId, data } = session.menu
  if (currentImportId && data) {
    try {
      await withLock(d, () => {
        const draft = readDraft(d.storage, d.storageKey)
        if (!draft || draft.journal.started) return
        const edited = draft.menuImportId === undefined || (draft.menuImportId === null && draft.form.categories.length > 0)
        if (draft.menuImportId !== currentImportId && !edited) {
          // Patch the stored JSON, not the normalized draft: nothing else in it is rewritten.
          const raw = JSON.parse(d.storage.getItem(d.storageKey))
          raw.form.categories = menuFromData(data)
          if (raw.form.categories.length) raw.form.menuMode = 'manual'
          delete raw.form.menuPending
          delete raw.form.menuDrafts // the walkthrough keeps a menu per mode, and the old ones would come back on switching
          raw.menuImportId = currentImportId
          raw.menuProvider = session.menu.provider ?? null
          saveDraft(d, raw)
          draft.menuImportId = currentImportId
          draft.form.menuMode = raw.form.menuMode
        }
        rememberImport(d, draft)
      })
    } catch (error) {
      if (d.signal.aborted) throw error
      return { status: 'error', error: 'storage_unavailable', session }
    }
  }
  return { status: 'needs-review', session }
}

const fromScratch = async (d, depth) => {
  let session
  try { session = await d.source.get({ project: d.project, token: d.token, signal: d.signal }) } catch (error) {
    // Convex failing is no evidence that this project came from the onboarding: without a draft of its own, stay silent.
    const result = failure(error)
    return result.status === 'error' && readDraft(d.storage, d.storageKey)?.source !== ONBOARDING_A_SOURCE ? NONE : result
  }
  // Not from the onboarding, or already applied (the owner may have deleted that store on purpose): nothing to create.
  if (!session || session.appliedAt != null || session.businessId != null) return NONE
  // a marketplace never gets the restaurant store nor its walkthrough (`=== 'marketplace'`: a franchise does create its store).
  if (session.vertical === 'marketplace') return session.marketplace ? marketplaceArrive(d, HELPERS, { rows: [], session }) : NONE
  d.emit({ status: 'loading' })
  const { websiteProduct } = await d.waitForProject()
  const stored = readDraft(d.storage, d.storageKey)
  const mine = stored?.source === ONBOARDING_A_SOURCE && stored.sessionId === session.id
  if (stored && !mine && stored.journal.started) return NONE
  let outcome
  if (mine && !stored.journal.businessId && !stored.journal.published) {
    // Our own draft: the review the owner already is in, or a publish that stopped before the store existed.
    if (!stored.journal.started) return reseedMenu(d, session)
    outcome = await apply(d, stored, session, websiteProduct)
  } else {
    let websiteTarget = null
    if (session.branding.color) {
      try {
        const appearance = await d.api(websiteProduct).getWebsiteAppearance(d.signal)
        websiteTarget = { siteId: appearance.siteId, themeId: appearance.themeId }
      } catch {}
    }
    const draft = draftFromOnboardingSession(session, { email: d.user.email, websiteTarget })
    if (validateForm(draft.form).length) return review(d, draft, session)
    outcome = await apply(d, draft, session, websiteProduct)
  }
  if (outcome === RECHECK) return depth ? NONE : arrive(d, 1)
  if (!outcome.row) return outcome
  await ready(d, outcome.row, session)
  return null
}

const existing = async (d, row) => {
  const sessionId = row.external_id.slice(PREFIX.length)
  if (row.enabled !== true) {
    // A publish that stopped after creating the store: resume it from the journal.
    const stored = readDraft(d.storage, d.storageKey)
    if (stored?.source === ONBOARDING_A_SOURCE && stored.sessionId === sessionId && stored.journal.started && !stored.journal.published) {
      const { websiteProduct } = await d.waitForProject()
      const outcome = await apply(d, stored, null, websiteProduct)
      if (!outcome.row) return outcome === RECHECK ? NONE : outcome
      row = outcome.row
    }
  }
  // Disabled and not ours to resume: the store is not live, so it is not a demo to show.
  if (row.enabled !== true) return { status: 'error', error: 'store_inactive' }
  return ready(d, row, null)
}

// A dismissed arrival still asks Convex once per load, until 30 days after the apply, whether a late menu came. Only then does it come back.
const dismissedArrival = async (d, row) => {
  const appliedAt = Number(stored(d, appliedAtKey(d.storageKey)))
  if (appliedAt && appliedLongAgo(appliedAt)) return NONE
  const session = sessionOfStore(await getSession(d), row)
  const late = lateMenuOf(session)
  if (row.enabled !== true || !late || appliedLongAgo(session.appliedAt)) return NONE
  // A skipped import that Convex still reports (it could not be told) is not a new late menu: stay dismissed and tell Convex again.
  if (skippedBefore(d, late.importId)) {
    try { await d.source.markMenuApplied({ project: d.project, token: d.token, sessionId: session.id, importId: late.importId, businessId: Number(row.id), signal: d.signal }) } catch {}
    return NONE
  }
  try { d.storage.removeItem(dismissKey(d.storageKey)) } catch {}
  return ready(d, row, session)
}

const HELPERS = { BUSINESS_PATH, NONE, withLock, failure, toBusiness, appliedLongAgo, getSession, readPrivacy }

const arrive = async (d, depth = 0) => {
  const rows = await d.api().list(BUSINESS_PATH, d.signal)
  if (rows.length === 0) return fromScratch(d, depth) // `loading` starts once Convex has a session for it
  if (rows.length === 1 && fromOnboarding(rows[0])) {
    if (dismissed(d)) return dismissedArrival(d, rows[0])
    d.emit({ status: 'loading' })
    return existing(d, rows[0])
  }
  // up to three stores of one marketplace session (a 4th store of the owner is not ours: NONE, as a restaurant project with more than one row).
  if (marketplaceSessionOf(rows)) return marketplaceArrive(d, HELPERS, { rows, dismissed: dismissed(d) })
  return NONE // Any other project: no Convex call.
}

// The state machine. Everything it needs comes in `d`, so tests drive it with a fake api and source.
export const runOnboardingArrival = async d => {
  const patch = await arrive(d)
  if (patch) d.emit({ progress: null, ...patch })
}

// Module-level cache: one entry per api root + user, shared by every caller of the hook.
const entries = new Map()
const newEntry = () => ({ state: { ...NONE, status: 'checking' }, listeners: new Set(), ctx: {}, started: false, running: false, gen: 0, lastEmit: 0, abort: null, runToken: null, menuRetry: null, trailing: null })
const getEntry = key => {
  if (!entries.has(key)) entries.set(key, newEntry())
  return entries.get(key)
}
export const resetOnboardingArrivalCache = () => {
  entries.forEach(entry => entry.abort?.abort())
  entries.clear()
}
const LINK_KEYS = new Set(['websiteUrl', 'siteUrl', 'privacy'])
/**
 * The state after a patch. `websiteUrl` (Share demo, Open website, the framed preview, Your demo) is derived whenever the site url or the privacy
 * changes: the site url with ?preview=<token> while the store is private, as it is when public or unknown, and none until the privacy is read
 * (a private store is never linked without its token).
 */
export const mergeArrivalState = (state, patch) => {
  const next = { ...state, ...patch }
  const link = url => url && next.privacy ? storePreviewUrl(url, next.privacy) : null
  if ('siteUrl' in patch || 'privacy' in patch) next.websiteUrl = link(next.siteUrl)
  // a marketplace's store links follow the same privacy (each store keeps its plain `siteUrl`)
  if (next.marketplace && ('marketplace' in patch || 'privacy' in patch)) {
    next.marketplace = { ...next.marketplace, stores: next.marketplace.stores.map(store => ({ ...store, url: link(store.siteUrl) })) }
  }
  return next
}
const publishState = (entry, patch) => {
  // A big menu checkpoints thousands of times: progress-only updates (publish or late menu) are throttled, the last one always goes through.
  // A throttled one is kept and shown when the window ends, so a slow request after it does not leave an old count on screen.
  const unit = Object.keys(patch).length === 1 ? patch.progress || (patch.menuUpdate?.status === 'applying' && patch.menuUpdate) : null
  // The store link and its privacy arrive on their own schedule and do not replace a pending progress count.
  if (!Object.keys(patch).every(key => LINK_KEYS.has(key))) clearTimeout(entry.trailing)
  if (unit && Date.now() - entry.lastEmit < 120 && unit.done < unit.total) {
    entry.trailing = setTimeout(() => publishState(entry, patch), 120 - (Date.now() - entry.lastEmit))
    return
  }
  entry.lastEmit = Date.now()
  entry.state = mergeArrivalState(entry.state, patch)
  entry.listeners.forEach(listener => listener())
}
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
// Blocked storage (privacy modes) must read as "nothing stored" and fail the write, not crash the hook.
const browserStorage = () => {
  try { return window.localStorage } catch { return { getItem: () => null, setItem: () => { throw new Error('storage_unavailable') }, removeItem: () => {} } }
}

const start = entry => {
  const gen = ++entry.gen
  entry.abort?.abort()
  const abort = new AbortController()
  const { signal } = abort
  const { ctx } = entry
  entry.abort = abort
  entry.started = true
  entry.running = true
  entry.runToken = ctx.token
  const emit = patch => { if (!signal.aborted) publishState(entry, patch) }
  const api = (websiteProduct = null) => createOnboardingApi({ root: ctx.root, project: ctx.project, token: ctx.token, signal, websiteProduct })
  const waitForProject = async () => {
    // The website product is needed for the color and the store link; the project status settles in a moment.
    const deadline = Date.now() + 10000
    while (entry.ctx.projectLoading === true && Date.now() < deadline && !signal.aborted) await sleep(100)
    return { websiteProduct: entry.ctx.websiteProduct || null }
  }
  const d = {
    api,
    emit,
    signal,
    waitForProject,
    source: ctx.source,
    project: ctx.project,
    token: ctx.token,
    root: ctx.root,
    user: ctx.user,
    storageKey: ctx.storageKey,
    storage: browserStorage(),
    locks: globalThis.navigator?.locks,
    afterPublish: ctx.afterPublish,
    wait: sleep,
    onMenuRetry: retry => { entry.menuRetry = retry }
  }
  entry.menuRetry = null
  runOnboardingArrival(d)
    .catch(error => emit({ progress: null, ...failure(error) }))
    .finally(() => { if (entry.gen === gen) entry.running = false })
}
const restart = entry => {
  publishState(entry, { ...NONE, status: 'checking' })
  start(entry)
}

export const useOnboardingArrival = () => {
  const [ordering] = useApi()
  const [{ auth, token, user, loading }] = useSession()
  const [project] = useProjectState()
  const [, t] = useLanguage()
  const [, config] = useConfig()
  const source = useMemo(() => resolveOnboardingSessionSource({ config: settings, development: import.meta.env.DEV, search: window.location.search }), [])
  const enabled = Boolean(source && auth && !loading && user?.level === 0 && user?.id && ordering.root)
  const key = enabled ? draftKey(ordering.root, user.id) : null
  const entry = key ? getEntry(key) : null
  useEffect(() => {
    if (!entry) return
    Object.assign(entry.ctx, {
      source,
      token,
      root: ordering.root,
      storageKey: key,
      project: ordering.project || ordering.root.split('/').pop(),
      user: { id: user.id, email: user.email },
      projectLoading: project?.loading === true,
      websiteProduct: project?.websiteProduct ?? null,
      afterPublish: config?.refreshConfigs
    })
    if (!entry.started) start(entry)
    // An error left by another session's token is not this session's answer.
    else if (entry.state.status === 'error' && !entry.running && entry.runToken !== token) restart(entry)
  })
  // the privacy is cached with the entry, and Settings can change it while Home is not mounted: every mount of an arrival that is
  // already showing reads it again (a failed read keeps what is known), and a change made in Settings while it is mounted arrives by the bus.
  useEffect(() => {
    if (!entry) return undefined
    const off = onStorePreviewChange(privacy => publishState(entry, { privacy }))
    const controller = new AbortController()
    if (entry.state.status === 'ready') {
      readStorePreview(createOnboardingApi({ root: entry.ctx.root, token: entry.ctx.token, signal: controller.signal }).request, { signal: controller.signal }).then(privacy => {
        const known = entry.state.privacy && !entry.state.privacy.unknown
        if (!controller.signal.aborted && !(privacy.unknown && known)) publishState(entry, { privacy })
      })
    }
    return () => { off(); controller.abort() }
  }, [entry])
  const subscribe = useCallback(listener => {
    if (!entry) return () => {}
    entry.listeners.add(listener)
    return () => entry.listeners.delete(listener)
  }, [entry])
  const state = useSyncExternalStore(subscribe, useCallback(() => entry ? entry.state : NONE, [entry]))
  const retry = useCallback(() => { if (entry?.ctx.token && !entry.running) restart(entry) }, [entry])
  const retryMenu = useCallback(() => { entry?.menuRetry?.() }, [entry])
  const addMenu = useCallback(() => { entry?.menuRetry?.('add') }, [entry])
  const dismissMenu = useCallback(() => { entry?.menuRetry?.('dismiss') }, [entry])
  // PUT store_preview / POST store_preview/revoke. Both answer the new state, which replaces the privacy and every demo link
  // (Share demo, Open website, the framed preview, Your demo). A failure throws to the caller (a dialog), which shows it.
  const changePreview = useCallback(async (path, options) => {
    const privacy = await changeStorePreview(createOnboardingApi({ root: entry.ctx.root, token: entry.ctx.token }).request, path, options)
    publishState(entry, { privacy })
  }, [entry])
  const updatePreview = useCallback(body => changePreview('/store_preview', { method: 'PUT', body }), [changePreview])
  const revokePreview = useCallback(() => changePreview('/store_preview/revoke', { method: 'POST' }), [changePreview])
  // "Show full Home": remember it for this project + user and switch every caller to the normal Home now.
  const dismiss = useCallback(() => {
    if (!entry) return
    try {
      const storage = browserStorage()
      storage.setItem(dismissKey(entry.ctx.storageKey), '1')
      storage.setItem(appliedAtKey(entry.ctx.storageKey), String(appliedMs(entry.state.session?.appliedAt) ?? Date.now()))
    } catch {}
    entry.abort?.abort()
    publishState(entry, { ...NONE })
  }, [entry])
  return useMemo(() => {
    return { ...state, progress: state.progress && { ...state.progress, label: progressLabel(t, state.progress.stage) }, retry, retryMenu, addMenu, dismissMenu, dismiss, updatePreview, revokePreview }
  }, [state, t, retry, retryMenu, addMenu, dismissMenu, dismiss, updatePreview, revokePreview])
}
