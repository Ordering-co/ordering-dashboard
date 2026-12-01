import React, { useEffect, useRef, useState } from 'react'

import { useApi } from '../../../contexts/ApiContext'
import { useSession } from '../../../contexts/SessionContext'
import {
  BUILDER_SCOPE_PAGE_SIZE,
  getBuilderPageFailure,
  getBuilderScopeBusiness,
  getBuilderFranchiseMatching,
  getBuilderFranchiseStoreCount,
  getBuilderScopeFranchise,
  getBuilderThemeSchema,
  listBuilderFranchisePublicBusinesses,
  listBuilderScopeBusinesses,
  listBuilderScopeFranchises,
  updateBuilderProduct,
  uploadBuilderProductImage
} from '../builderApi'
import { formRecipientSettings, validFormRecipients } from '../formRecipients'

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

const getIn = (tree, path) => path.reduce((node, key) => (isObject(node) ? node[key] : undefined), tree)

const hasIn = (tree, path) => {
  const parent = getIn(tree, path.slice(0, -1))
  return isObject(parent) && Object.prototype.hasOwnProperty.call(parent, path[path.length - 1])
}

const setIn = (tree, [key, ...rest], value) => {
  const node = isObject(tree) ? tree : {}
  if (!rest.length) return { ...node, [key]: value }
  return { ...node, [key]: setIn(node[key], rest, value) }
}

/** Takes the key out, and the maps it leaves empty. */
const unsetIn = (tree, [key, ...rest]) => {
  if (!isObject(tree) || !(key in tree)) return tree
  const { [key]: child, ...others } = tree
  if (!rest.length) return others
  const next = unsetIn(child, rest)
  return isObject(next) && !Object.keys(next).length ? others : { ...others, [key]: next }
}

const sameValue = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** What each website type picks, and the list it picks it from; `tracking` (order tracking only) picks nothing. */
export const SCOPE_MODES = {
  marketplace: null,
  single_store: { kind: 'stores', key: 'businessId' },
  franchise: { kind: 'franchises', key: 'franchiseId' },
  tracking: null
}

const modeOf = ({ businessId, franchiseId }) => (franchiseId ? 'franchise' : businessId ? 'single_store' : 'marketplace')

/**
 * A website's scope: its type (`mode`) and what it picks, one store, one
 * franchise, or neither (the marketplace or order tracking only); never
 * both. A type with nothing picked yet keeps both null.
 */
const normalizeScope = ({ mode, businessId = null, franchiseId = null } = {}) => {
  const type = SCOPE_MODES[mode] !== undefined ? mode : modeOf({ businessId, franchiseId })
  return {
    mode: type,
    businessId: type === 'single_store' ? businessId ?? null : null,
    franchiseId: type === 'franchise' ? franchiseId ?? null : null
  }
}

/** The product's saved scope: a saved `tracking_only` wins as the type, over a saved store or franchise. */
const scopeOf = (product) => (product?.settings?.tracking_only === true
  ? normalizeScope({ mode: 'tracking' })
  : normalizeScope({ businessId: product?.business_id ?? null, franchiseId: product?.franchise_id ?? null }))

/** The scope's type picks something it hasn't yet: it can't be saved. */
export const isScopeIncomplete = (scope) => {
  const mode = SCOPE_MODES[scope?.mode]
  return !!mode && !scope[mode.key]
}

/** A store's id as a number when it's written in digits ("5" → 5); anything else as it is. */
const toId = (value) => (typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value)

const sameId = (a, b) => a !== null && a !== undefined && b !== null && b !== undefined && String(a) === String(b)

/** Most pages of the public list read looking for the main store (100 stores each); past it, it stays unknown. */
const MAIN_STORE_PUBLIC_MAX_PAGES = 20

const wholeNumber = (value) => (value === null || value === undefined || value === '' || !Number.isInteger(Number(value)) ? null : Number(value))

const NO_STORE_COUNT = { total: null, loading: false, error: false }

const EMPTY_LIST = { items: [], search: '', page: 0, totalPages: 0, total: 0, loading: false, loaded: false, error: false }

