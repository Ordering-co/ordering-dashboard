import React, { useEffect, useState } from 'react'

import { useLanguage } from '../../../../../index'
import { TYPES, getCoverage } from '../../../../../components/BrandItemMatching/itemMatchingApi'
import { CircleCheck, Info, TriangleAlert } from '../../Shared/Icon'
import { Button, DataTable, EmptyState, InlineNotice, Pagination, SearchField, SelectField, Status, Tabs } from '../../Shared/Product'
import { ForeignNote } from './ForeignNote'
import { LinkStoresDialog } from './LinkStoresDialog'
import { PAGE_SIZE, TYPE_LABELS, canEditKey, describeLoadError, fmt, fmtNodes, makeStoreName, useRequest, useTableFocus } from './helpers'

// , view «By item»: the items of a reference store with how many of the brand's other stores have their key
// («44 of 49 stores»). «Link stores» opens the dialog that assigns the key to the equivalent items in bulk. With SKU, products and
// suboptions match by SKU and are read only; with External ID everything is read only (SKU and external ID are never edited here).

const SEARCH_DEBOUNCE_MS = 350

export const ByItemView = ({ ctx, brand, strategy, stores, storesLoading, preferredReferenceId = null }) => {
  const [, t] = useLanguage()
  const [referenceId, setReferenceId] = useState(null)
  const [type, setType] = useState('products')
  const [searchText, setSearchText] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [linking, setLinking] = useState(null)
  const [notice, setNotice] = useState(null)

  // The store to compare with: the one the link asked for when it is a store of the brand, else the first store of the brand. The person can
  // change it; it is only chosen while nothing is.
  const [fellBack, setFellBack] = useState(false) // the store the link asked for is not in the list: said until the person chooses one
  useEffect(() => {
    if (referenceId != null || !stores.length) return
    const wanted = preferredReferenceId != null ? stores.find(store => String(store.id) === String(preferredReferenceId)) : null
    // without a store asked for, the first one that is enabled (a turned off store is a poor store to compare with)
    setReferenceId((wanted ?? stores.find(store => store.enabled !== false) ?? stores[0]).id)
    setFellBack(preferredReferenceId != null && !wanted)
  }, [stores, referenceId, preferredReferenceId])

  useEffect(() => {
    const timer = window.setTimeout(() => { setQuery(searchText.trim()); setPage(1) }, SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [searchText])

  const coverage = useRequest(
    () => getCoverage(ctx, brand.id, { reference_business_id: referenceId, type, q: query, page, page_size: PAGE_SIZE }),
    [ctx, brand.id, referenceId, type, query, page, strategy],
    referenceId != null
  )

  const tableFocus = useTableFocus(coverage.status === 'ready' && !coverage.refreshing)
  const typeLabels = TYPE_LABELS(t)
  const editable = canEditKey(strategy, type)
  const matchName = strategy === 'external_id' ? t('BRAND_ITEM_MATCHING_EXTERNAL_ID', 'External ID') : t('BRAND_ITEM_MATCHING_SKU', 'SKU')
  const referenceName = stores.find(store => store.id === referenceId)?.name ?? ''
  const storeName = makeStoreName(t, stores)
  // an item of the shared menu of ANOTHER brand can't be linked from here: nothing is ever written for it
  const isForeignItem = row => !storesLoading && stores.length > 0 && row.ownerBusinessId != null && row.ownerBusinessId !== referenceId && !stores.some(store => String(store.id) === String(row.ownerBusinessId))
  const rows = coverage.status === 'ready' ? coverage.data.items : []
  const total = coverage.status === 'ready' ? coverage.data.total : 0
  const loading = storesLoading || coverage.status === 'loading' || (coverage.status === 'idle' && stores.length > 0)

  const columns = [
    {
      id: 'item',
      header: t('BRAND_ITEM_MATCHING_COL_ITEM', 'Item in the reference store'),
      rowHeader: true,
      cell: row => (
        <>
          {row.name}
          {row.ownerBusinessId != null && row.ownerBusinessId !== referenceId && (
            <span className='odc-brand-im-subtle'> · {t('BRAND_ITEM_MATCHING_SHARED_MENU_NOTE', 'from a shared menu')}</span>
          )}
        </>
      ),
      skeleton: { lines: 1 }
    },
    {
      id: 'key',
      header: editable ? t('BRAND_ITEM_MATCHING_COL_KEY', 'Franchise key') : t('BRAND_ITEM_MATCHING_COL_MATCHES_BY', 'Matches by'),
      cell: row => {
        const value = editable ? row.key : (row.matchValue ?? row.key)
        if (!value) {
          return <Status family='pending' label={editable ? t('BRAND_ITEM_MATCHING_NO_KEY', 'No key') : fmt(t('BRAND_ITEM_MATCHING_NO_VALUE', 'No _name_'), { name: matchName })} />
        }
        return <code className='odc-brand-im-key'>{editable ? value : `${matchName} ${value}`}</code>
      }
    },
    {
      id: 'coverage',
      header: t('BRAND_ITEM_MATCHING_COL_COVERAGE', 'Stores with a match'),
      cell: row => (
        <span className='odc-brand-im-coverage'>
          <span className='odc-brand-im-meter' aria-hidden='true' data-complete={row.total > 0 && row.covered >= row.total ? '' : undefined}>
            <span className='odc-brand-im-meter-bar' style={{ '--odc-meter': `${row.total ? Math.min(100, Math.round((row.covered / row.total) * 100)) : 0}%` }} />
          </span>
          <span className='odc-brand-im-muted'>
            {fmtNodes(t('BRAND_ITEM_MATCHING_COVERAGE', '_covered_ of _total_ stores'), {
              covered: <bdi className='odc-figure'>{row.covered}</bdi>,
              total: <bdi className='odc-figure'>{row.total}</bdi>
            })}
          </span>
        </span>
      )
    },
    {
      id: 'status',
      header: t('BRAND_ITEM_MATCHING_COL_STATUS', 'Status'),
      cell: row => {
        const missing = Math.max(0, row.total - row.covered)
        if (!(editable ? row.key : (row.matchValue ?? row.key))) {
          if (editable && row.suggestions > 0) {
            return <Status family='pending' label={fmt(t('BRAND_ITEM_MATCHING_SUGGESTIONS', '_count_ suggestions'), { count: row.suggestions })} />
          }
          return editable
            ? <Status family='pending' label={t('BRAND_ITEM_MATCHING_STATUS_NO_KEY', 'Not linked yet')} />
            : <span className='odc-brand-im-subtle'>{t('BRAND_ITEM_MATCHING_CANT_MOVE', 'Can’t move. Read only here.')}</span>
        }
        return missing > 0
          ? <Status family='pending' label={fmt(t('BRAND_ITEM_MATCHING_MISSING_IN', 'Missing in _count_ stores'), { count: missing })} />
          : <Status family='done' label={t('BRAND_ITEM_MATCHING_MATCHES_EVERYWHERE', 'Matches everywhere')} />
      }
    },
    {
      id: 'action',
      header: '',
      srHeader: t('BRAND_ITEM_MATCHING_COL_ACTIONS', 'Actions'),
      align: 'end',
      cell: row => isForeignItem(row)
        ? <ForeignNote entry={{ ownerBusinessId: row.ownerBusinessId, ownerName: row.ownerName }} storeName={storeName} />
        : editable
          ? (
          <Button
            size='sm'
            variant={row.key ? 'secondary' : 'primary'}
            aria-label={fmt(t('BRAND_ITEM_MATCHING_LINK_STORES_FOR', 'Link stores for _name_'), { name: row.name })}
            onClick={() => setLinking(row)}
          >
            {t('BRAND_ITEM_MATCHING_LINK_STORES', 'Link stores')}
          </Button>
            )
          : null
    }
  ]

  const everythingMatches = coverage.status === 'ready' && !query && rows.length > 0 && rows.every(row => (editable ? row.key : true) && row.covered >= row.total)

  return (
    <div className='odc-brand-im-view'>
      <div className='odc-brand-im-toolbar'>
        <SelectField
          label={t('BRAND_ITEM_MATCHING_REFERENCE', 'Compare with')}
          fieldClassName='odc-brand-im-reference'
          options={stores.map(store => ({ value: store.id, label: store.enabled === false ? `${store.name} · ${t('DISABLED', 'Disabled')}` : store.name }))}
          value={referenceId}
          valueLabel={referenceName}
          onValueChange={value => { setReferenceId(value); setFellBack(false); setPage(1) }}
          placeholder={t('BRAND_ITEM_MATCHING_REFERENCE_PLACEHOLDER', 'Choose a store')}
          searchable
          searchLabel={t('BRAND_ITEM_MATCHING_SEARCH_STORES', 'Search stores')}
          clearSearchLabel={t('CLEAR_SEARCH', 'Clear search')}
          noResultsLabel={t('BRAND_ITEM_MATCHING_NO_STORES_FOUND', 'No stores found')}
          disabled={storesLoading}
        />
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
      </div>
      <Tabs
        label={t('BRAND_ITEM_MATCHING_TYPES', 'Item types')}
        value={type}
        onValueChange={next => { setType(next); setPage(1) }}
        items={TYPES.map(value => ({ value, label: typeLabels[value] }))}
      />
      {fellBack && referenceName && (
        <InlineNotice tone='info' icon={Info}>
          {fmt(t('BRAND_ITEM_MATCHING_REFERENCE_MISSING', "The website's main store isn't in this list. Comparing with _store_."), { store: referenceName })}
        </InlineNotice>
      )}
      {notice && <InlineNotice tone='info' icon={CircleCheck}>{notice}</InlineNotice>}
      {!storesLoading && stores.length === 0 && (
        <EmptyState
          title={t('BRAND_ITEM_MATCHING_NO_STORES_TITLE', 'This brand has no stores yet')}
          description={t('BRAND_ITEM_MATCHING_NO_STORES_TEXT', 'Add stores to the brand in the Stores tab, then match their items here.')}
        />
      )}
      {coverage.status === 'error' && (
        <InlineNotice
          tone='danger'
          icon={TriangleAlert}
          role='alert'
          action={<Button size='sm' onClick={coverage.reload}>{t('RETRY', 'Retry')}</Button>}
        >
          {describeLoadError(t, coverage.error, t('BRAND_ITEM_MATCHING_COVERAGE_ERROR', "We couldn't load the items of this store."))}
        </InlineNotice>
      )}
      {everythingMatches && (
        <InlineNotice tone='info' icon={CircleCheck} live={false}>
          {t('BRAND_ITEM_MATCHING_ALL_MATCH', 'Every item listed here matches in all the stores of this brand.')}
        </InlineNotice>
      )}
      {(storesLoading || stores.length > 0) && coverage.status !== 'error' && (
        <div ref={tableFocus.ref} tabIndex={-1} className='odc-brand-im-table'>
          <DataTable
            label={t('BRAND_ITEM_MATCHING_TABLE_BY_ITEM', 'Items and the stores that match them')}
            columns={columns}
            rows={rows}
            getRowId={row => row.id}
            density='compact'
            loading={loading}
            loadingLabel={t('LOADING', 'Loading')}
            skeletonRows={6}
            empty={(
              <EmptyState
                title={query
                  ? t('BRAND_ITEM_MATCHING_NO_RESULTS', 'No items match your search')
                  : fmt(t('BRAND_ITEM_MATCHING_EMPTY_TYPE', 'This store has no _type_ yet'), { type: typeLabels[type].toLowerCase() })}
              />
            )}
          />
        </div>
      )}
      {coverage.status === 'ready' && total > PAGE_SIZE && (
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
      {linking && (
        <LinkStoresDialog
          ctx={ctx}
          brand={brand}
          strategy={strategy}
          type={type}
          item={linking}
          referenceId={referenceId}
          referenceName={referenceName}
          stores={stores}
          onChanged={coverage.reload}
          onClose={() => setLinking(null)}
          onDone={(count, key) => {
            setLinking(null)
            tableFocus.expectFocusLoss()
            coverage.reload()
            setNotice(count === 1
              ? fmt(t('BRAND_ITEM_MATCHING_LINKED_ONE', 'The key _key_ is assigned to 1 item.'), { key })
              : fmt(t('BRAND_ITEM_MATCHING_LINKED_OTHER', 'The key _key_ is assigned to _count_ items.'), { key, count }))
          }}
        />
      )}
    </div>
  )
}
