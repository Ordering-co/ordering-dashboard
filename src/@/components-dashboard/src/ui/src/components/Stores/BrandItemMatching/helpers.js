import React, { useCallback, useEffect, useRef, useState } from 'react'

import { getKeyHolders, targetKey, targetOf } from '../../../../../components/BrandItemMatching/itemMatchingApi'
import { translateApiMessage } from '../../../../../utils/translateApiMessage'

// small helpers of the Item matching tab (no markup).

/** «_name_» tokens of a translated text → a string. */
export const fmt = (template, values) => Object.entries(values).reduce(
  (text, [name, value]) => text.split(`_${name}_`).join(String(value)),
  template
)

/** «_name_» tokens → nodes, so a number can be an .odc-figure and the whole text still reads as one sentence. */
export const fmtNodes = (template, values) => template.split(/(_[a-z]+_)/).map((part, index) => {
  const name = part.match(/^_([a-z]+)_$/)?.[1]
  return name && values[name] !== undefined ? <React.Fragment key={index}>{values[name]}</React.Fragment> : part
})

/**
 * One request with its state: `status` is `loading`, `ready` or `error` (`idle` while `enabled` is false). A newer request makes an older
 * answer worthless. `reload()` asks again with the same inputs and keeps what is on screen (`refreshing` is true meanwhile), so the rows
 * and the focus stay where they are; a change of `deps` is another question and starts from nothing. `load` is read at call time.
 */
export const useRequest = (load, deps, enabled = true) => {
  const [state, setState] = useState({ status: enabled ? 'loading' : 'idle', data: null, error: null, refreshing: false })
  const [nonce, setNonce] = useState(0)
  const loadRef = useRef(load)
  loadRef.current = load
  const lastInputs = useRef(null)
  useEffect(() => {
    if (!enabled) {
      lastInputs.current = null
      setState({ status: 'idle', data: null, error: null, refreshing: false })
      return undefined
    }
    const inputs = [...deps, enabled]
    const previous = lastInputs.current
    const reloading = !!previous && previous.length === inputs.length && inputs.every((value, index) => Object.is(value, previous[index]))
    lastInputs.current = inputs
    let current = true
    setState(prev => (reloading && prev.status === 'ready'
      ? { ...prev, refreshing: true }
      : { status: 'loading', data: null, error: null, refreshing: false }))
    Promise.resolve()
      .then(() => loadRef.current())
      .then(
        data => { if (current) setState({ status: 'ready', data, error: null, refreshing: false }) },
        error => { if (current) setState({ status: 'error', data: null, error, refreshing: false }) }
      )
    return () => { current = false }
  }, [...deps, nonce, enabled])
  const reload = useCallback(() => setNonce(value => value + 1), [])
  return { ...state, reload }
}

/** The most repeated value, `[value, count]`, or null. */
export const mostCommon = (values) => {
  const counts = new Map()
  values.filter(Boolean).forEach(value => counts.set(value, (counts.get(value) ?? 0) + 1))
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0] ?? null
}

/** `{ id: name }` of the stores (and shared-menu owners) the entries name; api-core says it also for stores that are turned off. */
export const namesOf = (entries) => {
  const names = {}
  entries.forEach(entry => {
    if (entry.businessId != null && entry.businessName) names[entry.businessId] = entry.businessName
    if (entry.ownerBusinessId != null && entry.ownerName) names[entry.ownerBusinessId] = entry.ownerName
  })
  return names
}

/** Name of a store: what the data says first, then the list of the brand's stores, «Store #id» as the last resort. */
export const makeStoreName = (t, stores, seen = {}) => (id) => (
  seen[id] || stores.find(store => String(store.id) === String(id))?.name || fmt(t('BRAND_ITEM_MATCHING_STORE_FALLBACK', 'Store #_id_'), { id })
)

/** Focus goes back to the table after a change that may have taken away the row (and its button) that opened a dialog. */
export const useTableFocus = (settled) => {
  const ref = useRef(null)
  const pending = useRef(false)
  const lose = () => { pending.current = true }
  useEffect(() => {
    if (!pending.current || !settled) return undefined
    // twice: the dialog gives the focus back when it has left, which may be after the data came back
    const check = (last) => () => {
      const active = document.activeElement
      if ((!active || active === document.body) && ref.current?.isConnected) {
        ref.current.focus()
        pending.current = false
      } else if (last) pending.current = false
    }
    const timers = [window.setTimeout(check(false), 60), window.setTimeout(check(true), 400)]
    return () => timers.forEach(timer => window.clearTimeout(timer))
  })
  return { ref, expectFocusLoss: lose }
}

/**
 * The text of a failed outcome of a write (one item). A duplicate and a record that is gone have their own words; any other failure says what
 * the API said about that item (its `message`, already in the language of the request), and our own words only when it said nothing.
 */
