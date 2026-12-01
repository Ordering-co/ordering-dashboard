import React, { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../../../../../index'

import { Avatar, Button, Pagination } from '../../Shared/Product'
import { DriversGroupPickList, DriversGroupPickRow } from '../DriversGroupPickList'
import { FieldError } from '../DriversGroupAddForm/FieldError'
import { MissingResourceNotice } from '../DriversGroupAddForm/MissingResourceNotice'
import { BUSINESSES_PATH, getMissingResourceMessages } from '../DriversGroupAddForm/missingResources'

// redesign (AD-5): the rows per page of main's pagination, and the wait main's SearchBar (lazyLoad) gave the API search
const PAGE_SIZES = [10, 25, 50]
const SEARCH_DEBOUNCE_MS = 300

/**
 * The stores a delivery group picks from, in the edit tab (DriversGroupBusinesses) and in the add form (BusinessesForm): same
 * controller props, same API search and pagination, the selection spans pages.
 *
 * - `selectionError`: opt-in `{ id, message }` of the add form's check, drawn above the list it describes.
 * - `unsavedChanges`: the edit panel has changes not saved yet. The link to the store add is a plain navigation (the panel has no leave
 *   guard to pass it through), so it is not offered and the notice says to save first. The add form keeps its draft (draft.js) and does offer it.
 * - `hideLegend`: the add form has its own `<h2>`, so the legend (the group's name) is only for assistive technology.
 *
 * with no stores in the project the list says so and, when the person can open the store add, links to it; a search
 * that finds nothing only says that nothing matches (the search field clears it).
 */
export const BusinessesPickList = ({
  businesses,
  handleSelectBusiness,
  actionState,
  handleSelectAllBusiness,
  selectedBusinessIds,
  businessesLoading,
  businessesError,
  searchBusinesses,
  handleChangeBusinessPage,
  handleChangeBusinessPageSize,
  businessesPaginationProps,
  selectionError,
  storeReturnPath,
  createdBusinessId,
  focusReturnedStore,
  unsavedChanges = false,
  hideLegend = false,
  showPageInput = false
}) => {
  const [, t] = useLanguage()
  // redesign (AD-4): the field shows what is typed at once; the API search (server side, as main) runs after a pause
  const [search, setSearch] = useState('')
  // what the API was last asked: the empty rows answer THAT, not the text now in the field
  const [queried, setQueried] = useState('')
  const searchTimer = useRef(null)
  const searchRef = useRef(searchBusinesses)
  searchRef.current = searchBusinesses
  useEffect(() => () => clearTimeout(searchTimer.current), [])

  const onSearch = (value) => {
    setSearch(value)
    clearTimeout(searchTimer.current)
    searchTimer.current = setTimeout(() => {
      const sent = (value ?? '').trim()
      setQueried(sent)
      searchRef.current?.(sent)
    }, SEARCH_DEBOUNCE_MS)
  }

  const count = selectedBusinessIds.length
  const rows = businesses ?? []
  const saving = Boolean(actionState?.loading)
  const pagination = businessesPaginationProps
  const total = pagination?.totalItems ?? null
  const loadFailed = Boolean(businessesError)
  const legend = t('BUSINESSES', 'Businesses')

  return (
    <DriversGroupPickList
      legend={hideLegend ? <span className='odc-sr-only'>{legend}</span> : legend}
      search={search}
      onSearch={onSearch}
      searchLabel={t('DRIVERS_GROUPS_SEARCH_STORES', 'Search stores')}
      clearLabel={t('CLEAR_SEARCH', 'Clear search')}
      placeholder={t('SEARCH', 'Search')}
      onSelectAll={() => handleSelectAllBusiness(true)}
      onSelectNone={() => handleSelectAllBusiness(false)}
      selectAllLabel={t('SELECT_ALL', 'Select all')}
      selectNoneLabel={t('SELECT_NONE', 'Select none')}
      actionsDisabled={Boolean(businessesLoading) || loadFailed || saving}
      // redesign D-12 (owner, 2026-10-19): the total of the selection, all pages, announced politely
      status={(
        <span role='status'>
          {count === 1
            ? t('STORES_N_SELECTED_ONE', '_count_ store selected').replace('_count_', '1')
            : t('STORES_N_SELECTED_OTHER', '_count_ stores selected').replace('_count_', String(count))}
        </span>
      )}
      // (review): the message sits above the list it is about, not under its pages, so Save shows it
      message={selectionError && <FieldError id={selectionError.id}>{selectionError.message}</FieldError>}
      groupProps={selectionError ? { 'aria-describedby': selectionError.id, tabIndex: -1 } : undefined}
      loading={Boolean(businessesLoading)}
      loadingLabel={t('LOADING', 'Loading')}
      error={loadFailed}
      errorTitle={t('DELIVERY_SERVICES_STORES_ERROR', "We couldn't load the stores.")}
      errorAction={loadFailed && (
        <Button type='button' onClick={() => handleChangeBusinessPage(pagination?.currentPage ?? 1)}>
          {t('RETRY', 'Retry')}
        </Button>
      )}
      empty={!businessesLoading && rows.length === 0}
      emptyTitle={t('DRIVERS_GROUPS_NO_STORES', 'No stores yet')}
      emptyNotice={(
        <MissingResourceNotice
          message={unsavedChanges
            ? `${getMissingResourceMessages(t).businesses} ${t('DRIVER_GROUP_SAVE_BEFORE_ADDING_STORE', 'Save or discard your changes to add one from here.')}`
            : getMissingResourceMessages(t).businesses}
          deniedMessage={`${t('DRIVERS_GROUPS_NO_STORES', 'No stores yet')}. ${t('CONTACT_YOUR_ADMIN', 'Contact your admin')}.`}
          showLink={!unsavedChanges}
          path={BUSINESSES_PATH}
          linkTo={storeReturnPath ? `${BUSINESSES_PATH}?${new URLSearchParams({ return: storeReturnPath })}` : BUSINESSES_PATH}
          linkText={t('ADD_NEW_STORE', 'Add new store')}
          linkRef={createdBusinessId == null ? focusReturnedStore : undefined}
        />
      )}
      noMatchTitle={t('DRIVERS_GROUPS_LIST_NO_MATCH', 'Nothing matches your search')}
      searched={queried !== ''}
      footer={pagination?.totalPages > 1 && (
        <Pagination
          page={pagination.currentPage}
          pageSize={pagination.pageSize}
          total={total}
          pageCount={pagination.totalPages}
          showPageInput={showPageInput}
          pageLabel={t('PAGE', 'Page')}
          pageOfLabel={pages => t('PAGE_OF_TOTAL', 'of _total_').replace('_total_', String(pages))}
          itemCount={rows.length}
          pageSizeOptions={PAGE_SIZES}
          onPageChange={page => handleChangeBusinessPage(page)}
          onPageSizeChange={size => handleChangeBusinessPageSize(size)}
          busy={Boolean(businessesLoading)}
          label={t('PAGINATION', 'Pagination')}
          previousLabel={t('PREVIOUS_PAGE', 'Previous page')}
          nextLabel={t('NEXT_PAGE', 'Next page')}
          pageSizeLabel={t('ITEMS_PER_PAGE', 'Items per page')}
          rangeLabel={(from, to, all) => all == null
            ? `${from}–${to}`
            : t('SHOWING_RANGE', 'Showing _from_–_to_ of _total_').replace('_from_', String(from)).replace('_to_', String(to)).replace('_total_', String(all))}
          pageStatusLabel={(current, totalPages) => t('PAGE_STATUS', 'Page _page_ of _total_').replace('_page_', String(current)).replace('_total_', String(totalPages))}
        />
      )}
    >
      {rows.map(business => (
        <DriversGroupPickRow
          key={business.id}
          media={<Avatar kind='business' name={business.name} src={business.logo} />}
          title={business.name}
          checked={selectedBusinessIds.includes(business.id)}
          checkboxRef={business.id === createdBusinessId ? focusReturnedStore : undefined}
          disabled={saving}
          onCheckedChange={next => handleSelectBusiness(business.id, next)}
        />
      ))}
    </DriversGroupPickList>
  )
}
