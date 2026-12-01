import React, { useEffect, useRef } from 'react'
import { useLanguage, useUtils, DriversAdvancedLogs as DriversAdvancedLogsController } from '../../../../../index'
import { EmptyState, Pagination, Skeleton } from '../../Shared/Product'
import { useOverflowEdges } from '../../Shared/Product/useOverflowEdges'
import { getAttributeName } from '../../../utils'
import { parseLogData } from '../../../../../utils/safeJsonParse'
import { humanizeEvent } from '../DriversGroupLogs/humanizeEvent'
import './drivers-advanced-logs.css'

// the table keeps its semantics (named table, scoped headers, a list of details) and is drawn with Product tokens
// (drivers-advanced-logs.css); the foot is P/Pagination and the loading rows are P/Skeleton, in place of the legacy ones.
const PAGE_SIZE = 10
const SKELETON_ROWS = 10

// «Showing _from_–_to_ of _total_»: the numbers become .odc-figure nodes and keep their direction in RTL
const fillTemplate = (template, values, figure) => template.split(/(_[a-z]+_)/).map((part, index) => {
  const name = part.match(/^_([a-z]+)_$/)?.[1]
  return name && values[name] !== undefined ? <React.Fragment key={index}>{figure(values[name])}</React.Fragment> : part
})

export const DriversAdvancedLogsUI = (props) => {
  const {
    logsList,
    paginationProps,
    getDriversAdvancedLogs,
    actionDisabled
  } = props

  const [, t] = useLanguage()
  const [{ parseDate }] = useUtils()
  const scrollRef = useRef(null)
  useOverflowEdges(scrollRef)

  const pageSize = paginationProps.pageSize ?? PAGE_SIZE
  const handleChangePage = (page) => getDriversAdvancedLogs(page, pageSize)

  const getValidLogData = (data) => parseLogData(data)

  useEffect(() => {
    if (logsList.loading || logsList.logs.length > 0 || paginationProps.totalPages <= 1) return
    if (paginationProps.currentPage !== paginationProps.totalPages) {
      handleChangePage(paginationProps.currentPage)
    } else {
      handleChangePage(paginationProps.currentPage - 1)
    }
  }, [logsList.logs, paginationProps])

  const hasLogs = logsList.logs.length > 0

  return (
    <div
      className='odc-root odc-dal'
      inert={actionDisabled ? '' : undefined}
      aria-disabled={actionDisabled ? 'true' : undefined}
    >
      {(logsList.loading || hasLogs)
        ? (
          <div
            ref={scrollRef}
            className='odc-dal-scroll odc-fade-x'
            role='region'
            tabIndex={0}
            aria-label={t('LOGS_TABLE_SCROLL_REGION', 'Logs table, scrolls sideways')}
          >
            <table className='odc-dal-table' aria-label={t('ADVANCED_LOGS', 'Advanced logs')}>
              <thead>
                <tr>
                  <th scope='col'>{t('EVENTS_TYPE', 'Events type')}</th>
                  <th scope='col'>{t('DETAILS', 'Details')}</th>
                  <th scope='col'>{t('EXPORT_DATE', 'Date')}</th>
                </tr>
              </thead>
              <tbody>
                {logsList.loading
                  ? [...Array(SKELETON_ROWS).keys()].map(i => (
                    <tr key={i}>
                      <td><Skeleton size='60%' /></td>
                      <td><Skeleton size='80%' /></td>
                      <td><Skeleton /></td>
                    </tr>
                    ))
                  : !logsList.error && logsList.logs?.map(log => (
                    <tr key={log.id}>
                      <th scope='row'>
                        {t((log?.event || '').toUpperCase(), humanizeEvent(log?.event))}
                      </th>
                      <td>
                        <ul className='odc-dal-details'>
                          {log?.data && getValidLogData(log?.data).map((item, i) => (
                            <li key={i}>{getAttributeName(item, { parseDate, t })}</li>
                          ))}
                        </ul>
                      </td>
                      <td>
                        <span className='odc-dal-date odc-mono'>{parseDate(log.created_at)}</span>
                      </td>
                    </tr>
                    ))}
              </tbody>
            </table>
          </div>
          )
        : <EmptyState title={t('NO_DATA', 'No data')} />}
      {hasLogs && (
        <div className='odc-dal-foot'>
          <Pagination
            page={paginationProps.currentPage}
            pageSize={pageSize}
            total={paginationProps.totalItems}
            pageCount={paginationProps.totalPages}
            itemCount={logsList.logs.length}
            onPageChange={handleChangePage}
            busy={logsList.loading}
            showPageInput
            label={t('PAGINATION', 'Pagination')}
            previousLabel={t('PREVIOUS_PAGE', 'Previous page')}
            nextLabel={t('NEXT_PAGE', 'Next page')}
            pageLabel={t('PAGE', 'Page')}
            pageOfLabel={(totalPages, figure) => fillTemplate(t('PAGE_OF_TOTAL', 'of _total_'), { total: totalPages }, figure)}
            rangeLabel={(from, to, count, figure) => fillTemplate(
              count == null ? t('SHOWING_RANGE_WITHOUT_TOTAL', 'Showing _from_–_to_') : t('SHOWING_RANGE', 'Showing _from_–_to_ of _total_'),
              { from: paginationProps.from ?? from, to: paginationProps.to ?? to, total: count },
              figure
            )}
            pageStatusLabel={(current, count) => t('PAGE_STATUS', 'Page _page_ of _total_').replace('_page_', String(current)).replace('_total_', String(count))}
          />
        </div>
      )}
    </div>
  )
}

export const DriversAdvancedLogs = (props) => {
  const driversGroupLogsProps = {
    ...props,
    UIComponent: DriversAdvancedLogsUI
  }
  return <DriversAdvancedLogsController {...driversGroupLogsProps} />
}
