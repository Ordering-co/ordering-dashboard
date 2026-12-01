import React, { useEffect, useState } from 'react'

import { useLanguage } from '../../../../../index'
import { TYPES, deleteKey, getCatalogKeys, targetKey, targetOf, uniqueTargets } from '../../../../../components/BrandItemMatching/itemMatchingApi'
import { CircleCheck, TriangleAlert } from '../../Shared/Icon'
import { Button, ConfirmDialog, DataTable, EmptyState, InlineNotice, Pagination, SearchField, Select, SelectionBar, Status } from '../../Shared/Product'
import { AssignKeyDialog } from './AssignKeyDialog'
import { ForeignNote } from './ForeignNote'
import { DuplicateDialog } from './DuplicateDialog'
import { PAGE_SIZE, TYPE_LABELS, canEditKey, describeLoadError, fmt, fmtNodes, foreignText, identify, makeStoreName, namesOf, useRequest, useTableFocus } from './helpers'

// , view «Issues»: the records the API lists with `status=issues` (no key, or a key another record of the store uses), one row per
// record and store, with filters, multiple selection and «Assign key» / «Clear key» in bulk. A record of a shared menu names its owner:
// its key is written there and holds for every store that uses the menu. SKU and external ID are shown, never edited.

const SEARCH_DEBOUNCE_MS = 350
const CLEAR_BATCH = 5

const rowIdOf = entry => `${entry.businessId}:${entry.type}:${entry.id}`

