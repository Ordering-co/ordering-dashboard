import React, { useEffect, useRef, useState } from 'react'

import { useLanguage } from '../../../../../index'
import {
  findSellerConflicts,
  getCandidates,
  getCatalogKeys,
  keyProblem,
  proposeKey,
  putKeysBulk,
  sellersOf,
  targetKey,
  targetOf,
  uniqueTargets
} from '../../../../../components/BrandItemMatching/itemMatchingApi'
import { TriangleAlert } from '../../Shared/Icon'
import { Button, Checkbox, DataTable, Dialog, InlineNotice, SegmentedControl, Select, Status, TextField } from '../../Shared/Product'
import { ForeignNote } from './ForeignNote'
import { HoldersNotice } from './HoldersNotice'
import { describeFailure, describeLoadError, fmt, foreignText, identifiersOf, makeStoreName, mostCommon, useKeyReview, useRequest } from './helpers'

// , «Link stores»: one row per store of the brand for one item of the reference store. A store that already has the key is
// done; one with an item of the same SKU or external ID has it chosen and marked (the person confirms, nothing is assigned alone); for
// the rest the person looks the item up in that store (the search starts with the item's name, but a name never matches by itself).
// Confirming writes every marked row in one bulk call (batches of 200), after checking which other items already use the key (the person
// confirms linking them too). Nothing can be saved until the comparison of the stores has come back well. A row that fails says why and stays
// marked: «Retry failed» sends only those. Records of a shared menu of another brand are read only.

const REFERENCE = 'reference'

