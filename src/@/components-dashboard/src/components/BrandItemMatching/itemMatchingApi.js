// (dashboard F2): Brand › Item matching. Pure fetch helpers and normalizers for the franchise item-matching API
// (api-core PR 3959 + the coverage, candidates and bulk endpoints that ship with it). No React and no UI: the UI of
// `ui/src/components/Stores/BrandItemMatching` calls these with `ctx = { root, token }`. Every shape the API may still change
// (candidates, coverage, bulk result) is read in ONE normalizer below, so adjusting it is a change in this file only.

export const STRATEGIES = ['shared_menu', 'franchise_key', 'sku', 'external_id']
export const DEFAULT_STRATEGY = 'shared_menu'
export const TYPES = ['products', 'extras', 'options', 'suboptions'] // plural everywhere: filters, paths, entries and the bulk body
export const MAX_BULK = 200 // items per `PUT catalog-keys` (the API takes 200 at most)
export const MAX_KEY_LENGTH = 255

/** `${root}/franchises/{id}`: the base of every call here (an e2e spec intercepts the URLs that start with it). */
export const franchiseUrl = (root, franchiseId) => `${root}/franchises/${franchiseId}`

export class ItemMatchingError extends Error {
  constructor (messages, status, cause, raw) {
    const list = (Array.isArray(messages) ? messages : [messages]).filter(message => typeof message === 'string' && message.trim())
    super(list[0] || 'Request failed')
    this.name = 'ItemMatchingError'
    this.messages = list
    this.status = status
    this.cause = cause
    this.raw = raw // the whole body the API answered (the bulk PUT may carry per item results next to an error)
    this.codes = list
    this.duplicate = status === 409 || list.some(message => /catalog_key_duplicate/i.test(message))
    this.notFound = status === 404 || list.some(message => /catalog_key_not_found/i.test(message))
  }
}

const hasValue = value => value !== undefined && value !== null && value !== ''

export const buildQuery = (query = {}) => {
  const params = new URLSearchParams()
  Object.entries(query).forEach(([name, value]) => { if (hasValue(value)) params.set(name, String(value)) })
  const text = params.toString()
  return text ? `?${text}` : ''
}

/** One call: resolves `{ result, pagination }`, throws `ItemMatchingError` (API error envelope, HTTP failure or network). */
export const request = async (ctx, method, path, { query, body } = {}) => {
  let response
  try {
    // a path that starts with «/» is from the project's root (`/backoffice/businesses`); any other is under `franchises/`
    response = await fetch(`${ctx.root}${path.startsWith('/') ? '' : '/franchises/'}${path}${buildQuery(query)}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ctx.token}` },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    })
  } catch (error) {
    throw new ItemMatchingError([error?.message], 0, error)
  }
  let content = null
  try { content = await response.json() } catch (error) { content = null }
  if (content?.error || response.ok === false) throw new ItemMatchingError(content?.result ?? [], response.status, undefined, content)
  return { result: content?.result, pagination: content?.pagination ?? null, raw: content }
}

const asArray = value => (Array.isArray(value) ? value : [])
const numberOr = (value, fallback = 0) => (Number.isFinite(Number(value)) && value !== null && value !== '' ? Number(value) : fallback)
const totalOf = (pagination, fallback) => numberOr(pagination?.total ?? pagination?.total_items, fallback)

// ---- normalizers ----

export const normalizeStrategy = value => (STRATEGIES.includes(value) ? value : DEFAULT_STRATEGY)

/** A `catalog-keys` entry: `{ id, type, business_id, owner_business_id, parent_id, name, franchise_key, match_value, status }`. */
export const normalizeEntry = (raw = {}) => {
  const businessId = raw.business_id ?? null
  const ownerBusinessId = raw.owner_business_id ?? businessId
  return {
    id: raw.id ?? raw.entity_id,
    type: raw.type,
    businessId,
    ownerBusinessId,
    parentId: raw.parent_id ?? null,
    name: raw.name ?? '',
    // api-core names the store and the owner of a shared menu (also when they are turned off, which the stores list leaves out)
    businessName: hasValue(raw.business_name) ? String(raw.business_name) : null,
    ownerName: hasValue(raw.owner_business_name) ? String(raw.owner_business_name) : null,
    key: hasValue(raw.franchise_key ?? raw.key) ? String(raw.franchise_key ?? raw.key) : null,
    matchValue: hasValue(raw.match_value) ? String(raw.match_value) : null,
    status: raw.status ?? (hasValue(raw.franchise_key ?? raw.key) ? 'assigned' : 'missing'),
    // a record of a shared menu belongs to another store: its key is assigned (and valid) in that store
    shared: ownerBusinessId != null && businessId != null && ownerBusinessId !== businessId
  }
}