export const IssuesView = ({ ctx, brand, strategy, stores, storesLoading }) => {
  const [, t] = useLanguage()
  const [storeId, setStoreId] = useState('')
  const [type, setType] = useState('')
  const [status, setStatus] = useState('issues')
  const [searchText, setSearchText] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(() => new Map())
  const [assigning, setAssigning] = useState(false)
  const [fixing, setFixing] = useState(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [notice, setNotice] = useState(null)
  const [clearFailed, setClearFailed] = useState(0)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = searchText.trim()
      if (next === query) return
      // another search is another list: what was selected in the old one is not on screen anymore
      setQuery(next)
      setPage(1)
      setSelected(new Map())
    }, SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [searchText, query])

  const data = useRequest(
    () => getCatalogKeys(ctx, brand.id, { business_id: storeId, type, status, strategy, q: query, page, page_size: PAGE_SIZE }),
    [ctx, brand.id, storeId, type, status, query, page, strategy]
  )

  const tableFocus = useTableFocus(data.status === 'ready' && !data.refreshing)
  const readOnly = strategy === 'external_id'
  const typeLabels = TYPE_LABELS(t)
  // Stores that are turned off are not in the brand's list but their records are: the data names them (api-core), and they can be filtered
  const [seen, setSeen] = useState({}) // store id → name ('' when only the id is known)
  const [foreignOwners, setForeignOwners] = useState({}) // owners of shared menus a write found «not found»: another brand's
  useEffect(() => {
    if (data.status !== 'ready') return
    const names = namesOf(data.data.entries)
    setSeen(prev => {
      const next = { ...prev }
      data.data.entries.forEach(entry => {
        ;[entry.businessId, entry.ownerBusinessId].forEach(id => { if (id != null && !(id in next)) next[id] = '' })
      })
      return { ...next, ...names }
    })
  }, [data.status, data.data])
  const storeName = makeStoreName(t, stores, seen)
  // A record of a shared menu whose owner is not among ALL the stores of this brand (turned off and paused ones too) is another brand's: shown,
  // never written. While that list is not here, or if it failed, nothing is judged by its absence: only a «not found» on a write says it.
  const brandIds = new Set(stores.map(store => String(store.id)))
  const isForeign = entry => !!entry.shared && (!!foreignOwners[entry.ownerBusinessId] || (!storesLoading && stores.length > 0 && !brandIds.has(String(entry.ownerBusinessId))))
  const filterStores = [
    ...stores,
    ...Object.keys(seen).filter(id => !stores.some(store => String(store.id) === id)).map(id => ({ id: Number(id), name: storeName(id) }))
  ]
  const rows = data.status === 'ready' ? data.data.entries.map(entry => ({ ...entry, rowId: rowIdOf(entry) })) : []
  const total = data.status === 'ready' ? data.data.total : 0
  const selectableRow = row => canEditKey(strategy, row.type)
  const writableRow = row => selectableRow(row) && !isForeign(row)
  const selectedEntries = [...selected.values()]
  const withKey = selectedEntries.filter(entry => entry.key)

  const changeFilter = (setter) => (value) => { setter(value); setPage(1); setSelected(new Map()); setNotice(null) }

  const toggle = (id, row) => setSelected(prev => {
    const next = new Map(prev)
    if (next.has(id)) next.delete(id)
    else next.set(id, row)
    return next
  })
  const toggleAll = (checked) => setSelected(prev => {
    const next = new Map(prev)
    rows.filter(writableRow).forEach(row => { if (checked) next.set(row.rowId, row); else next.delete(row.rowId) })
    return next
  })

  const clearKeys = async () => {
    setClearing(true)
    const targets = uniqueTargets(withKey.map(entry => targetOf(entry)))
    const failedTargets = new Set()
    for (let from = 0; from < targets.length; from += CLEAR_BATCH) {
      await Promise.all(targets.slice(from, from + CLEAR_BATCH).map(target => deleteKey(ctx, brand.id, target).catch((error) => {
        // «not found» is a key that is already gone, which is what was asked
        if (!error.notFound) failedTargets.add(`${target.business_id}|${target.type}|${target.entity_id}`)
      })))
    }
    setClearing(false)
    setConfirmClear(false)
    // what failed stays selected, so «Clear key» can be pressed again for just those
    setSelected(prev => new Map([...prev].filter(([, entry]) => {
      const target = targetOf(entry)
      return failedTargets.has(`${target.business_id}|${target.type}|${target.entity_id}`)
    })))
    setClearFailed(failedTargets.size)
    setNotice(failedTargets.size ? null : fmt(t('BRAND_ITEM_MATCHING_CLEARED', 'Cleared the key of _count_ items.'), { count: targets.length }))
    data.reload()
  }

  const columns = [
    {
      id: 'item',
      header: t('BRAND_ITEM_MATCHING_COL_ITEM_SHORT', 'Item'),
      rowHeader: true,
      cell: row => (
        <>
          {row.name}
          {row.status === 'duplicate' && (
            <span className='odc-brand-im-subtle'> · {identify(t, row)}</span>
          )}
          {row.shared && !isForeign(row) && (
            <span className='odc-brand-im-subtle'> · {fmt(t('BRAND_ITEM_MATCHING_SHARED_OWNER', 'from the shared menu of _store_'), { store: row.ownerName ?? storeName(row.ownerBusinessId) })}</span>
          )}
          {isForeign(row) && <><br /><ForeignNote entry={row} storeName={storeName} /></>}
        </>
      )
    },
    { id: 'store', header: t('BRAND_ITEM_MATCHING_COL_STORE', 'Store'), cell: row => storeName(row.businessId) },
    { id: 'type', header: t('BRAND_ITEM_MATCHING_COL_TYPE', 'Type'), hideBelow: 640, cell: row => typeLabels[row.type] ?? row.type },
    {
      id: 'problem',
      header: t('BRAND_ITEM_MATCHING_COL_PROBLEM', 'Problem'),
      cell: row => (row.status === 'duplicate'
        ? <Status family='cancel' label={t('BRAND_ITEM_MATCHING_DUPLICATE_KEY', 'Duplicate key')} />
        : <Status family='pending' label={t('BRAND_ITEM_MATCHING_NO_KEY', 'No key')} />)
    },
    // `match_value` is the SKU or the external ID only where the strategy matches by it; with franchise keys (and extras and options under
    // SKU) it is the key itself, which has its own column
    ...(strategy === 'sku' || strategy === 'external_id'
      ? [{
          id: 'value',
          header: t('BRAND_ITEM_MATCHING_COL_MATCH_VALUE', 'SKU or external ID'),
          hideBelow: 760,
          cell: row => (!selectableRow(row) && row.matchValue ? <code className='odc-brand-im-key'>{row.matchValue}</code> : <span className='odc-brand-im-subtle'>—</span>)
        }]
      : []),
    {
      id: 'key',
      header: t('BRAND_ITEM_MATCHING_COL_KEY', 'Franchise key'),
      cell: row => (row.key ? <code className='odc-brand-im-key'>{row.key}</code> : <span className='odc-brand-im-subtle'>—</span>)
    },
    {
      id: 'action',
      header: '',
      srHeader: t('BRAND_ITEM_MATCHING_COL_ACTIONS', 'Actions'),
      align: 'end',
      cell: row => (row.status === 'duplicate' && writableRow(row)
        ? (
          <Button
            size='sm'
            aria-label={fmt(t('BRAND_ITEM_MATCHING_FIX_FOR', 'Fix _name_'), { name: row.name })}
            onClick={() => setFixing(row)}
          >
            {t('BRAND_ITEM_MATCHING_FIX', 'Fix')}
          </Button>
          )
        : null)
    }
  ]

  const statusOptions = [
    { value: 'issues', label: t('BRAND_ITEM_MATCHING_FILTER_ANY', 'Any problem') },
    { value: 'missing', label: t('BRAND_ITEM_MATCHING_NO_KEY', 'No key') },
    { value: 'duplicate', label: t('BRAND_ITEM_MATCHING_DUPLICATE_KEY', 'Duplicate key') }
  ]

  const selectedCount = selectedEntries.length

  return (
    <div className='odc-brand-im-view'>
      <div className='odc-brand-im-toolbar'>
        <div className='odc-brand-im-search'>
          <SearchField
            value={searchText}
            onChange={setSearchText}
            onClear={() => setSearchText('')}
            label={t('BRAND_ITEM_MATCHING_SEARCH_ITEMS', 'Search items')}
            placeholder={t('BRAND_ITEM_MATCHING_SEARCH_ITEMS', 'Search items')}
            clearLabel={t('CLEAR_SEARCH', 'Clear search')}
          />
        </div>
        <Select
          label={t('BRAND_ITEM_MATCHING_FILTER_STORE', 'Store')}
          options={[{ value: '', label: t('BRAND_ITEM_MATCHING_ALL_STORES', 'All stores') }, ...filterStores.map(store => ({ value: store.id, label: store.name }))]}
          value={storeId}
          onValueChange={changeFilter(setStoreId)}
          disabled={storesLoading}
          searchable
          searchLabel={t('BRAND_ITEM_MATCHING_SEARCH_STORES', 'Search stores')}
          clearSearchLabel={t('CLEAR_SEARCH', 'Clear search')}
          noResultsLabel={t('BRAND_ITEM_MATCHING_NO_STORES_FOUND', 'No stores found')}
        />
        <Select
          label={t('BRAND_ITEM_MATCHING_FILTER_TYPE', 'Type')}
          options={[{ value: '', label: t('BRAND_ITEM_MATCHING_ALL_TYPES', 'All types') }, ...TYPES.map(value => ({ value, label: typeLabels[value] }))]}
          value={type}
          onValueChange={changeFilter(setType)}
        />
        <Select
          label={t('BRAND_ITEM_MATCHING_FILTER_PROBLEM', 'Problem')}
          options={statusOptions}
          value={status}
          onValueChange={changeFilter(setStatus)}
        />
      </div>
      {readOnly && (
        <InlineNotice tone='info' live={false}>
          {t('BRAND_ITEM_MATCHING_READ_ONLY', 'External IDs come from your POS or integration, so they are read only here.')}
        </InlineNotice>
      )}
      {notice && <InlineNotice tone='info' icon={CircleCheck}>{notice}</InlineNotice>}
      {clearFailed > 0 && (
        <InlineNotice tone='warning' icon={TriangleAlert} role='alert'>
          {fmt(t('BRAND_ITEM_MATCHING_CLEAR_FAILED', '_count_ keys could not be cleared. They stay selected: try again.'), { count: clearFailed })}
        </InlineNotice>
      )}
      {selectedCount > 0 && (
        <SelectionBar
          label={t('BRAND_ITEM_MATCHING_SELECTION', 'Selected items')}
          countLabel={selectedCount === 1
            ? t('BRAND_ITEM_MATCHING_SELECTED_ONE', '1 selected')
            : fmt(t('BRAND_ITEM_MATCHING_SELECTED_OTHER', '_count_ selected'), { count: selectedCount })}
          clearLabel={t('BRAND_ITEM_MATCHING_CLEAR_SELECTION', 'Clear selection')}
          onClear={() => setSelected(new Map())}
          busy={clearing}
          actions={(
            <>
              <Button size='sm' disabled={!withKey.length || clearing} onClick={() => setConfirmClear(true)}>{t('BRAND_ITEM_MATCHING_CLEAR_KEY', 'Clear key')}</Button>
              <Button size='sm' variant='primary' disabled={clearing} onClick={() => setAssigning(true)}>{t('BRAND_ITEM_MATCHING_ASSIGN_KEY', 'Assign key')}</Button>
            </>
          )}
        />
      )}
      {data.status === 'error' && (
        <InlineNotice
          tone='danger'
          icon={TriangleAlert}
          role='alert'
          action={<Button size='sm' onClick={data.reload}>{t('RETRY', 'Retry')}</Button>}
        >
          {describeLoadError(t, data.error, t('BRAND_ITEM_MATCHING_ISSUES_ERROR', "We couldn't load the items that need attention."))}
        </InlineNotice>
      )}
      {data.status !== 'error' && (
        <div ref={tableFocus.ref} tabIndex={-1} className='odc-brand-im-table'>
          <DataTable
            label={t('BRAND_ITEM_MATCHING_TABLE_ISSUES', 'Items that need attention')}
            columns={columns}
            rows={rows}
            getRowId={row => row.rowId}
            density='compact'
            loading={data.status !== 'ready'}
            loadingLabel={t('LOADING', 'Loading')}
            skeletonRows={6}
            selection={readOnly
              ? undefined
              : {
                  selectedIds: [...selected.keys()],
                  onToggle: toggle,
                  onToggleAll: toggleAll,
                  isSelectable: selectableRow,
                  disabledReason: row => (isForeign(row) ? foreignText(t, row, storeName) : null),
                  allLabel: t('BRAND_ITEM_MATCHING_SELECT_ALL', 'Select all items on this page'),
                  rowLabel: row => fmt(t('BRAND_ITEM_MATCHING_SELECT_ROW', 'Select _name_ in _store_'), { name: row.name, store: storeName(row.businessId) })
                }}
            onClearSelection={() => setSelected(new Map())}
            empty={(
              <EmptyState
                icon={CircleCheck}
                title={query || storeId || type || status !== 'issues'
                  ? t('BRAND_ITEM_MATCHING_ISSUES_NONE_FILTERED', 'No items match these filters')
                  : t('BRAND_ITEM_MATCHING_ISSUES_NONE_TITLE', 'No items need attention')}
                description={query || storeId || type || status !== 'issues'
                  ? undefined
                  : t('BRAND_ITEM_MATCHING_ISSUES_NONE_TEXT', 'Every item has its own key. Open By item to check that each one also matches in the other stores.')}
              />
            )}
          />
        </div>
      )}
      {data.status === 'ready' && total > PAGE_SIZE && (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={total}
          onPageChange={setPage}
          label={t('PAGINATION', 'Pagination')}
          previousLabel={t('PREVIOUS_PAGE', 'Previous page')}
          nextLabel={t('NEXT_PAGE', 'Next page')}
          rangeLabel={(from, to, count, figureOf) => fmtNodes(t('SHOWING_RANGE', 'Showing _from_–_to_ of _total_'), { from: figureOf(from), to: figureOf(to), total: figureOf(count) })}
          pageStatusLabel={(current, totalPages) => fmt(t('PAGE_STATUS', 'Page _page_ of _total_'), { page: current, total: totalPages })}
        />
      )}
      {assigning && (
        <AssignKeyDialog
          ctx={ctx}
          brand={brand}
          entries={selectedEntries}
          loadedEntries={rows}
          strategy={strategy}
          storeName={storeName}
          isForeign={isForeign}
          onChanged={(writtenKeys, foreign = []) => {
            // what went through is no longer pending: out of the selection, and the table shows it
            const done = new Set(writtenKeys)
            setSelected(prev => new Map([...prev].filter(([, entry]) => !done.has(targetKey(targetOf(entry))))))
            if (foreign.length) setForeignOwners(prev => ({ ...prev, ...Object.fromEntries(foreign.map(id => [id, true])) }))
            data.reload()
          }}
          onClose={() => setAssigning(false)}
          onDone={(count, key) => {
            setAssigning(false)
            setSelected(new Map())
            tableFocus.expectFocusLoss()
            data.reload()
            setNotice(count === 1
              ? fmt(t('BRAND_ITEM_MATCHING_LINKED_ONE', 'The key _key_ is assigned to 1 item.'), { key })
              : fmt(t('BRAND_ITEM_MATCHING_LINKED_OTHER', 'The key _key_ is assigned to _count_ items.'), { key, count }))
          }}
        />
      )}
      {fixing && (
        <DuplicateDialog
          ctx={ctx}
          brand={brand}
          entry={fixing}
          storeName={storeName}
          isForeign={isForeign}
          onChanged={data.reload}
          onClose={() => setFixing(null)}
          onDone={() => { setFixing(null); tableFocus.expectFocusLoss(); data.reload() }}
        />
      )}
      <ConfirmDialog
        open={confirmClear}
        tone='danger'
        title={withKey.length === 1
          ? t('BRAND_ITEM_MATCHING_CLEAR_TITLE_ONE', 'Clear the key of 1 item?')
          : fmt(t('BRAND_ITEM_MATCHING_CLEAR_TITLE_OTHER', 'Clear the key of _count_ items?'), { count: withKey.length })}
        confirmLabel={t('BRAND_ITEM_MATCHING_CLEAR_KEY', 'Clear key')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        busy={clearing}
        onConfirm={clearKeys}
        onCancel={() => setConfirmClear(false)}
      >
        {t('BRAND_ITEM_MATCHING_CLEAR_BODY', 'These items stop matching the same item in other stores until you assign a key again.')}
      </ConfirmDialog>
    </div>
  )
}
