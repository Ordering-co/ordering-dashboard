import React, { useState, useEffect } from 'react'
import { Skeleton } from '../../Shared/Product'
import { useLanguage, CampaignUserList as CampaignUserListController } from '../../../../../index'
import { MarketingPagination } from '../MarketingPagination'
import {
  Container,
  Title,
  TableContainer,
  Table,
  THead,
  TBody,
  PaginationWrapper
} from './styles'

const CampaignUserListUI = (props) => {
  const {
    userListState,
    title,
    hideHeading,
    isOpens,
    isBounces
  } = props

  const [, t] = useLanguage()

  // Change page
  const [currentPage, setCurrentPage] = useState(1)
  const [pagesPerPage, setPagesPerPage] = useState(10)

  // Get current products
  const [currentPages, setCurrentPages] = useState([])
  const [totalItems, setTotalItems] = useState(0)

  const handleChangePage = (page) => {
    setCurrentPage(page)
  }

  const handleChangePageSize = (pageSize) => {
    const expectedPage = Math.ceil(((currentPage - 1) * pagesPerPage + 1) / pageSize)
    setCurrentPage(expectedPage)
    setPagesPerPage(pageSize)
  }

  useEffect(() => {
    if (userListState.loading) return
    const filteredUsers = userListState.users.filter(user => {
      return isOpens ? user?.open_at : isBounces ? user?.bounced_at : user?.unsubscribed_at
    })
    const indexOfLastPost = currentPage * pagesPerPage
    const indexOfFirstPost = indexOfLastPost - pagesPerPage
    const _currentBusinessList = filteredUsers.slice(indexOfFirstPost, indexOfLastPost)
    setTotalItems(filteredUsers.length)
    setCurrentPages(_currentBusinessList)
  }, [userListState, currentPage, pagesPerPage, isOpens, isBounces])

  return (
    <Container>
      {!hideHeading && <Title><h1>{title}</h1></Title>}
      <TableContainer>
        <Table aria-busy={userListState?.loading}>
          <THead>
            <tr>
              <th>{t('USER', 'User')}</th>
              <th>{t('EMAIL_ADDRESS', 'Email Address')}</th>
              <th>{title}</th>
            </tr>
          </THead>
          {userListState?.loading && (
            [...Array(8).keys()].map(i => (
              <TBody key={i}>
                <tr>
                  <td><Skeleton size='var(--od-x-sk-tab)' /></td>
                  <td><Skeleton size='var(--od-x-sk-tab)' /></td>
                  <td><Skeleton size='var(--od-x-sk-tab)' /></td>
                </tr>
              </TBody>
            ))
          )}
          {!userListState?.loading && currentPages.map((user, i) => (
            <TBody key={i}>
              <tr>
                <td>{user?.user?.name || t('NA', 'N/A')}</td>
                <td className='underline'>{user?.user?.email || t('NA', 'N/A')}</td>
                <td>
                  {isOpens
                    ? (user?.open_at ? 1 : 0)
                    : (isBounces ? (user?.bounced_at || 0) : (user?.unsubscribed_at || 0))}
                </td>
              </tr>
            </TBody>
          ))}
        </Table>
      </TableContainer>
      <PaginationWrapper>
        {userListState?.users?.length > 0 && (
          <MarketingPagination
            page={currentPage}
            pageSize={pagesPerPage}
            totalItems={totalItems}
            onPageChange={handleChangePage}
            onPageSizeChange={handleChangePageSize}
          />
        )}
      </PaginationWrapper>
    </Container>
  )
}

export const CampaignUserList = (props) => {
  const campaignUserListProps = {
    ...props,
    UIComponent: CampaignUserListUI
  }
  return <CampaignUserListController {...campaignUserListProps} />
}