export const describeFailure = (t, outcomeOrError) => {
  const codes = outcomeOrError?.codes ?? outcomeOrError?.messages ?? []
  if (outcomeOrError?.duplicate || codes.some(code => /catalog_key_duplicate/i.test(code))) {
    return t('BRAND_ITEM_MATCHING_ERROR_DUPLICATE', 'Another item of that store already uses this key.')
  }
  if (outcomeOrError?.notFound || codes.some(code => /catalog_key_not_found|not_found/i.test(code))) {
    return t('BRAND_ITEM_MATCHING_ERROR_NOT_FOUND', "That item doesn't exist anymore.")
  }
  const message = outcomeOrError?.message && !outcomeOrError?.messages ? outcomeOrError.message : outcomeOrError?.messages?.[0]
  return translateApiMessage(t, message, t('BRAND_ITEM_MATCHING_ERROR_SAVE', "The key couldn't be saved."))
}

/** The text of a failed read. */
export const describeLoadError = (t, error, fallback) => translateApiMessage(t, error?.messages?.[0], fallback)

export const TYPE_LABELS = (t) => ({
  products: t('BRAND_ITEM_MATCHING_TYPE_PRODUCTS', 'Products'),
  extras: t('BRAND_ITEM_MATCHING_TYPE_EXTRAS', 'Extras'),
  options: t('BRAND_ITEM_MATCHING_TYPE_OPTIONS', 'Options'),
  suboptions: t('BRAND_ITEM_MATCHING_TYPE_SUBOPTIONS', 'Suboptions')
})

/** Which items of which type can be given a key by hand under a strategy (SKU and external ID are never edited). */
export const canEditKey = (strategy, type) => (
  strategy === 'franchise_key' || (strategy === 'sku' && (type === 'extras' || type === 'options'))
)

export const PAGE_SIZE = 25

// Two records with the same name are told apart by their id and, for extras, options and suboptions, the record they belong to
export const identify = (t, row) => (row.parentId != null
  ? fmt(t('BRAND_ITEM_MATCHING_IDENTIFY_PARENT', 'ID _id_ · in ID _parent_'), { id: row.id, parent: row.parentId })
  : fmt(t('BRAND_ITEM_MATCHING_IDENTIFY', 'ID _id_'), { id: row.id }))

/** SKU or external ID and the id, the way a person (and a screen reader) tells records with one name apart: «SKU PZ-1 · ID 22». */
export const identifiersOf = (t, entry, strategy) => {
  const parts = []
  if (entry.matchValue && entry.matchValue !== entry.key) {
    // a candidate says what it matched by (`match`); any other record, what the strategy matches by; with franchise keys it is the key itself
    const by = entry.match ?? (strategy === 'sku' || strategy === 'external_id' ? strategy : null)
    if (by === 'sku') parts.push(fmt(t('BRAND_ITEM_MATCHING_IDENT_SKU', 'SKU _value_'), { value: entry.matchValue }))
    else if (by === 'external_id') parts.push(fmt(t('BRAND_ITEM_MATCHING_IDENT_EXTERNAL_ID', 'External ID _value_'), { value: entry.matchValue }))
  }
  parts.push(fmt(t('BRAND_ITEM_MATCHING_IDENTIFY', 'ID _id_'), { id: entry.id }))
  return parts.join(' · ')
}

/** A record of a shared menu whose owner is in another brand can't be written from here. */
export const foreignText = (t, entry, storeName) => fmt(
  t('BRAND_ITEM_MATCHING_FOREIGN', 'Belongs to a shared menu of _owner_ (another brand). Set its key from that brand.'),
  { owner: entry.ownerName ?? storeName(entry.ownerBusinessId) }
)

/**
 * Before a key is saved: who else already uses it? A key is what links items between stores, so saving one that other items hold links them
 * with these too. `confirm(signature, targets, key, known)` resolves true when nothing else holds the key, or when the person has already been
 * shown who does and pressed again for the same `signature` (the key and what would be written); otherwise it keeps `review` with those items,
 * for the dialog to show, and resolves false. A failed check is `error`: nothing is sent and the next press asks again.
 * `sellers(target)` says which stores sell the record a target writes (see `sellersOf`): a holder that one of them sells, of a type a target has,
 * is a clash (the key is unique in the catalog of the store that SELLS the item).
 */
export const useKeyReview = ({ ctx, brandId, strategy }) => {
  const [review, setReview] = useState(null) // { signature, others }
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState(false)
  const confirm = async (signature, targets, key, known = [], sellers = target => [target.business_id]) => {
    // pressed again for the same key and the same writes: the person saw who else uses it, so it goes (unless some would clash)
    if (review?.signature === signature) return review.conflicts.length === 0
    setChecking(true)
    setError(false)
    try {
      const holders = await getKeyHolders(ctx, brandId, { key, strategy, types: [...new Set(targets.map(target => target.type))] })
      const seen = new Set([...targets, ...known].map(targetKey))
      const outside = holders.filter(holder => !seen.has(targetKey(targetOf(holder))))
      // One item per store and type for a key: a holder sold in a store that also sells a target of this batch, of the same type, would be refused
      // (409), so it is a conflict to settle (change the key, or leave that target out), not one more item to link
      const clashes = holder => targets.some(target => target.type === holder.type && sellers(target).some(seller => seller === holder.businessId || seller === holder.ownerBusinessId))
      const conflicts = outside.filter(clashes)
      const others = outside.filter(holder => !clashes(holder))
      if (conflicts.length || others.length) {
        setReview({ signature, others, conflicts })
        return false
      }
      return true
    } catch (failure) {
      setError(true)
      return false
    } finally {
      setChecking(false)
    }
  }
  return { review, checking, error, confirm }
}
