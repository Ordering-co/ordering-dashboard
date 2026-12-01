import React, { useState } from 'react'
import { Avatar, Button, DataTable, EmptyState, Pagination, SearchField, SegmentedControl, Select, Status } from '../../Shared/Product'
import { CircleAlert, Users } from '../../Shared/Icon'
import { useSearchFieldQuery } from '../../../hooks/useSearchFieldQuery.js'
import { fill, fillFigures, formatWhen, groupByInviter, invitedFriends, listStatus, personName } from './referralFormat'

export const PAGE_SIZES = [10, 25, 50]

export const PersonLine = ({ person, role, t, count = 0, onFilter }) => {
  const name = personName(person) || t('REFERRAL_UNKNOWN_PERSON', 'Unknown')
  const repeated = count > 1 && person?.id != null
  return (
    <span className='odc-ref-person'>
      <Avatar name={name} size='sm' className={`odc-ref-avatar-${role}`} />
      <span className='odc-ref-person-copy'>
        {repeated
          ? (
            <button
              type='button'
              className='odc-ref-name-button'
              aria-label={fill(t('REFERRAL_FILTER_INVITER', 'Filter by _name_'), { _name_: name })}
              onClick={() => onFilter(name)}
            >
              <span className='odc-ref-person-name'>{name}</span>
            </button>
            )
          : <span className='odc-ref-person-name'>{name}</span>}
        {person?.id != null && <span className='odc-ref-id odc-figure'>{fill(t('REFERRAL_ID_BADGE', 'ID #_id_'), { _id_: person.id })}</span>}
      </span>
    </span>
  )
}

const When = ({ row, t, parseDate }) => (
  <span className='odc-ref-when'>
    <span>{formatWhen(row.created_at, parseDate)}</span>
    <span className='odc-ref-when-sub'>{fill(t('REFERRAL_RELATION', 'Referral #_id_'), { _id_: row.id })}</span>
  </span>
)

const ViewRewards = ({ t }) => <span className='odc-ref-view'>{t('REFERRAL_VIEW_REWARDS', 'View rewards →')}</span>

const RowStatus = ({ row, t }) => {
  const status = listStatus(row.status, t)
  if (!status) return null
  return <Status family={status.family} label={status.label} />
}

const GroupedList = ({ groups, selectedId, onOpen, t, parseDate }) => (
  <div className='odc-ref-groups'>
    {groups.map((group) => (
      <section key={group.key} className='odc-ref-group' aria-label={personName(group.inviter) || t('REFERRAL_UNKNOWN_PERSON', 'Unknown')}>
        <header className='odc-ref-group-head'>
          <span className='odc-ref-person'>
            <Avatar name={personName(group.inviter) || t('REFERRAL_UNKNOWN_PERSON', 'Unknown')} size='sm' className='odc-ref-avatar-inviter' />
            <span className='odc-ref-person-name'>{personName(group.inviter) || t('REFERRAL_UNKNOWN_PERSON', 'Unknown')}</span>
            {group.inviter?.id != null && <span className='odc-ref-id odc-figure'>{` • ${fill(t('REFERRAL_ID_BADGE', 'ID #_id_'), { _id_: group.inviter.id })}`}</span>}
          </span>
          <span className='odc-ref-group-count'>{invitedFriends(group.rows.length, t)}</span>
        </header>
        {group.rows.map((row) => (
          <button
            key={row.id}
            type='button'
            className='odc-ref-group-row'
            data-active={selectedId === row.id ? '' : undefined}
            aria-current={selectedId === row.id ? 'true' : undefined}
            onClick={() => onOpen(row.id)}
          >
            <span className='odc-ref-tree'>
              <span className='odc-ref-connector' aria-hidden='true'>└─</span>
              <PersonLine person={row.invitee} role='invitee' t={t} />
            </span>
            <When row={row} t={t} parseDate={parseDate} />
            <RowStatus row={row} t={t} />
            <ViewRewards t={t} />
          </button>
        ))}
      </section>
    ))}
  </div>
)

