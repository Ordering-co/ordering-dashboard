import React from 'react'

import { useLanguage } from '../../../../../index'
import { Field } from '../Product/Field'
import { SearchField } from '../Product/FilterBar'
import { Pagination } from '../Product/Pagination'

export const PickerSearchField = ({ query, placeholder }) => {
  const [, t] = useLanguage()

  return (
    <Field.Scope>
      <SearchField
        {...query}
        label={t('SEARCH', 'Search')}
        clearLabel={t('CLEAR_SEARCH', 'Clear search')}
        placeholder={placeholder}
      />
    </Field.Scope>
  )
}

// The size menu is a React child of the pager but its popup renders in a portal.
export const isPickerPageSizeMenuEvent = (picker, target) => {
  const trigger = picker?.querySelector('[data-picker-pagination] [aria-haspopup="menu"][aria-expanded="true"][aria-controls]')
  if (!trigger || !(target instanceof Node)) return false
  const menu = trigger.ownerDocument.getElementById(trigger.getAttribute('aria-controls'))
  return trigger.contains(target) || menu?.contains(target)
}

const PAGE_SIZE_OPTIONS = [10, 25, 50]

export const PickerPagination = ({ page, pageSize, pageCount, total, onPageChange, onPageSizeChange }) => {
  const [, t] = useLanguage()
  const parsedSize = typeof pageSize === 'string' ? Number(pageSize) : pageSize
  const size = Number.isInteger(parsedSize) && parsedSize > 0 ? parsedSize : PAGE_SIZE_OPTIONS[0]
  const lastPage = Number(pageCount)
  const itemTotal = Number(total)
  const hasPageCount = Number.isInteger(lastPage) && lastPage > 0
  const hasItemTotal = Number.isInteger(itemTotal) && itemTotal > 0 &&
    (!hasPageCount || Math.ceil(itemTotal / size) === lastPage)
  // Product needs a total for its jump field. Use the page bound when only pages are known.
  const jumpTotal = hasItemTotal ? itemTotal : hasPageCount ? lastPage * size : undefined

  return (
    <Field.Scope>
      <Pagination
        data-picker-pagination=''
        page={page}
        pageSize={size}
        total={jumpTotal}
        hasMore={page < lastPage}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange && (nextSize => onPageSizeChange(nextSize))}
        pageSizeOptions={onPageSizeChange ? PAGE_SIZE_OPTIONS : undefined}
        showPageInput
        label={t('PAGINATION', 'Pagination')}
        previousLabel={t('PREVIOUS_PAGE', 'Previous page')}
        nextLabel={t('NEXT_PAGE', 'Next page')}
        pageLabel={t('PAGE', 'Page')}
        pageSizeLabel={t('ITEMS_PER_PAGE', 'Items per page')}
        pageOfLabel={pages => t('PAGE_OF_TOTAL', 'of _total_').replace('_total_', String(pages))}
        rangeLabel={() => jumpTotal == null || lastPage === 1 ? `${t('PAGE', 'Page')} ${page}` : null}
        pageStatusLabel={(current, pages) => pages == null
          ? `${t('PAGE', 'Page')} ${current}`
          : t('PAGE_STATUS', 'Page _page_ of _total_').replace('_page_', String(current)).replace('_total_', String(pages))}
      />
    </Field.Scope>
  )
}
