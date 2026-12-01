import React, { useMemo, useState, useEffect } from 'react'
import { useLanguage, useUtils } from '../../../../../index'
import { Pagination } from '../Product/Pagination'
import { Container, Table, TableWrapper, WrapperPagination } from './push-token-styles'

export const PushTokens = (props) => {
  const {
    userId,
    pushTokens
  } = props

  const [, t] = useLanguage()
  const [{ parseDate }] = useUtils()

  const numberPerPage = 10
  const [currentPage, setCurrentPage] = useState(1)
  const [currentPageTokens, setCurrentPageTokens] = useState([])

  const sortedTokens = useMemo(() => {
    const _tokens = [...pushTokens]
    return _tokens.sort((a, b) => b.id - a.id)
  }, [pushTokens])

  const handleChangePage = (pageNumber) => {
    setCurrentPage(pageNumber)
  }

  useEffect(() => {
    const indexOfLastPost = currentPage * numberPerPage
    const indexOfFirstPost = indexOfLastPost - numberPerPage
    const _currentProducts = sortedTokens.slice(indexOfFirstPost, indexOfLastPost)
    setCurrentPageTokens(_currentProducts)
  }, [sortedTokens, currentPage])

  useEffect(() => {
    setCurrentPage(1)
  }, [userId])

  return (
    <Container>
      {sortedTokens.length > 0
        ? (
        <TableWrapper>
          <Table>
            <thead>
              <tr>
                <th>{t('USER_ID_NUMBER', 'User ID')}</th>
                <th>{t('TOKEN', 'Token')}</th>
                <th>{t('APP', 'App')}</th>
                <th>{t('CREATED_AT', 'Created at')}</th>
                <th>{t('UPDATED_AT', 'Updated at')}</th>
              </tr>
            </thead>
            {currentPageTokens.map(token => (
              <tbody key={token.id} data-slot='push-token-row'>
                <tr>
                  <td>{token?.user_id}</td>
                  <td>{token?.token}</td>
                  <td>{token?.app}</td>
                  <td>{parseDate(token?.created_at, { utc: false })}</td>
                  <td>{parseDate(token?.updated_at, { utc: false })}</td>
                </tr>
              </tbody>
            ))}
          </Table>
        </TableWrapper>
          )
        : (
        <p className='no-data'>{t('NO_DATA', 'No data')}</p>
          )}

      {sortedTokens?.length > 0 && (
        <WrapperPagination>
          <Pagination
            page={currentPage}
            pageSize={numberPerPage}
            total={sortedTokens.length}
            onPageChange={handleChangePage}
            showPageInput
            label={t('PAGINATION', 'Pagination')}
            previousLabel={t('PREVIOUS_PAGE', 'Previous page')}
            nextLabel={t('NEXT_PAGE', 'Next page')}
            pageLabel={t('PAGE', 'Page')}
            pageOfLabel={pages => t('PAGE_OF_TOTAL', 'of _total_').replace('_total_', String(pages))}
            rangeLabel={() => sortedTokens.length > numberPerPage ? null : `${t('PAGE', 'Page')} ${currentPage}`}
            pageStatusLabel={(current, pages) => t('PAGE_STATUS', 'Page _page_ of _total_').replace('_page_', String(current)).replace('_total_', String(pages))}
          />
        </WrapperPagination>
      )}
    </Container>
  )
}