/**
 * One picker's list, a page at a time: `load({ search })` asks for the first
 * page of a search (nothing when it already has it, unless `force`),
 * `load({ more: true })` for the next one, added to what is shown. An older
 * answer never overwrites a newer one. Another `scopeKey` (what the list is
 * of, like a franchise) empties it at once, and answers still on their way
 * are dropped.
 */
const useScopeList = (fetchPage, scopeKey = null) => {
  const requestRef = useRef(0)
  const [list, setList] = useState(EMPTY_LIST)
  const [listKey, setListKey] = useState(scopeKey)
  if (listKey !== scopeKey) {
    // Derived during render, so no render ever shows the old key's rows
    setListKey(scopeKey)
    setList(EMPTY_LIST)
    requestRef.current++
  }
  const listRef = useRef(list)
  listRef.current = list

  const load = async ({ search, more = false, force = false } = {}) => {
    const prev = listRef.current
    const text = search === undefined ? prev.search : String(search).trim()
    if (more) {
      if (prev.loading || !prev.loaded || prev.error || prev.page >= prev.totalPages) return
    } else if (!force && text === prev.search && (prev.loading || (prev.loaded && !prev.error))) {
      return
    }
    const page = more ? prev.page + 1 : 1
    const requestId = ++requestRef.current
    listRef.current = { ...prev, search: text, loading: true, error: false }
    setList(current => ({ ...current, search: text, loading: true, error: false }))
    const response = await fetchPage({ page, pageSize: BUILDER_SCOPE_PAGE_SIZE, search: text })
    if (requestId !== requestRef.current) return
    if (response.error) {
      setList(current => ({ ...current, loading: false, error: true }))
      return
    }
    const rows = (Array.isArray(response.result) ? response.result : []).filter(item => item && item.id !== undefined && item.id !== null)
    const pagination = response.pagination || {}
    setList(current => {
      const items = more ? [...current.items, ...rows.filter(row => !current.items.some(item => sameId(item.id, row.id)))] : rows
      return {
        items,
        search: text,
        page: Number(pagination.current_page) || page,
        totalPages: Number(pagination.total_pages) || 0,
        total: Number(pagination.total) || items.length,
        loading: false,
        loaded: true,
        error: false
      }
    })
  }

  return [list, load]
}

/**
 * What a Builder website shows whatever its theme (`site` of its
 * schema): its scope, the marketplace, one store, one franchise, or order
 * tracking only, and its settings (name, description, its own HTML and
 * code, the app banner). They're the product's, saved with its own Save,
 * not in a theme's draft; a theme reads them in `values.site`.
 *
 * The scope (`scope`: `mode`, `businessId`, `franchiseId`) changes with
 * `setScopeMode`, which drops the id the new type doesn't take, and
 * `setScope`. The stores and the franchises to pick from (`scopeOptions`)
 * load a page at a time from the backoffice, searched on the server:
 * `loadScopeOptions(kind, { search, more, force })`, `kind` being `stores` or
 * `franchises`. The picked one (`scopeSelection`) is read by its id when no
 * loaded page has it. Order tracking only is a type of the scope, not a
 * setting of its own: picking it, or picking another type away from it, is
 * one change (`scopeEdit`), saved as the product's `tracking_only`.
 *
 * Changes stay here until `save` sends them (`PUT products/{id}` with the
 * product's name): `edits` has the shape of `settings` under `site`, a null
 * taking a key's default back. `settings.invalid` answers `errors` by path
 * (`site.name`); a type with nothing picked isn't sent (`scope.incomplete`).
 * What the product saved that this version of the schema no longer takes
 * (`product.settings_invalid`) is dropped when it saves; `settings` comes
 * without it, or with a number out of its range at the closest limit
 * (`.out_of_range`), which it saves. `settings_upgrade_dropped` names what converting the
 * settings to this version lost.
 * The schema (`schemaState`) names and orders what is shown.
 *
 * The main store of a full website (`site.main_store`, ) is picked
 * among the enabled stores of the scope's franchise (`scope.franchiseId`,
 * edited or saved): `mainStoreOptions` has the shape of `scopeOptions.stores`
 * (`items, search, page, totalPages, total, loading, loaded, error`) and is
 * emptied when the franchise changes, never showing another one's stores;
 * `loadMainStores({ search, more, force })` loads it, doing nothing without a
 * franchise. `mainStoreSelection` is null while the effective `site.main_store`
 * (its edit, even a null, else the saved one) is null, else `{ item, loading,
 * missing, error }` like `scopeSelection`; `reloadMainStoreSelection()` reads it
 * again after it couldn't be read. The main store is saved with the scope, in
 * the same `PUT`, since the API checks it against the franchise sent with it.
 * `mainStoreOffline` is true only when the website's own list of the franchise's
 * stores (the public one, which leaves out paused stores and those without a
 * menu) was read to its end without the main store: the website then shows the
 * first available store. A list that can't be read, or is too long, is unknown,
 * never offline.
 *
 * A franchise website's own settings: `franchiseStoreCount` (`{ total,
 * loading, error }`) is how many enabled stores the scope's franchise has, read with
 * one minimal request each time the franchise changes (`total` is null while it
 * isn't known). With the franchise's `site.franchise_store_choice` on `menu_first`,
 * saving without a main store isn't sent: `site.main_store` is refused in place.
 * `franchiseMatching` (; `{ loading, error, strategy, issues }`, null otherwise) is what the
 * franchise's item matching says (see getBuilderFranchiseMatching): read only for an administrator
 * (`user.level` 0), with the franchise on menu first, and once per franchise, not on each edit.
 * `uploadImage(key, file)` (key: the setting's path, `site.brand.logo`) uploads a
 * setting that is an image and sets its url, answering `{ ok, errorCodes, limits }`
 * like the theme's; `editorAction` is `upload:<key>` while it does.
 */