/** A row of `catalog-coverage`: `{ entity_id, name, key, covered, total, suggestions_count }` (+ optional match_value, owner_business_id). */
export const normalizeCoverageItem = (raw = {}) => ({
  id: raw.entity_id ?? raw.id,
  name: raw.name ?? '',
  key: hasValue(raw.key ?? raw.franchise_key) ? String(raw.key ?? raw.franchise_key) : null,
  covered: numberOr(raw.covered),
  total: numberOr(raw.total),
  suggestions: numberOr(raw.suggestions_count),
  matchValue: hasValue(raw.match_value) ? String(raw.match_value) : null,
  ownerBusinessId: raw.owner_business_id ?? null,
  ownerName: hasValue(raw.owner_business_name) ? String(raw.owner_business_name) : null
})

/**
 * `catalog-keys/candidates` (`result`): one element per store, `{ business_id, business_name?, linked: article|null, candidates: [article + { match }] }`;
 * an article is `{ entity_id, owner_business_id, name, key }` (the key is written in the owner's store).
 * `linked` is the item that already has the reference item's key in that store; `candidates` are the items of that store with the same SKU or
 * external ID (`match` says which).
 */
export const normalizeCandidates = (result, type) => asArray(result).map(raw => ({
  businessId: raw.business_id,
  businessName: raw.business_name ?? null,
  truncated: !!raw.truncated, // the API sends 20 candidates at most per store; with more, this says so
  linked: raw.linked ? normalizeEntry({ type, business_name: raw.business_name, ...raw.linked, business_id: raw.linked.business_id ?? raw.business_id }) : null,
  candidates: asArray(raw.candidates).map(candidate => ({
    ...normalizeEntry({ type, business_name: raw.business_name, ...candidate, business_id: candidate.business_id ?? raw.business_id }),
    match: candidate.match === 'external_id' ? 'external_id' : 'sku',
    matchValue: hasValue(candidate.match_value) ? String(candidate.match_value) : null
  }))
}))

/** `PUT catalog-keys` (bulk) answers at the root `{ results: [{ index, ok: true } | { index, ok: false, code, message }] }`, `index` relative to the batch sent. */
export const normalizeBulkResults = (raw) => new Map(asArray(raw?.results).map(row => [
  numberOr(row.index, -1),
  // `message` is the API's own text for that item (already in the language of the request); `code` says what kind of failure it is
  row.ok === true ? { ok: true, codes: [] } : { ok: false, codes: [row.code].filter(Boolean), message: hasValue(row.message) ? String(row.message) : null }
]))

export const targetKey = target => `${target.business_id}|${target.type}|${target.entity_id}`

/** Where the key of an entry is written: a record of a shared menu is keyed in the store that owns the menu. */
export const targetOf = (entry, key) => ({
  business_id: entry.ownerBusinessId ?? entry.businessId,
  type: entry.type,
  entity_id: entry.id,
  ...(key !== undefined ? { key } : {})
})

// ---- keys ----

const stripControl = text => Array.from(String(text ?? '')).filter(char => {
  const code = char.charCodeAt(0)
  return code > 31 && code !== 127
}).join('')

export const slugify = text => stripControl(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, MAX_KEY_LENGTH)

/**
 * The key to propose for an item: its SKU or external ID (`match_value`) when the strategy matches by it (`sku`, `external_id`), else the slug of
 * its name. With `franchise_key` (and for extras and options under `sku`) `match_value` is the key itself, so it is never a proposal.
 * Editable by the person.
 */
export const proposeKey = (entry, strategy) => {
  const value = strategy === 'sku' || strategy === 'external_id' ? stripControl(entry?.matchValue ?? '').trim() : ''
  return (value || slugify(entry?.name)).slice(0, MAX_KEY_LENGTH)
}

/** `null` when the key can be sent, else `'required'`, `'too_long'` or `'control'` (the API refuses control characters and more than 255). */
export const keyProblem = (key) => {
  const text = String(key ?? '')
  if (!text.trim()) return 'required'
  if (text.trim().length > MAX_KEY_LENGTH) return 'too_long'
  if (stripControl(text) !== text) return 'control'
  return null
}

