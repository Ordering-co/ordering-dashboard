import React from 'react'
import { useLanguage } from '../../../../index'
import { Pagination } from '../Shared/Product'

const PAGE_SIZES = [10, 25, 50]

export const MarketingPagination = ({
  page,
  pageSize,
  totalPages,
  totalItems,
  onPageChange,
  onPageSizeChange
}) => {
  const [, t] = useLanguage()
  const current = Number(page) || 1
  const size = Number(pageSize) || PAGE_SIZES[0]
  const pages = Number(totalPages) || null
  const count = Number(totalItems)
  const knownTotal = count > 0 && Number.isFinite(count) &&
    (!pages || Math.ceil(count / size) === pages)
  // Product needs a total to bound the page field. A page count alone gives the
  // bound, while the visible label reports pages, with no inferred row count.
  const total = knownTotal ? count : pages ? pages * size : undefined
  const pageStatus = (currentPage, lastPage) => lastPage == null
    ? `${t('PAGE', 'Page')} ${currentPage}`
    : t('PAGE_STATUS', 'Page _page_ of _total_').replace('_page_', String(currentPage)).replace('_total_', String(lastPage))

  return (
    <Pagination
      page={current}
      pageSize={size}
      total={total}
      hasMore={pages != null && current < pages}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange && (next => onPageSizeChange(next))}
      pageSizeOptions={onPageSizeChange ? PAGE_SIZES : undefined}
      showPageInput
      label={t('PAGINATION', 'Pagination')}
      previousLabel={t('PREVIOUS_PAGE', 'Previous page')}
      nextLabel={t('NEXT_PAGE', 'Next page')}
      pageSizeLabel={t('ITEMS_PER_PAGE', 'Items per page')}
      pageLabel={t('PAGE', 'Page')}
      pageOfLabel={lastPage => t('PAGE_OF_TOTAL', 'of _total_').replace('_total_', String(lastPage))}
      pageStatusLabel={pageStatus}
      rangeLabel={(from, to, count) => knownTotal
        ? t('SHOWING_RANGE', 'Showing _from_–_to_ of _total_').replace('_from_', String(from)).replace('_to_', String(to)).replace('_total_', String(count))
        : pageStatus(Math.min(current, pages ?? current), pages)}
    />
  )
}