export const BuilderSiteSettings = (props) => {
  const { UIComponent, productId, product, onProductChange, onPageFailure } = props

  const [ordering] = useApi()
  const [{ token, user }] = useSession()
  const [edits, setEdits] = useState({})
  const [scopeEdit, setScopeEdit] = useState(null)
  const [recipientDraftVersion, setRecipientDraftVersion] = useState(0)
  const [fieldErrors, setFieldErrors] = useState({})
  const [errorCodes, setErrorCodes] = useState([])
  const [saving, setSaving] = useState(false)
  const [editorAction, setEditorAction] = useState(null)
  const [franchiseStoreCount, setFranchiseStoreCount] = useState(NO_STORE_COUNT)
  const [schemaState, setSchemaState] = useState({ loading: true, schema: null, format: null, error: false })
  // The picked store or franchise when no loaded page has it, by `${kind}:${id}`
  const [picked, setPicked] = useState({})
  const schemaRequest = useRef(0)

  const [stores, loadStores] = useScopeList((options) => listBuilderScopeBusinesses(ordering, token, options))
  const [franchises, loadFranchises] = useScopeList((options) => listBuilderScopeFranchises(ordering, token, options))
  const scopeOptions = { stores, franchises }

  const current = { site: product?.settings || {} }
  const savedScope = scopeOf(product)
  // The product's saved store or franchise, even while `tracking_only` ignores it: picking that type back brings it
  const savedIds = { businessId: product?.business_id ?? null, franchiseId: product?.franchise_id ?? null }
  const scope = scopeEdit ?? savedScope
  const hasEdits = Object.keys(edits).length > 0 || !!scopeEdit

  const mainStoreFranchiseId = scope.franchiseId ?? null
  const [mainStoreOptions, loadMainStoresList] = useScopeList(
    (options) => listBuilderScopeBusinesses(ordering, token, { ...options, franchiseId: mainStoreFranchiseId }),
    mainStoreFranchiseId === null ? null : String(mainStoreFranchiseId)
  )

  /** Changes one setting (`['site', …]`); null takes its default back, and going back to what is saved drops the change. */
  const setValue = (path, next) => {
    const key = path.join('.')
    // The main store's id is a number: a saved "5" and a picked 5 are the same store
    const normalize = key === 'site.main_store'
      ? toId
      : key === 'site.form_recipients' ? formRecipientSettings : (value) => value
    const value = normalize(next)
    const saved = normalize(hasIn(current, path) ? getIn(current, path) : null)
    setEdits(prev => (sameValue(value, saved) ? unsetIn(prev, path) : setIn(prev, path, value)))
    // The API answers the main store without a path: picking another one clears that refusal
    if (key === 'site.main_store') setErrorCodes(prev => prev.filter(code => !code.startsWith('main_store.')))
    // Store first doesn't need a main store: the refusal for menu first without one goes with the choice
    const cleared = key === 'site.franchise_store_choice' ? [key, 'site.main_store'] : [key]
    if (key === 'site.franchise_store_choice') setErrorCodes(prev => prev.filter(code => !code.startsWith('main_store.')))
    setFieldErrors(prev => {
      if (!cleared.some(item => item in prev)) return prev
      return Object.fromEntries(Object.entries(prev).filter(([item]) => !cleared.includes(item)))
    })
  }

  /**
   * One store, one franchise, or neither (the marketplace): never both.
   * `item`, the picked row, is kept to show it whatever page is loaded.
   */
  const setScope = ({ item, ...next } = {}) => {
    const value = normalizeScope(next)
    const mode = SCOPE_MODES[value.mode]
    if (item && mode && sameId(item.id, value[mode.key])) {
      setPicked(prev => ({ ...prev, [`${mode.kind}:${item.id}`]: { item } }))
    }
    setScopeEdit(sameValue(value, savedScope) ? null : value)
    setErrorCodes([])
    // Another franchise: the main store was the old one's. Back to the saved franchise, its saved main store comes back
    if (value.mode === 'franchise' && !sameId(value.franchiseId, scope.franchiseId)) {
      if (sameId(value.franchiseId, savedScope.franchiseId)) setEdits(prev => unsetIn(prev, ['site', 'main_store']))
      else setValue(['site', 'main_store'], null)
    }
  }

  /**
   * Another website type: the id of the one it was goes; back to the saved
   * type, its saved pick comes back; another type with a saved pick of its
   * own (a store or franchise `tracking_only` was ignoring) brings that back too.
   */
  const setScopeMode = (mode) => {
    if (SCOPE_MODES[mode] === undefined || mode === scope.mode) return
    if (mode === savedScope.mode) { setScope(savedScope); return }
    const picker = SCOPE_MODES[mode]
    const savedId = picker && savedIds[picker.key]
    setScope(savedId ? { mode, [picker.key]: savedId } : { mode })
  }

  const discard = () => {
    setEdits({})
    setRecipientDraftVersion(value => value + 1)
    setScopeEdit(null)
    setFieldErrors({})
    setErrorCodes([])
  }

  /** Answers `{ ok, errorCodes }`; on success the product is the API's answer. */
  const save = async () => {
    if (!hasEdits) return { ok: true, errorCodes: [] }
    // An image still uploading would land in the edits after this save was sent, and the answer would wipe it
    if (editorAction?.startsWith('upload:')) return { ok: false, errorCodes: [] }
    if (scopeEdit && isScopeIncomplete(scopeEdit)) {
      setErrorCodes(['scope.incomplete'])
      return { ok: false, errorCodes: ['scope.incomplete'] }
    }
    // Menu first shows the main store's menu before any store is chosen: without one there is nothing to show
    if (scope.mode === 'franchise' && storeChoice === 'menu_first' && mainStoreId === null) {
      setFieldErrors(prev => ({ ...prev, 'site.main_store': 'main_store.required' }))
      return { ok: false, errorCodes: ['settings.invalid'] }
    }
    // Into or out of order tracking, the type wins over any `tracking_only` of `edits.site`: one change, never a half state
    const tracking = scopeEdit && (scopeEdit.mode === 'tracking' || savedScope.mode === 'tracking')
    const settings = { ...(edits.site || {}), ...(tracking ? { tracking_only: scopeEdit.mode === 'tracking' } : {}) }
    // Keep the experience draft while switching types. Saving as tracking drops it from the request.
    if (scope.mode === 'tracking') delete settings.experience
    // The franchise's own settings stay in the draft (`edits`) while another type is picked, but only a franchise sends them
    if (scope.mode !== 'franchise') {
      delete settings.brand
      delete settings.franchise_store_choice
    }
    if (!showFormRecipients) delete settings.form_recipients
    if (settings.form_recipients && !validFormRecipients(settings.form_recipients)) {
      setFieldErrors(prev => ({ ...prev, 'site.form_recipients': 'form_recipients.invalid' }))
      return { ok: false, errorCodes: ['settings.invalid'] }
    }
    const hasSettings = Object.keys(settings).length > 0
    if (!scopeEdit && !hasSettings) {
      discard()
      return { ok: true, errorCodes: [] }
    }
    setSaving(true)
    const response = await updateBuilderProduct(ordering, token, productId, {
      name: product?.name,
      ...(scopeEdit ? { businessId: scopeEdit.businessId, franchiseId: scopeEdit.franchiseId } : {}),
      ...(hasSettings ? { settings } : {})
    })
    setSaving(false)
    if (response.error) {
      const pageFailure = getBuilderPageFailure(response)
      if (pageFailure) onPageFailure && onPageFailure(pageFailure)
      setErrorCodes(response.errorCodes || [])
      if (Array.isArray(response.errors)) setFieldErrors(Object.fromEntries(response.errors.map(item => [item.path, item.code])))
      return { ok: false, errorCodes: response.errorCodes || [] }
    }
    const { apps, ...updated } = response.result || {}
    onProductChange && onProductChange(updated)
    discard()
    return { ok: true, errorCodes: [] }
  }

  /** A page of the project's enabled stores (`stores`) or franchises (`franchises`) to pick the scope from. */
  const loadScopeOptions = (kind, options) => {
    if (!token) return
    if (kind === 'stores') return loadStores(options)
    if (kind === 'franchises') return loadFranchises(options)
  }

  /** A page of the enabled stores of the scope's franchise, to pick the main store from. */
  const loadMainStores = (options) => {
    if (!token || mainStoreFranchiseId === null) return
    return loadMainStoresList(options)
  }

  // The picked one: from a loaded page, else read by its id
  const pickedMode = SCOPE_MODES[scope.mode]
  const pickedId = pickedMode ? scope[pickedMode.key] : null
  const pickedKey = pickedMode && pickedId ? `${pickedMode.kind}:${pickedId}` : null
  const listedItem = pickedKey ? scopeOptions[pickedMode.kind].items.find(item => sameId(item.id, pickedId)) : null
  const scopeSelection = !pickedKey
    ? null
    : listedItem ? { item: listedItem, loading: false, missing: false, error: false } : { item: null, loading: true, missing: false, error: false, ...picked[pickedKey] }

  const readPicked = async (kind, id, key) => {
    setPicked(prev => ({ ...prev, [key]: { loading: true } }))
    const response = kind === 'stores' ? await getBuilderScopeBusiness(ordering, token, id) : await getBuilderScopeFranchise(ordering, token, id)
    const item = !response.error && response.result && typeof response.result === 'object' && !Array.isArray(response.result) ? response.result : null
    // No answer (status 0) can be tried again; any other refusal means it's gone, or not this user's
    setPicked(prev => ({ ...prev, [key]: item ? { item, loading: false } : { item: null, loading: false, missing: response.status !== 0, error: response.status === 0 } }))
  }

  useEffect(() => {
    if (!token || !pickedKey || listedItem || picked[pickedKey]) return
    readPicked(pickedMode.kind, pickedId, pickedKey)
  }, [token, pickedKey, !!listedItem])

  /** Reads the picked one again after it couldn't be read. */
  const reloadScopeSelection = () => {
    if (token && pickedKey && !listedItem) readPicked(pickedMode.kind, pickedId, pickedKey)
  }

  // The main store: its edit when it has one (even null), else the saved one
  const storeChoice = hasIn(edits, ['site', 'franchise_store_choice']) ? getIn(edits, ['site', 'franchise_store_choice']) : getIn(current, ['site', 'franchise_store_choice'])
  const mainStoreId = (hasIn(edits, ['site', 'main_store']) ? getIn(edits, ['site', 'main_store']) : getIn(current, ['site', 'main_store'])) ?? null
  const mainStoreKey = mainStoreId === null ? null : `main_store:${mainStoreId}`
  const mainStoreListed = mainStoreKey ? mainStoreOptions.items.find(item => sameId(item.id, mainStoreId)) : null
  const mainStoreSelection = !mainStoreKey
    ? null
    : mainStoreListed ? { item: mainStoreListed, loading: false, missing: false, error: false } : { item: null, loading: true, missing: false, error: false, ...picked[mainStoreKey] }

  useEffect(() => {
    if (!token || !mainStoreKey || mainStoreListed || picked[mainStoreKey]) return
    readPicked('stores', mainStoreId, mainStoreKey)
  }, [token, mainStoreKey, !!mainStoreListed])

  /** Reads the main store again after it couldn't be read. */
  const reloadMainStoreSelection = () => {
    if (token && mainStoreKey && !mainStoreListed) readPicked('stores', mainStoreId, mainStoreKey)
  }

  // Is the main store on the website's public list? Read page by page; any doubt (error, no array, no pagination, too many pages) leaves it unknown
  // Only a franchise's full website shows a main store: anything else asks nothing
  const experience = hasIn(edits, ['site', 'experience']) ? getIn(edits, ['site', 'experience']) : getIn(current, ['site', 'experience'])
  const showFormRecipients = scope.mode !== 'tracking' && experience === 'full_website'
  const recipientStoreId = showFormRecipients && (scope.mode === 'franchise' ? mainStoreId : scope.businessId)
  const [recipientStore, setRecipientStore] = useState(null)
  const [recipientStoreAttempt, setRecipientStoreAttempt] = useState(0)
  useEffect(() => {
    if (!token || !recipientStoreId) return undefined
    let stale = false
    setRecipientStore({ id: recipientStoreId, loading: true })
    getBuilderScopeBusiness(ordering, token, recipientStoreId, { fields: ['email'] }).then(response => {
      if (stale) return
      setRecipientStore({
        id: recipientStoreId,
        email: typeof response.result?.email === 'string' ? response.result.email.trim() : '',
        error: response.error && response.status !== 404
      })
    })
    return () => { stale = true }
  }, [token, ordering?.root, recipientStoreId, recipientStoreAttempt])

  const offlineKey = scope.mode === 'franchise' && experience === 'full_website' && mainStoreFranchiseId !== null && mainStoreKey ? `${mainStoreFranchiseId}:${mainStoreId}` : null
  const [offlineState, setOfflineState] = useState({ key: null })
  useEffect(() => {
    if (!offlineKey) return
    // Back on a store read before: its old answer may be out of date, so no warning until this read confirms it
    setOfflineState({ key: null })
    let stale = false
    const run = async () => {
      for (let pageNumber = 1; pageNumber <= MAIN_STORE_PUBLIC_MAX_PAGES; pageNumber++) {
        const response = await listBuilderFranchisePublicBusinesses(ordering, mainStoreFranchiseId, pageNumber)
        if (stale || response.error || !Array.isArray(response.result)) return
        if (response.result.some(item => sameId(item?.id, mainStoreId))) return
        const currentPage = wholeNumber(response.pagination?.current_page)
        const totalPages = wholeNumber(response.pagination?.total_pages)
        if (currentPage !== pageNumber || totalPages === null) return
        if (pageNumber >= totalPages) {
          setOfflineState({ key: offlineKey })
          return
        }
      }
    }
    run()
    return () => { stale = true }
  }, [offlineKey])
  const mainStoreOffline = offlineState.key === offlineKey && offlineKey !== null

  // How many enabled stores the franchise has: one request for a page of one, whose pagination has the total
  useEffect(() => {
    if (!token || mainStoreFranchiseId === null) {
      setFranchiseStoreCount(NO_STORE_COUNT)
      return undefined
    }
    let stale = false
    setFranchiseStoreCount({ total: null, loading: true, error: false })
    getBuilderFranchiseStoreCount(ordering, token, mainStoreFranchiseId).then(({ error, total }) => {
      if (!stale) setFranchiseStoreCount({ total, loading: false, error })
    })
    return () => { stale = true }
  }, [token, ordering?.root, mainStoreFranchiseId])

  // Item matching: only with menu first, where a cart moves between stores, and only for an administrator, who is the
  // one that can read the keys. Read once per franchise, not on each edit: the choice changing back and forth asks nothing again.
  // «Menu first» as the editor reads it: the edit, else the saved value, else the schema's default (a website that never set it, or whose edit
  // went back to the default, is on the default; the settings card shows the notice for it, so it is read for it too).
  const effectiveStoreChoice = storeChoice ?? schemaState.schema?.site?.franchise_store_choice?.$value
  const matchingWanted = user?.level === 0 && mainStoreFranchiseId !== null && effectiveStoreChoice === 'menu_first'
  const [matching, setMatching] = useState({})
  const [matchingRetry, setMatchingRetry] = useState(0)
  useEffect(() => {
    // a failed read is not kept: coming back to menu first (or Retry) asks again
    if (!token || !matchingWanted || (matching[mainStoreFranchiseId] && !matching[mainStoreFranchiseId].error)) return
    const id = mainStoreFranchiseId
    setMatching(prev => ({ ...prev, [id]: { loading: true, error: false } }))
    getBuilderFranchiseMatching(ordering, token, id).then(({ error, strategy, issues }) => {
      setMatching(prev => ({ ...prev, [id]: { loading: false, error, strategy, issues } }))
    })
  }, [token, ordering?.root, matchingWanted, mainStoreFranchiseId, matchingRetry])
  const matchingNow = matchingWanted ? matching[mainStoreFranchiseId] ?? null : null
  const franchiseMatching = matchingNow?.error ? { ...matchingNow, retry: () => setMatchingRetry(count => count + 1) } : matchingNow

  /**
   * Uploads the file of a setting that is an image (`key`: its path, `site.brand.logo`) and sets its url there.
   * Answers `{ ok, errorCodes, limits }`; `limits` has what the refusal names (`formats`, `maxBytes`, `maxSide`, `maxPixels`).
   */
  const uploadImage = async (key, file) => {
    setEditorAction(`upload:${key}`)
    const response = await uploadBuilderProductImage(ordering, token, productId, key, file)
    setEditorAction(null)
    if (response.error || !response.result?.url) {
      const pageFailure = getBuilderPageFailure(response)
      if (pageFailure) onPageFailure && onPageFailure(pageFailure)
      const { formats, maxBytes, maxSide, maxPixels } = response
      return { ok: false, errorCodes: response.errorCodes || [], limits: { formats, maxBytes, maxSide, maxPixels } }
    }
    setValue(key.split('.'), response.result.url)
    return { ok: true, errorCodes: [], limits: {} }
  }

  /** The website's schema: its `site` sections say what is shown. */
  const loadSchema = async () => {
    const requestId = ++schemaRequest.current
    setSchemaState(prev => ({ ...prev, loading: true, error: false }))
    const response = await getBuilderThemeSchema(ordering, token, productId)
    if (requestId !== schemaRequest.current) return
    if (response.error) {
      const pageFailure = getBuilderPageFailure(response)
      if (pageFailure) onPageFailure && onPageFailure(pageFailure)
      setSchemaState({ loading: false, schema: null, format: null, error: true })
      return
    }
    setSchemaState({ loading: false, schema: response.result?.schema ?? null, format: response.result?.format ?? null, error: false })
  }

  useEffect(() => {
    discard()
    if (!token || !productId) return
    loadSchema()
  }, [token, productId])

  return (
    <>
      {UIComponent && (
        <UIComponent
          {...props}
          schemaState={schemaState}
          reloadSchema={loadSchema}
          current={current}
          edits={edits}
          fieldErrors={fieldErrors}
          errorCodes={errorCodes}
          scope={scope}
          scopeChanged={!!scopeEdit}
          scopeOptions={scopeOptions}
          scopeSelection={scopeSelection}
          scopeIncomplete={isScopeIncomplete(scope)}
          showFormRecipients={showFormRecipients}
          recipientDraftVersion={recipientDraftVersion}
          recipientStore={recipientStoreId && (sameId(recipientStore?.id, recipientStoreId) ? recipientStore : { loading: true })}
          reloadRecipientStore={() => setRecipientStoreAttempt(value => value + 1)}
          saving={saving}
          editorAction={editorAction}
          franchiseStoreCount={franchiseStoreCount}
          franchiseMatching={franchiseMatching}
          uploadImage={uploadImage}
          hasEdits={hasEdits}
          setValue={setValue}
          setScope={setScope}
          setScopeMode={setScopeMode}
          loadScopeOptions={loadScopeOptions}
          reloadScopeSelection={reloadScopeSelection}
          mainStoreOptions={mainStoreOptions}
          mainStoreSelection={mainStoreSelection}
          mainStoreOffline={mainStoreOffline}
          loadMainStores={loadMainStores}
          reloadMainStoreSelection={reloadMainStoreSelection}
          save={save}
          discard={discard}
        />
      )}
    </>
  )
}