/** One item per store and type for a key: groups of targets that would put the same key on two different items of one store. */
export const findStoreConflicts = (targets) => {
  const groups = new Map()
  asArray(targets).forEach(target => {
    const id = `${target.business_id}|${target.type}|${String(target.key ?? '').trim()}`
    if (!groups.has(id)) groups.set(id, { business_id: target.business_id, type: target.type, key: target.key, entityIds: new Set() })
    groups.get(id).entityIds.add(target.entity_id)
  })
  return [...groups.values()].filter(group => group.entityIds.size > 1).map(group => ({ ...group, entityIds: [...group.entityIds] }))
}

/**
 * The stores that sell a record: the owner of its menu and every store whose loaded entries are that same record (`owner_business_id` +
 * `entity_id`). api-core checks that a key is unique in the catalog of the store that SELLS the item, shared menu included, although the write
 * goes to the owner: so two records of one type that end with the same key in one selling store clash, wherever each one is written.
 * Only records of the target's type count (product 5 and extra 5 of one owner are not the same record).
 *
 * Its limit: it only knows the selling stores that have entries LOADED in the window (the selection, the page, the candidates). A store that sells
 * the record and is not loaded is not seen here; the server answers 409 for that, which is the final guarantee, and the item says so.
 */
export const sellersOf = (target, entries) => [...new Set([
  target.business_id,
  ...asArray(entries).filter(entry => entry.type === target.type && entry.ownerBusinessId === target.business_id && entry.id === target.entity_id && entry.businessId != null).map(entry => entry.businessId)
])]

/** The selling stores where two or more of the targets (all of one key) would end with that key on the same type: `[{ seller, type, targets }]`. */
export const findSellerConflicts = (targets, sellers) => {
  const groups = new Map()
  asArray(targets).forEach(target => sellers(target).forEach(seller => {
    const id = `${seller}|${target.type}`
    if (!groups.has(id)) groups.set(id, { seller, type: target.type, targets: new Map() })
    groups.get(id).targets.set(targetKey(target), target)
  }))
  return [...groups.values()].filter(group => group.targets.size > 1).map(group => ({ seller: group.seller, type: group.type, targets: [...group.targets.values()] }))
}

/** The same record picked twice (two stores of one shared menu) is one write. */
export const uniqueTargets = (targets) => {
  const seen = new Map()
  asArray(targets).forEach(target => { if (!seen.has(targetKey(target))) seen.set(targetKey(target), target) })
  return [...seen.values()]
}

// ---- calls ----

/** `GET franchises/{id}` → the franchise's `product_matching` (shared_menu when the API says nothing). */
export const getFranchise = async (ctx, franchiseId) => {
  const { result } = await request(ctx, 'GET', `${franchiseId}`)
  return { strategy: normalizeStrategy(result?.product_matching) }
}

/** `POST franchises/{id}` `{ product_matching }`. */
export const updateProductMatching = async (ctx, franchiseId, strategy) => {
  const { result } = await request(ctx, 'POST', `${franchiseId}`, { body: { product_matching: strategy } })
  return { strategy: normalizeStrategy(result?.product_matching ?? strategy) }
}

const BIG_PAGE = 100

/**
 * The brand's stores `{ id, name, enabled }`, ALL of them: turned off and paused included. It is the list the Brands tab of the Dashboard uses
 * to put stores in a brand (`BusinessBrandBUSIDetail`, administrators): `GET {root}/backoffice/businesses` with `where franchise_id = <brand>` and
 * no `enabled` condition, pages of 100, until the last. (`GET franchises/{id}/businesses` is the public list, only stores that are open.)
 */
export const getBrandStores = async (ctx, franchiseId) => {
  const where = JSON.stringify({ conditions: [{ attribute: 'franchise_id', value: franchiseId }], conector: 'AND' })
  const stores = []
  let previousFirst
  for (let page = 1; ; page++) {
    const { result, pagination } = await request(ctx, 'GET', '/backoffice/businesses', { query: { params: 'id,name,enabled', where, page, page_size: BIG_PAGE } })
    const rows = asArray(result)
    if (page > 1 && rows[0]?.id === previousFirst) break // an API that ignores `page` would repeat the first page forever
    previousFirst = rows[0]?.id
    stores.push(...rows.map(row => ({ id: row.id, name: row.name ?? '', enabled: row.enabled !== false })))
    const total = totalOf(pagination, null)
    // the end: a short page, or all the stores the API says there are
    if (rows.length < BIG_PAGE || (total !== null && stores.length >= total)) break
  }
  return stores
}