export const ReferralList = ({
  t, parseDate, loading, error, onRetry, referrals, search, onSearch, status = '', onStatus = () => {}, pagination, page, pageSize, onPage, onPageSize, selectedId, onOpen
}) => {
  const [listView, setListView] = useState('chronological')
  const { value, onChange, onClear, inputRef } = useSearchFieldQuery(search, onSearch)
  const query = String(search || '').trim()
  const filtered = query !== '' || Boolean(status)
  const rows = referrals || []
  const total = Number(pagination?.total ?? rows.length ?? 0)
  const currentPage = Number(pagination?.current_page) || page || 1
  const size = Number(pagination?.page_size) || pageSize || 10
  const statuses = [
    { value: '', label: t('ALL', 'All') },
    { value: 'no_order', label: t('REFERRAL_STATUS_NO_ORDER', 'No order') },
    { value: 'pending', label: t('REFERRAL_STATUS_PENDING', 'Pending') },
    { value: 'used', label: t('REFERRAL_STATUS_USED', 'Used') },
    { value: 'delivered', label: t('REFERRAL_STATUS_DELIVERED', 'Delivered') },
    { value: 'returned', label: t('REFERRAL_STATUS_RETURNED', 'Returned') },
    { value: 'expired', label: t('REFERRAL_STATUS_EXPIRED', 'Expired') }
  ]
  const inviterCounts = rows.reduce((counts, row) => {
    const id = row?.inviter?.id
    if (id == null) return counts
    counts.set(id, (counts.get(id) || 0) + 1)
    return counts
  }, new Map())
  const columns = [
    {
      id: 'inviter',
      header: t('REFERRAL_PERSON_INVITING', 'Person inviting'),
      skeleton: { lines: 2, lead: 'avatar' },
      cell: (row) => <PersonLine person={row.inviter} role='inviter' t={t} count={inviterCounts.get(row.inviter?.id) || 0} onFilter={onSearch} />
    },
    {
      id: 'invitee',
      header: t('REFERRAL_INVITED_PERSON', 'Invited person'),
      skeleton: { lines: 2, lead: 'avatar' },
      cell: (row) => <PersonLine person={row.invitee} role='invitee' t={t} />
    },
    { id: 'date', header: t('REFERRAL_DATE', 'Date'), skeleton: { lines: 2 }, cell: (row) => <When row={row} t={t} parseDate={parseDate} /> },
    { id: 'status', header: t('STATUS', 'Status'), skeleton: { lines: 1, lead: 'dot' }, cell: (row) => <RowStatus row={row} t={t} /> },
    { id: 'open', header: '', align: 'end', hideBelow: 768, cell: () => <ViewRewards t={t} /> }
  ]
  const failed = Boolean(error) && !loading
  const showTable = !failed && (loading || (rows.length > 0 && listView === 'chronological'))
  const clearFilters = () => {
    onSearch('')
    onStatus('')
  }

  return (
    <div className='odc-ref-list'>
      <div className='odc-ref-toolbar'>
        <SearchField
          className='odc-ref-search'
          value={value}
          onChange={onChange}
          onClear={onClear}
          inputRef={inputRef}
          label='Search referrals'
          placeholder={t('REFERRAL_SEARCH', 'Filter by inviter or invitee name...')}
          clearLabel={t('REFERRAL_CLEAR_SEARCH', 'Clear search')}
        />
        <Select
          className='odc-ref-status'
          label={t('STATUS', 'Status')}
          options={statuses}
          value={status || ''}
          onValueChange={onStatus}
        />
        <SegmentedControl
          label={t('REFERRAL_LIST_VIEW', 'Referral list view')}
          value={listView}
          onValueChange={setListView}
          options={[
            { value: 'chronological', label: t('REFERRAL_VIEW_CHRONOLOGICAL', 'Chronological') },
            { value: 'grouped', label: t('REFERRAL_VIEW_GROUPED', 'Grouped by inviter') }
          ]}
        />
      </div>
      {failed && (
        <EmptyState
          tone='error'
          icon={CircleAlert}
          title={t('REFERRAL_LIST_ERROR', 'We couldn’t load referrals')}
          description={typeof error === 'string' ? error : undefined}
          action={<Button onClick={() => onRetry?.()}>{t('TRY_AGAIN', 'Try again')}</Button>}
        />
      )}
      {!loading && !failed && total === 0 && !filtered && (
        <EmptyState
          icon={Users}
          title={t('REFERRAL_EMPTY', 'No referrals yet')}
          description={t('REFERRAL_EMPTY_HINT', 'When customers invite friends using their referral link, they will appear here.')}
        />
      )}
      {!loading && !failed && total === 0 && filtered && (
        <EmptyState
          title={t('REFERRAL_NO_MATCH', 'No referrals match these filters.')}
          action={<Button onClick={clearFilters}>{t('REFERRAL_CLEAR_FILTER', 'Clear filter')}</Button>}
        />
      )}
      {showTable && (
        <DataTable
          label={t('REFERRAL_PROGRAM', 'Referral program')}
          columns={columns}
          rows={loading ? [] : rows}
          getRowId={(row) => row.id}
          activeRowId={selectedId ?? null}
          onOpenRow={(row) => onOpen(row.id)}
          loading={loading}
          skeletonRows={5}
        />
      )}
      {!loading && !failed && rows.length > 0 && listView === 'grouped' && (
        <GroupedList groups={groupByInviter(rows)} selectedId={selectedId} onOpen={onOpen} t={t} parseDate={parseDate} />
      )}
      {!loading && !failed && pagination && total > 0 && (
        <Pagination
          page={currentPage}
          pageSize={size}
          total={total}
          pageSizeOptions={PAGE_SIZES}
          onPageChange={onPage}
          onPageSizeChange={(next) => onPageSize(next)}
          label={t('PAGINATION', 'Pagination')}
          previousLabel={t('PREVIOUS_PAGE', 'Previous page')}
          nextLabel={t('NEXT_PAGE', 'Next page')}
          pageSizeLabel={t('ITEMS_PER_PAGE', 'Items per page')}
          rangeLabel={(from, to, count, figure) => fillFigures(t('SHOWING_RANGE', 'Showing _from_–_to_ of _total_'), { from, to, total: count }, figure)}
          pageStatusLabel={(current, pages) => fill(t('PAGE_STATUS', 'Page _page_ of _total_'), { _page_: current, _total_: pages })}
        />
      )}
    </div>
  )
}
