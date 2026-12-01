import { createDraft, ONBOARDING_A_SOURCE } from './storeOnboarding'
import { validWebsiteColor, validWebsiteTarget } from './storeOnboardingAppearance'

// turns a sanitized onboarding session into a store-onboarding draft the existing walkthrough, validators
// and publisher accept as they are.

const ORDER_TYPE_IDS = { delivery: 1, pickup: 2, dine_in_qr: 3 }

// FNV-1a: deterministic, so the same external_id gives the same key on every load (the publisher derives slugs and its journal from keys).
const hash = value => {
  let h = 0x811c9dc5
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(36).padStart(7, '0')
}
// validMenuIdentities needs /^[a-z0-9-]+$/i and a unique first 8 characters. The first 4 are the position in base 36, which
// is unique by construction (the sanitizer caps menus far below 36^4); the next 4 and the tail come from the hash.
export const menuKey = (externalId, index) => `${index.toString(36).padStart(4, '0')}${hash(externalId)}`

const byRank = (a, b) => (a.item.rank ?? Infinity) - (b.item.rank ?? Infinity) || a.index - b.index
const sorted = items => items.map((item, index) => ({ item, index })).sort(byRank).map(({ item }) => item)

// shortcut: only categories and products with plain fields are applied (name, description, image, price, rank, enabled).
// Extras, options, suboptions, metafields and menus are dropped because the walkthrough publisher creates one REST resource per item
// (about two requests per product, so a 2000-product menu takes minutes). Upgrade to syncs/menus v2 when owners need modifiers or big menus.
// Disabled (sold out) products and categories are carried with `enabled: false` so the store gets them switched off instead of losing
// them (schema: `enabled` = «whether the product is available»). A category is kept whenever it has any product. `is_hidden` is dropped.
export const menuFromData = (data) => {
  const seen = new Set()
  const products = new Map()
  for (const product of sorted((data?.products || []).filter(p => !p.is_hidden))) {
    if (seen.has(product.external_id)) continue
    seen.add(product.external_id)
    products.set(product.category_external_id, [...(products.get(product.category_external_id) || []), product])
  }
  let productIndex = 0
  const categories = []
  const seenCategories = new Set()
  for (const category of sorted(data?.categories || [])) {
    if (seenCategories.has(category.external_id)) continue
    seenCategories.add(category.external_id)
    // validateStep(5) rejects a category without products, so an empty one is not carried over.
    const items = (products.get(category.external_id) || []).map(product => ({
      key: menuKey(product.external_id, productIndex++),
      name: product.name,
      price: String(product.price),
      ...(product.description && { description: product.description }),
      ...(product.image && { images: product.image }),
      ...(product.enabled === false && { enabled: false })
    }))
    if (!items.length) continue
    categories.push({
      key: menuKey(category.external_id, categories.length),
      name: category.name,
      ...(category.description && { description: category.description }),
      ...(category.image && { image: category.image }),
      ...(category.enabled === false && { enabled: false }),
      products: items
    })
  }
  return categories
}

// `websiteTarget` is `{ siteId, themeId }` from getWebsiteAppearance: the color is only carried when the website can take it.
// `storeKey` (a marketplace store, ): the draft is one of up to three of the same session. Its nonce comes from the session and the
// key, so the slug is the same on every load and a reload finds the store by slug even without the local journal (/^[a-z0-9-]{8,}$/).
export const draftFromOnboardingSession = (session, { email = '', timezone, websiteTarget = null, storeKey = null } = {}) => {
  const { business, branding, answers, menu } = session
  const draft = createDraft(business.email || email, business.timezone || timezone)
  const form = draft.form
  Object.assign(form, {
    name: business.name,
    phone: business.phone || '',
    address: business.address || '',
    addressNotes: business.addressNotes || '',
    location: business.location,
    logo: business.logoUrl || '',
    header: business.coverUrl || ''
  })
  draft.imageOrigins = {
    logo: { url: form.logo, source: business.logoSource ?? null },
    header: { url: form.header, source: business.coverSource ?? null }
  }
  draft.menuProvider = menu.provider ?? null
  if (business.schedule) form.schedule = business.schedule
  // A timezone from the session is final; without one the walkthrough still applies the project default.
  if (business.timezone) draft.defaultsPending = false
  const types = [...new Set(answers.fulfill.map(kind => ORDER_TYPE_IDS[kind]))].sort()
  form.orderTypes = types.length ? types : [2]
  if (branding.color && validWebsiteColor(branding.color) && validWebsiteTarget(websiteTarget)) {
    form.websiteColor = branding.color
    form.websiteAppearanceTarget = { siteId: websiteTarget.siteId, themeId: websiteTarget.themeId }
  }
  if (menu.status === 'pending') form.menuPending = true
  else {
    form.categories = menuFromData(menu.data)
    if (form.categories.length) form.menuMode = 'manual'
  }
  // The import the menu came from, so a newer one can replace it while the store is not published (useOnboardingArrival).
  draft.menuImportId = menu.currentImportId ?? null
  draft.source = ONBOARDING_A_SOURCE
  draft.sessionId = session.id
  if (storeKey) {
    draft.storeKey = storeKey
    draft.nonce = `${hash(`${session.id}:${storeKey}`)}${hash(`${storeKey}:${session.id}`)}`
  }
  return draft
}
