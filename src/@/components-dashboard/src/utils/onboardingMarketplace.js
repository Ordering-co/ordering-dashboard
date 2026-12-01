import { ONBOARDING_A_SOURCE, validOnboardingSessionId, validOnboardingStoreKey, validateForm } from './storeOnboarding'
import { draftFromOnboardingSession } from './onboardingSessionDraft'

// (contract v1.3): the pure half of the marketplace arrival. A marketplace session carries up to three stores; the dashboard
// creates each one as a sample store with the data of a real place (no phone, no email), with the external_id `onboarding-a:<sessionId>:<key>`.

const EXTERNAL_ID = new RegExp(`^${ONBOARDING_A_SOURCE}:([^:]+):([^:]+)$`)

/** `{ sessionId, key }` of a marketplace store's external_id, or null (a restaurant's `onboarding-a:<sessionId>` has no key). */
export const parseMarketplaceExternalId = value => {
  const match = typeof value === 'string' ? EXTERNAL_ID.exec(value) : null
  return match && validOnboardingSessionId(match[1]) && validOnboardingStoreKey(match[2]) ? { sessionId: match[1], key: match[2] } : null
}

/** The session id when every row is a marketplace store of that same one (1 to 3 rows), else null. */
export const marketplaceSessionOf = rows => {
  const parsed = Array.isArray(rows) && rows.length >= 1 && rows.length <= 3 ? rows.map(row => parseMarketplaceExternalId(row?.external_id)) : []
  return parsed.length && parsed.every(item => item && item.sessionId === parsed[0].sessionId) && new Set(parsed.map(item => item.key)).size === parsed.length ? parsed[0].sessionId : null
}

/**
 * The draft of one marketplace store, or null when it does not validate (it is skipped, never blocks the others). The real business's phone
 * and email never reach the store: the email is the owner's, as everywhere else. No website color per store. A store without a menu is
 * created with `menuPending`, like a restaurant whose menu has not arrived.
 */
export const marketplaceStoreDraft = (session, store, { email = '', timezone } = {}) => {
  const imported = store.menu.status === 'imported'
  const draft = draftFromOnboardingSession(
    { ...session, business: { ...store.business, phone: null, email: null }, branding: { color: null }, menu: { ...store.menu, data: imported ? store.menu.data : null } },
    { email, timezone, storeKey: store.key }
  )
  draft.form.sample = true
  if (!draft.form.categories.length) draft.form.menuPending = true
  return validateForm(draft.form).length ? null : draft
}