export const LinkStoresDialog = ({ ctx, brand, strategy, type, item, referenceId, referenceName, stores, onChanged, onClose, onDone }) => {
  const [, t] = useLanguage()
  const candidates = useRequest(
    () => getCandidates(ctx, brand.id, { reference_business_id: referenceId, type, entity_id: item.id }),
    [ctx, brand.id, referenceId, type, item.id]
  )
  const [key, setKey] = useState(() => item.key ?? proposeKey(item, strategy))
  const [keyEdited, setKeyEdited] = useState(false)
  const [rows, setRows] = useState([])
  const [touched, setTouched] = useState({}) // store id → the person's own mark (true/false); without one, the default of the row
  const [filter, setFilter] = useState('all')
  const [options, setOptions] = useState({}) // store id → { entries, loading, error, term }
  const latestTerm = useRef({})
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState(null)
  const [failures, setFailures] = useState({}) // row id (or 'reference') → outcome
  const [written, setWritten] = useState({}) // row id → true once its key is saved
  const [referenceDone, setReferenceDone] = useState(false)
  const keyReview = useKeyReview({ ctx, brandId: brand.id, strategy })
  const mounted = useRef(true)
  const savedTargets = useRef(new Set()) // every write that went through, over all the attempts (the final notice counts them all)
  useEffect(() => () => { mounted.current = false }, [])
  // while it saves, and while it checks who else uses the key, nothing in the window can change or close it
  const busy = running || keyReview.checking

  const storeName = makeStoreName(t, stores)
  const cleanKey = key.trim()
  // once any key is saved the key stays: the stores written would otherwise hold a key this window no longer shows
  const locked = referenceDone || Object.keys(written).length > 0

  useEffect(() => {
    if (candidates.status !== 'ready') return
    setRows(candidates.data.filter(entry => entry.businessId !== referenceId).map(entry => ({
      id: entry.businessId,
      name: entry.businessName ?? storeName(entry.businessId),
      linked: entry.linked,
      candidates: entry.candidates,
      choice: entry.linked ?? entry.candidates[0] ?? null,
      source: entry.linked || entry.candidates.length ? 'suggested' : 'none',
      truncated: entry.truncated
    })))
    // an item without a key gets the SKU its equivalents share, when they share one and the person has not typed their own
    if (!item.key && !keyEdited) {
      const common = mostCommon(candidates.data.filter(entry => entry.businessId !== referenceId).map(entry => entry.candidates[0]?.matchValue))
      if (common) setKey(proposeKey({ matchValue: common[0] }, 'sku'))
    }
  }, [candidates.status, candidates.data])

  // all the stores of the brand (turned off and paused ones too): a record whose shared menu belongs to a store outside them is another brand's
  const brandIds = new Set(stores.map(store => String(store.id)))
  const isForeign = entry => !!entry && entry.shared && stores.length > 0 && !brandIds.has(String(entry.ownerBusinessId))
  const holdsKey = entry => !!entry && entry.key === cleanKey
  const stateOf = (row) => {
    if (written[row.id] || holdsKey(row.choice)) return 'linked'
    if (isForeign(row.choice)) return 'foreign'
    return row.choice ? 'ready' : 'none'
  }
  // the item that was linked with the old key: renaming the key rewrites it, so it is marked
  const isRewrite = row => !!row.linked && row.choice?.id === row.linked.id && !!row.linked.key && row.linked.key !== cleanKey
  // A candidate that already has ANOTHER key is not marked by itself: replacing a key is the person's decision
  const defaultMark = row => isRewrite(row) || !row.choice?.key
  // a row that rewrites the old key is not optional: leaving it out would leave that store with a key that no longer matches
  const isMarked = row => stateOf(row) === 'ready' && (isRewrite(row) || (row.id in touched ? touched[row.id] : defaultMark(row)))

  // ---- manual choice: the search of one store's catalog, asked when its picker is first used and when its text changes ----
  // What is typed is a name or an identifier. Without spaces it may be a SKU, an external ID or a key, so it is looked up as that (`match_value`)
  // AND by name (`q`), and both results are joined (no id twice): a one-word search never hides a match by name. With spaces it is a name.
  const searchStore = (row, term, page = 1) => {
    latestTerm.current[row.id] = `${term}#${page}`
    setOptions(prev => ({ ...prev, [row.id]: { ...prev[row.id], term, page, loading: true, error: false } }))
    const base = { business_id: row.id, type, page, page_size: 20 }
    const read = async () => {
      const asCode = term.trim() && !/\s/.test(term.trim())
      const [byName, byCode] = await Promise.allSettled([
        getCatalogKeys(ctx, brand.id, { ...base, q: term }),
        asCode ? getCatalogKeys(ctx, brand.id, { ...base, match_value: term.trim() }) : Promise.resolve({ entries: [], total: 0 })
      ])
      if (byName.status === 'rejected' && byCode.status === 'rejected') throw byName.reason
      const found = [byCode, byName].filter(result => result.status === 'fulfilled').map(result => result.value) // a code match first
      const seen = new Map()
      found.flatMap(result => result.entries).forEach(entry => { if (!seen.has(entry.id)) seen.set(entry.id, entry) })
      return { entries: [...seen.values()], hasMore: found.some(result => page * 20 < result.total) }
    }
    read().then(
      ({ entries, hasMore }) => {
        if (latestTerm.current[row.id] !== `${term}#${page}`) return
        setOptions(prev => {
          const before = page > 1 ? prev[row.id]?.entries ?? [] : []
          const merged = [...before, ...entries.filter(entry => !before.some(known => known.id === entry.id))]
          return { ...prev, [row.id]: { term, page, hasMore, entries: merged, loading: false, error: false } }
        })
      },
      () => {
        if (latestTerm.current[row.id] !== `${term}#${page}`) return
        setOptions(prev => ({ ...prev, [row.id]: { ...prev[row.id], term, page, loading: false, error: true } }))
      }
    )
  }
  const ensureOptions = (row) => { if (!options[row.id]) searchStore(row, item.name) }
  const entriesOf = (row) => {
    const seen = new Map()
    ;[...row.candidates, ...(options[row.id]?.entries ?? [])].forEach(entry => { if (!seen.has(entry.id)) seen.set(entry.id, entry) })
    return [...seen.values()]
  }
  const pick = (row, entryId) => {
    const entry = entriesOf(row).find(candidate => String(candidate.id) === String(entryId))
    if (!entry) return
    setRows(prev => prev.map(current => (current.id === row.id
      ? { ...current, choice: entry, source: current.candidates.some(candidate => candidate.id === entry.id) ? 'suggested' : 'manual' }
      : current)))
    setTouched(prev => ({ ...prev, [row.id]: true })) // choosing an item by hand is the mark
  }

  // ---- what would be sent ----
  const markedRows = rows.filter(isMarked)
  const rewrites = rows.filter(row => !written[row.id] && isRewrite(row) && isMarked(row)).length
  // Renaming a key: a store linked through an item of ANOTHER brand's menu can't have it rewritten, so it keeps the old key and is left unlinked.
  // The person is told which stores, and has to say they know before anything is sent.
  const unlinked = item.key && cleanKey !== item.key
    ? rows.filter(row => !written[row.id] && row.linked && isForeign(row.linked) && row.linked.key && row.linked.key !== cleanKey)
    : []
  const unlinkedSignature = unlinked.map(row => row.id).join(',')
  const [acked, setAcked] = useState(false)
  useEffect(() => { setAcked(false) }, [unlinkedSignature])
  // a reference item of another brand's shared menu is never written
  const foreignReference = stores.length > 0 && item.ownerBusinessId != null && item.ownerBusinessId !== referenceId && !brandIds.has(String(item.ownerBusinessId))
  const needsReference = !referenceDone && !foreignReference && item.key !== cleanKey
  const referenceEntry = { id: item.id, type, businessId: referenceId, ownerBusinessId: item.ownerBusinessId ?? referenceId }
  const meta = new Map() // target → the rows it answers for (two stores of one shared menu are one write)
  const add = (target, rowId) => meta.set(targetKey(target), [...(meta.get(targetKey(target)) ?? []), rowId])
  const targets = []
  if (needsReference) { const target = targetOf(referenceEntry, cleanKey); targets.push(target); add(target, REFERENCE) }
  markedRows.forEach(row => { const target = targetOf(row.choice, cleanKey); targets.push(target); add(target, row.id) })
  const unique = uniqueTargets(targets)
  // api-core keeps a key unique per type in the catalog of the store that SELLS the item (shared menu included), wherever the write goes: the
  // stores that sell each record are those of the entries this window knows
  const knownEntries = [referenceEntry, ...rows.flatMap(row => [row.choice, row.linked, ...row.candidates]).filter(Boolean)]
  const sellers = target => sellersOf(target, knownEntries)
  const conflicts = findSellerConflicts(unique, sellers)
  const problem = keyProblem(key)
  const failedCount = Object.keys(failures).length
  const failedStores = Object.keys(failures).filter(id => id !== REFERENCE).length
  const suggested = markedRows.filter(row => row.source === 'suggested').length
  const chosen = markedRows.filter(row => row.source === 'manual').length

  const keyError = problem === 'required'
    ? t('BRAND_ITEM_MATCHING_KEY_REQUIRED', 'Enter a key.')
    : problem === 'too_long'
      ? t('BRAND_ITEM_MATCHING_KEY_TOO_LONG', 'A key can have up to 255 characters.')
      : problem === 'control'
        ? t('BRAND_ITEM_MATCHING_KEY_CONTROL', 'A key can’t have control characters.')
        : undefined
  const nameOfTarget = target => (meta.get(targetKey(target)) ?? []).map(id => (id === REFERENCE ? item.name : rows.find(row => row.id === id)?.choice?.name)).filter(Boolean)
  const conflictText = conflicts.length
    ? fmt(t('BRAND_ITEM_MATCHING_CONFLICT_SELLER', '_store_ would have this key on more than one item (_items_). A store can have one item per type with a key: unselect all but one.'), {
      store: storeName(conflicts[0].seller),
      items: [...new Set(conflicts[0].targets.flatMap(nameOfTarget))].join(', ')
    })
    : null

  // already linked with the key: what a check for «who else uses this key» must not report
  const knownTargets = [
    targetOf(referenceEntry),
    ...rows.filter(row => row.choice && (written[row.id] || holdsKey(row.choice))).map(row => targetOf(row.choice))
  ]
  const signature = `${cleanKey}|${unique.map(targetKey).join(',')}`
  const reviewed = keyReview.review?.signature === signature
  const blocked = reviewed && keyReview.review.conflicts.length > 0 // another item already uses the key in a store of the batch
  const linkThese = reviewed && keyReview.review.others.length > 0
  const comparing = candidates.status !== 'ready' // nothing is saved from a comparison that has not come back well

  const send = async () => {
    if (busy || comparing || problem || conflicts.length || !unique.length || (unlinked.length && !acked)) return
    // once something is saved the key was already confirmed: the retry only finishes the job
    if (!locked && !(await keyReview.confirm(signature, unique, cleanKey, knownTargets, sellers))) return
    if (!mounted.current) return // the window went while it was checking
    setRunning(true)
    setFailures({})
    setProgress({ done: 0, total: unique.length })
    const outcomes = await putKeysBulk(ctx, brand.id, unique, { onProgress: (done, total) => setProgress({ done, total }) })
    const nextFailures = {}
    const nextWritten = {}
    let referenceOk = referenceDone
    unique.forEach((target, index) => {
      if (outcomes[index]?.ok) savedTargets.current.add(targetKey(target))
      ;(meta.get(targetKey(target)) ?? []).forEach(id => {
        if (outcomes[index]?.ok) {
          if (id === REFERENCE) referenceOk = true
          else nextWritten[id] = true
        } else nextFailures[id] = outcomes[index] ?? { codes: [] }
      })
    })
    setWritten(prev => ({ ...prev, ...nextWritten }))
    setFailures(nextFailures)
    setReferenceDone(referenceOk)
    setRunning(false)
    setProgress(null)
    if (Object.keys(nextFailures).length) onChanged?.()
    else onDone(savedTargets.current.size, cleanKey)
  }

  // ---- table ----
  const unmatched = rows.filter(row => stateOf(row) === 'none').length
  const shown = filter === 'unmatched' ? rows.filter(row => stateOf(row) === 'none') : rows
  const selectable = row => stateOf(row) === 'ready'

  const whyCell = (row) => {
    const failure = failures[row.id]
    if (failure) {
      const gone = (failure.codes ?? []).some(code => /not_found/i.test(code))
      return gone && row.choice?.shared
        ? <ForeignNote entry={row.choice} storeName={storeName} />
        : <Status family='cancel' wrap label={describeFailure(t, failure)} role='alert' />
    }
    const state = stateOf(row)
    if (state === 'foreign') return <ForeignNote entry={row.choice} storeName={storeName} />
    if (state === 'linked') return <Status family='done' label={t('BRAND_ITEM_MATCHING_WHY_LINKED', 'Linked')} />
    if (state === 'none') return <span className='odc-brand-im-subtle'>{t('BRAND_ITEM_MATCHING_WHY_NONE', 'No SKU or external ID in common')}</span>
    if (row.choice.key && row.choice.key !== cleanKey) {
      return (
        <Status
          family='pending'
          wrap
          label={fmt(isMarked(row)
            ? t('BRAND_ITEM_MATCHING_WHY_REPLACED', 'Has key _key_ · will be replaced')
            : t('BRAND_ITEM_MATCHING_WHY_REPLACE_ASK', 'Has key _key_ · mark it to replace it'), { key: row.choice.key })}
        />
      )
    }
    if (row.source === 'manual') return <Status family='done' label={t('BRAND_ITEM_MATCHING_WHY_CHOSEN', 'Chosen by you')} />
    return (
      <Status
        family='done'
        wrap
        label={fmt(row.choice.match === 'external_id'
          ? t('BRAND_ITEM_MATCHING_WHY_EXTERNAL_ID', 'Same external ID · _value_')
          : t('BRAND_ITEM_MATCHING_WHY_SKU', 'Same SKU · _value_'), { value: row.choice.matchValue ?? '' })}
      />
    )
  }

  const itemCell = (row) => {
    const state = stateOf(row)
    if (state === 'linked' || state === 'foreign' || (row.source === 'suggested' && row.candidates.length <= 1 && row.choice && !row.truncated)) {
      return row.choice?.name ?? <span className='odc-brand-im-subtle'>—</span>
    }
    const bucket = options[row.id]
    return (
      <>
        <Select
        label={fmt(t('BRAND_ITEM_MATCHING_PICK_LABEL', 'Item in _store_'), { store: row.name })}
        // the identifiers are in the text of the option, so a screen reader reads them too
        options={entriesOf(row).map(entry => ({
          value: entry.id,
          label: <>{entry.name} <span className='odc-brand-im-subtle'>{identifiersOf(t, entry, strategy)}</span></>,
          keywords: [entry.name, entry.matchValue ?? '']
        }))}
        footer={bucket && bucket.hasMore
          ? <Button size='sm' variant='ghost' disabled={!!bucket.loading} onClick={() => { if (!bucket.loading) searchStore(row, bucket.term, (bucket.page ?? 1) + 1) }}>{t('BRAND_ITEM_MATCHING_LOAD_MORE', 'Load more')}</Button>
          : undefined}
        value={row.choice?.id ?? null}
        valueLabel={row.choice?.name}
        onValueChange={value => pick(row, value)}
        placeholder={t('BRAND_ITEM_MATCHING_PICK_PLACEHOLDER', 'Choose an item')}
        searchable
        searchValue={bucket?.term ?? item.name}
        onSearchChange={term => searchStore(row, term)}
        searchDelay={400}
        loading={!!bucket?.loading}
        loadError={!!bucket?.error}
        onRetry={() => searchStore(row, bucket?.term ?? item.name)}
        searchLabel={t('BRAND_ITEM_MATCHING_PICK_SEARCH', 'Search this store’s items')}
        clearSearchLabel={t('CLEAR_SEARCH', 'Clear search')}
        noResultsLabel={t('BRAND_ITEM_MATCHING_PICK_NO_RESULTS', 'No items found in this store')}
        loadingLabel={t('LOADING', 'Loading')}
        errorLabel={t('BRAND_ITEM_MATCHING_PICK_ERROR', "We couldn't search this store.")}
        retryLabel={t('RETRY', 'Retry')}
        onPointerDown={() => ensureOptions(row)}
        onFocus={() => ensureOptions(row)}
        />
        {row.truncated && <span className='odc-brand-im-subtle'>{t('BRAND_ITEM_MATCHING_TRUNCATED', 'More matches: search by name, SKU or external ID')}</span>}
      </>
    )
  }

  const columns = [
    { id: 'store', header: t('BRAND_ITEM_MATCHING_COL_STORE', 'Store'), rowHeader: true, cell: row => row.name },
    { id: 'item', header: t('BRAND_ITEM_MATCHING_COL_STORE_ITEM', 'Item in that store'), cell: itemCell },
    { id: 'why', header: t('BRAND_ITEM_MATCHING_COL_WHY', 'Why'), cell: whyCell }
  ]

  const assignLabel = unique.length === 1
    ? fmt(t('BRAND_ITEM_MATCHING_ASSIGN_ONE', 'Assign key to _count_ item'), { count: unique.length })
    : fmt(t('BRAND_ITEM_MATCHING_ASSIGN_OTHER', 'Assign key to _count_ items'), { count: unique.length })

  const title = fmt(t('BRAND_ITEM_MATCHING_LINK_TITLE', 'Link _name_ in other stores'), { name: item.name })

  return (
    <Dialog
      open
      onOpenChange={next => { if (!next && !busy) onClose() }}
      title={title}
      closeLabel={t('CLOSE', 'Close')}
      size='lg'
      dismissible={!busy}
      footer={(
        <>
          <span className='odc-brand-im-foot-note' role='status'>
            {progress
              ? fmt(t('BRAND_ITEM_MATCHING_PROGRESS', 'Assigning keys… _done_ of _total_'), progress)
              : fmt(t('BRAND_ITEM_MATCHING_SUMMARY', '_suggested_ suggested · _chosen_ chosen by you'), { suggested, chosen })}
          </span>
          <Button onClick={onClose} disabled={busy}>{t('CANCEL', 'Cancel')}</Button>
          <Button variant='primary' onClick={send} busy={busy} disabled={comparing || !!problem || conflicts.length > 0 || !unique.length || blocked || (unlinked.length > 0 && !acked)}>
            {failedCount ? t('BRAND_ITEM_MATCHING_RETRY_FAILED', 'Retry failed') : linkThese ? t('BRAND_ITEM_MATCHING_LINK_THESE_TOO', 'Link these too') : assignLabel}
          </Button>
        </>
      )}
    >
      <div className='odc-brand-im-dialog'>
        <div className='odc-brand-im-dialog-fields'>
          <TextField
            label={t('BRAND_ITEM_MATCHING_KEY_LABEL', 'Franchise key')}
            value={key}
            onChange={value => { setKey(value); setKeyEdited(true) }}
            hint={locked
              ? t('BRAND_ITEM_MATCHING_KEY_LOCKED', 'The key can’t change after some stores were saved. Close this window to start with another one.')
              : t('BRAND_ITEM_MATCHING_KEY_HINT', 'Proposed from the item’s SKU or name. You can change it. Customers never see it.')}
            error={keyError ?? conflictText ?? undefined}
            disabled={busy || locked}
            className='odc-brand-im-key-input'
          />
          <SegmentedControl
            label={t('BRAND_ITEM_MATCHING_SHOW', 'Show')}
            value={filter}
            onValueChange={setFilter}
            options={[
              { value: 'all', label: fmt(t('BRAND_ITEM_MATCHING_SHOW_ALL', 'All stores (_count_)'), { count: rows.length }) },
              { value: 'unmatched', label: fmt(t('BRAND_ITEM_MATCHING_SHOW_UNMATCHED', 'Without a match (_count_)'), { count: unmatched }) }
            ]}
          />
        </div>
        {item.key && rewrites > 0 && (
          <InlineNotice tone='warning' icon={TriangleAlert} live={false}>
            {rewrites === 1
              ? t('BRAND_ITEM_MATCHING_REWRITE_ONE', 'Changing the key also rewrites it in the 1 store that is already linked.')
              : fmt(t('BRAND_ITEM_MATCHING_REWRITE_OTHER', 'Changing the key also rewrites it in the _count_ stores that are already linked.'), { count: rewrites })}
          </InlineNotice>
        )}
        {unlinked.length > 0 && (
          <InlineNotice tone='warning' icon={TriangleAlert} role='alert'>
            <span>
              {fmt(t('BRAND_ITEM_MATCHING_UNLINKED', 'Left unlinked: _stores_. Their item belongs to the shared menu of another brand, so it keeps the old key.'), { stores: unlinked.map(row => row.name).join(', ') })}
            </span>
            <Checkbox checked={acked} onCheckedChange={next => setAcked(!!next)} disabled={busy}>
              {t('BRAND_ITEM_MATCHING_UNLINKED_ACK', 'I understand these stores stay unlinked')}
            </Checkbox>
          </InlineNotice>
        )}
        {referenceName && needsReference && (
          <p className='odc-brand-im-muted'>
            {fmt(t('BRAND_ITEM_MATCHING_REFERENCE_NOTE', 'The item in _store_ gets the key too.'), { store: referenceName })}
          </p>
        )}
        <HoldersNotice review={reviewed ? keyReview.review : null} checkError={keyReview.error} storeName={storeName} />
        {candidates.status === 'error' && (
          <InlineNotice
            tone='danger'
            icon={TriangleAlert}
            role='alert'
            action={<Button size='sm' onClick={candidates.reload}>{t('RETRY', 'Retry')}</Button>}
          >
            {describeLoadError(t, candidates.error, t('BRAND_ITEM_MATCHING_CANDIDATES_ERROR', "We couldn't compare the stores."))}
          </InlineNotice>
        )}
        {failedCount > 0 && (
          <InlineNotice tone='warning' icon={TriangleAlert} role='alert'>
            {failedStores === 1
              ? t('BRAND_ITEM_MATCHING_FAILED_ONE', '1 store could not be linked. The row says why.')
              : failedStores > 1
                ? fmt(t('BRAND_ITEM_MATCHING_FAILED_OTHER', '_count_ stores could not be linked. Each row says why.'), { count: failedStores })
                : ''}
            {failures[REFERENCE] && ` ${fmt(t('BRAND_ITEM_MATCHING_FAILED_REFERENCE', 'The item in _store_ was not updated: _reason_'), { store: referenceName, reason: describeFailure(t, failures[REFERENCE]) })}`}
          </InlineNotice>
        )}
        {candidates.status !== 'error' && (
          <fieldset disabled={busy} className='odc-brand-im-fieldset'>
          <DataTable
            label={t('BRAND_ITEM_MATCHING_TABLE_LINK', 'Stores of the brand')}
            className='odc-brand-im-dialog-table'
            columns={columns}
            rows={shown}
            getRowId={row => row.id}
            density='compact'
            loading={candidates.status !== 'ready'}
            loadingLabel={t('LOADING', 'Loading')}
            skeletonRows={6}
            empty={<span className='odc-brand-im-muted'>{t('BRAND_ITEM_MATCHING_LINK_EMPTY', 'No stores to show.')}</span>}
            selection={{
              selectedIds: rows.filter(isMarked).map(row => row.id),
              onToggle: (id, row) => setTouched(prev => ({ ...prev, [id]: !isMarked(row) })),
              onToggleAll: next => setTouched(prev => ({ ...prev, ...Object.fromEntries(shown.filter(selectable).map(row => [row.id, next])) })),
              allLabel: t('BRAND_ITEM_MATCHING_SELECT_ALL_STORES', 'Select all stores'),
              rowLabel: row => fmt(t('BRAND_ITEM_MATCHING_SELECT_STORE', 'Link _store_'), { store: row.name }),
              disabledReason: row => (isRewrite(row) && stateOf(row) === 'ready'
                ? t('BRAND_ITEM_MATCHING_REASON_REWRITE', 'Rewritten with the new key')
                : selectable(row)
                  ? null
                  : stateOf(row) === 'linked'
                    ? t('BRAND_ITEM_MATCHING_REASON_LINKED', 'Already linked')
                    : stateOf(row) === 'foreign'
                      ? foreignText(t, row.choice, storeName)
                      : t('BRAND_ITEM_MATCHING_REASON_NO_ITEM', 'Choose an item first'))
            }}
          />
          </fieldset>
        )}
      </div>
    </Dialog>
  )
}