/** `GET franchises/{id}/catalog-keys` → `{ entries, total }`. Filters: business_id, type, strategy, status (all|issues|missing|duplicate), q, match_value, page, page_size. */
export const getCatalogKeys = async (ctx, franchiseId, filters = {}) => {
  const { result, pagination } = await request(ctx, 'GET', `${franchiseId}/catalog-keys`, { query: filters })
  const entries = asArray(result).map(normalizeEntry)
  return { entries, total: totalOf(pagination, entries.length) }
}

/** Every page of `catalog-keys` for a filter (pages of 100) → `{ entries, total }`. */
export const getAllCatalogKeys = async (ctx, franchiseId, filters = {}) => {
  const entries = []
  let total = 0
  for (let page = 1; ; page++) {
    const result = await getCatalogKeys(ctx, franchiseId, { ...filters, page, page_size: BIG_PAGE })
    entries.push(...result.entries)
    total = result.total
    if (result.entries.length < BIG_PAGE || entries.length >= total) break
  }
  return { entries, total }
}

/**
 * The records that already use a key (`catalog-keys?match_value=<key>`, with the key as its own match value for the editable types), of the types given:
 * saving that key on another item links them all with it. Resolves the entries, every page.
 */
export const getKeyHolders = async (ctx, franchiseId, { key, strategy, types }) => {
  const found = []
  for (const type of types) {
    const { entries } = await getAllCatalogKeys(ctx, franchiseId, { type, strategy, match_value: String(key).trim() })
    found.push(...entries.filter(entry => entry.key === String(key).trim()))
  }
  return found
}

/** `GET franchises/{id}/catalog-coverage` → `{ items, total }` (the items of the reference store with the stores that have their key). */
export const getCoverage = async (ctx, franchiseId, filters = {}) => {
  const { result, pagination } = await request(ctx, 'GET', `${franchiseId}/catalog-coverage`, { query: filters })
  const items = asArray(result).map(normalizeCoverageItem)
  return { items, total: totalOf(pagination, items.length) }
}

/** `GET franchises/{id}/catalog-keys/candidates` → one element per store (see `normalizeCandidates`). */
export const getCandidates = async (ctx, franchiseId, filters = {}) => {
  const { result } = await request(ctx, 'GET', `${franchiseId}/catalog-keys/candidates`, { query: filters })
  return normalizeCandidates(result, filters.type)
}

export const putKey = async (ctx, franchiseId, target, key) => {
  await request(ctx, 'PUT', `${franchiseId}/catalog-keys/${target.business_id}/${target.type}/${target.entity_id}`, { body: { franchise_key: String(key).trim() } })
}

export const deleteKey = async (ctx, franchiseId, target) => {
  await request(ctx, 'DELETE', `${franchiseId}/catalog-keys/${target.business_id}/${target.type}/${target.entity_id}`)
}

/**
 * `PUT franchises/{id}/catalog-keys` in batches of 500: `{ items: [{ business_id, type, entity_id, key }] }`.
 * Resolves one outcome per item, in the same order: `{ ok, codes }`. A batch that fails as a whole marks all of its items failed (with the
 * error of the batch), so the person can retry just those. `onProgress(done, total)` is called after each batch.
 */
export const putKeysBulk = async (ctx, franchiseId, targets, { onProgress } = {}) => {
  const items = asArray(targets).map(target => ({
    business_id: target.business_id,
    type: target.type,
    entity_id: target.entity_id,
    key: String(target.key).trim()
  }))
  const outcomes = []
  for (let from = 0; from < items.length; from += MAX_BULK) {
    const batch = items.slice(from, from + MAX_BULK)
    let raw = null
    let failed = null
    try {
      raw = (await request(ctx, 'PUT', `${franchiseId}/catalog-keys`, { body: { items: batch } })).raw
    } catch (error) {
      failed = error
      raw = error.raw ?? null
    }
    if (Array.isArray(raw?.results)) {
      // the per item results are the truth, also when the answer carries an error status or flag
      const byIndex = normalizeBulkResults(raw)
      batch.forEach((_, index) => outcomes.push(byIndex.get(index) ?? { ok: false, codes: ['missing_result'] }))
    } else if (failed) {
      batch.forEach(() => outcomes.push({ ok: false, codes: failed.messages ?? [failed.message], message: failed.messages?.[0] ?? null, duplicate: failed.duplicate }))
    } else {
      batch.forEach(() => outcomes.push({ ok: false, codes: ['missing_result'] }))
    }
    onProgress?.(Math.min(from + batch.length, items.length), items.length)
  }
  return outcomes
}
