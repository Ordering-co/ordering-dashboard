import React, { useId } from 'react'

import { useLanguage, useUtils } from '../../../../../index'
import { translateApiMessage } from '../../../../../utils/translateApiMessage'
import { Button, DataTable, EmptyState, Pagination } from '../../Shared/Product'
import { TriangleAlert } from '../../Shared/Icon'
import { formatCount, hasOrderStats } from './campaignData'
import { useCampaignBusinessStats } from './useCampaignBusinessStats'
import './campaign-business-results.css'

// «Results by business»: under the results of a campaign view, what the campaign sold at each business (name, orders, revenue and the
// share of the campaign's revenue), highest revenue first, paginated. It fetches by itself (`useCampaignBusinessStats`) because the
// campaign record carries only the totals.
//
// It draws nothing for a campaign that has no results to break down: the same rule as the Orders and Revenue figures above it
// (`hasOrderStats`: only email and push attribute orders) and a campaign that has not sent anything yet (`hasBusinessResults`).

const PAGE_SIZES = [10, 25, 50]
const SKELETON_ROWS = 3

/** True when the campaign can have results by business: its channel attributes orders and it has sent (or already sold) something. */
export const hasBusinessResults = (campaign) => (
  hasOrderStats(campaign) && ((Number(campaign?.sent_count) || 0) > 0 || (Number(campaign?.orders_count) || 0) > 0)
)

const figureOf = (value) => <bdi dir='ltr' className='odc-figure'>{value}</bdi>

// «Showing _from_–_to_ of _total_»: the numbers become .odc-figure nodes and keep their direction in RTL
const fillTemplate = (template, values, figure) => template.split(/(_[a-z]+_)/).map((part, index) => {
  const name = part.match(/^_([a-z]+)_$/)?.[1]
  return name && values[name] !== undefined ? <React.Fragment key={index}>{figure(values[name])}</React.Fragment> : part
})

const errorText = (t, error) => {
  const first = (Array.isArray(error) ? error.flat(Infinity) : [error])
    .map(item => (typeof item === 'string' ? item : item?.message))
    .find(Boolean)
  return translateApiMessage(t, first, undefined)
}

// The share of the campaign's revenue, in the person's number format; nothing when the campaign has no revenue to share
const shareFormat = (locale) => {
  const options = { style: 'percent', maximumFractionDigits: 0 }
  try {
    return new Intl.NumberFormat(locale || undefined, options)
  } catch (error) {
    return new Intl.NumberFormat(undefined, options)
  }
}

export const CampaignBusinessResults = ({ campaign }) => {
  const [languageState, t] = useLanguage()
  const [{ parsePrice } = {}] = useUtils() || []
  const titleId = useId()
  const locale = languageState?.language?.code
  const stats = useCampaignBusinessStats(campaign?.id, { enabled: hasBusinessResults(campaign) })

  if (!stats.available) return null

  const { loading, error, rows, pagination, setPage, setPageSize, reload } = stats
  const failed = !loading && (Array.isArray(error) ? error.length > 0 : Boolean(error))
  const pageSize = pagination?.pageSize ?? 10
  const currentPage = pagination?.currentPage ?? 1
  const total = pagination?.totalItems ?? null
  const campaignRevenue = Number(campaign?.orders_total) || 0

  const money = (value) => figureOf(parsePrice ? parsePrice(value) : value.toLocaleString(locale))
  const shareOf = (row) => {
    const revenue = Number(row?.orders_total) || 0
    return campaignRevenue > 0 ? figureOf(shareFormat(locale).format(Math.min(revenue / campaignRevenue, 1))) : <span className='odc-campaign-na'>—</span>
  }

  const columns = [
    {
      id: 'business',
      header: t('CAMPAIGNS_RESULTS_BUSINESS', 'Business'),
      rowHeader: true,
      wrap: true,
      skeleton: { lines: 1 },
      cell: row => <span className='odc-campaign-business-name' dir='auto' title={row.name}>{row.name}</span>
    },
    { id: 'orders_count', header: t('ORDERS', 'Orders'), align: 'end', skeleton: { lines: 1 }, cell: row => figureOf(formatCount(row.orders_count || 0, locale)) },
    { id: 'orders_total', header: t('CAMPAIGNS_COL_REVENUE', 'Revenue'), align: 'end', skeleton: { lines: 1 }, cell: row => money(Number(row.orders_total) || 0) },
    { id: 'share', header: t('CAMPAIGNS_RESULTS_SHARE', 'Share'), align: 'end', skeleton: { lines: 1 }, cell: shareOf }
  ]

  let body
  if (failed) {
    body = (
      <EmptyState
        size='inline'
        tone='error'
        icon={TriangleAlert}
        title={t('CAMPAIGNS_RESULTS_BUSINESS_ERROR', "We couldn't load the results by business.")}
        description={errorText(t, error)}
        action={<Button onClick={reload}>{t('RETRY', 'Retry')}</Button>}
      />
    )
  } else if (!loading && rows.length === 0) {
    body = <p className='odc-campaign-view-muted'>{t('CAMPAIGNS_RESULTS_BUSINESS_EMPTY', 'No orders from this campaign yet.')}</p>
  } else {
    body = (
      <>
        <DataTable
          label={t('CAMPAIGNS_RESULTS_BY_BUSINESS', 'Results by business')}
          columns={columns}
          rows={rows}
          getRowId={row => row.business_id}
          loading={loading}
          loadingLabel={t('CAMPAIGNS_RESULTS_BUSINESS_LOADING', 'Loading results by business')}
          skeletonRows={SKELETON_ROWS}
          scrollLabel={t('CAMPAIGNS_RESULTS_BUSINESS_SCROLL', 'Results by business, scrolls sideways')}
        />
        {(total == null ? rows.length > 0 : total > 0) && (
          <div className='odc-campaign-business-foot'>
            <Pagination
              page={currentPage}
              pageSize={pageSize}
              total={total ?? undefined}
              hasMore={total == null && currentPage < (Number(pagination?.totalPages) || 1)}
              itemCount={rows.length}
              pageSizeOptions={PAGE_SIZES}
              onPageChange={setPage}
              onPageSizeChange={(size, page) => setPageSize(size, page)}
              busy={loading}
              label={t('PAGINATION', 'Pagination')}
              previousLabel={t('PREVIOUS_PAGE', 'Previous page')}
              nextLabel={t('NEXT_PAGE', 'Next page')}
              pageSizeLabel={t('ITEMS_PER_PAGE', 'Items per page')}
              rangeLabel={(from, to, count, figure) => fillTemplate(t('SHOWING_RANGE', 'Showing _from_–_to_ of _total_'), { from, to, total: count }, figure)}
              pageStatusLabel={(current, totalPages) => t('PAGE_STATUS', 'Page _page_ of _total_').replace('_page_', String(current)).replace('_total_', String(totalPages))}
            />
          </div>
        )}
      </>
    )
  }

  return (
    <section className='odc-campaign-view-block' aria-labelledby={titleId}>
      <h3 id={titleId} className='odc-campaign-view-title'>{t('CAMPAIGNS_RESULTS_BY_BUSINESS', 'Results by business')}</h3>
      {body}
    </section>
  )
}
