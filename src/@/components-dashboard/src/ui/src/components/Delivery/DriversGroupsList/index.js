import React, { useEffect } from 'react'
import { useLanguage } from '../../../../../index'
import { Skeleton } from '../../Shared/Product/Feedback'
import { Square, SquareCheck, User } from '../../Shared/Icon'
import { Button } from '../../Shared/Product/Button'
import { Switch } from '../../../styles'
import { Pagination } from '../../Shared/Product'
import { addQueryToUrl } from '../../../utils'

import {
  DriversGroupsContainer,
  TableWrapper,
  GroupsTable,
  GroupNameContainer,
  CheckBoxWrapper,
  DriverManagerContainer,
  WrapperImage,
  Image,
  InfoBlock,
  DriverGroupTypeContainer,
  ActionsContainer,
  EnableWrapper,
  PagesBottomContainer,
  GroupIdWrapper
} from './styles'

const PAGE_SIZES = [10, 25, 50]

export const DriversGroupsList = (props) => {
  const {
    curDriversGroup,
    driversGroupsState,
    handleOpenDetails,
    handleUpdateDriversGroup,
    selectedGroupList,
    isFromStore,
    handleSelectGroup,
    handleAllSelectGroup,
    actionDisabled,
    isUseQuery,
    pagination,
    setPagination
  } = props

  const [, t] = useLanguage()

  const { currentPage, pageSize } = pagination
  const totalPages = Number(pagination.totalPages) || 0
  const itemTotal = Number(pagination.totalItems)
  const knownTotal = pagination.totalItems != null && Number.isFinite(itemTotal) && itemTotal > 0 &&
    (!totalPages || Math.ceil(itemTotal / pageSize) === totalPages)
    ? itemTotal
    : undefined
  // Product needs a bound for the jump field. With only a page count, use it for navigation and show the page status.
  const paginationTotal = knownTotal ?? (totalPages > 0 ? totalPages * pageSize : undefined)
  const hasMore = totalPages > 0 ? Number(currentPage) < totalPages : (driversGroupsState?.groups?.length ?? 0) >= pageSize
  const pageStatus = (page, pages) => pages > 0
    ? t('PAGE_STATUS', 'Page _page_ of _total_').replace('_page_', String(page)).replace('_total_', String(pages))
    : `${t('PAGE', 'Page')} ${page}`

  const handleChangePage = (page) => {
    setPagination({
      ...pagination,
      currentPage: page
    })
  }

  const handleChangePageSize = (pageSize) => {
    setPagination({
      ...pagination,
      pageSize
    })
  }

  const handleClickDriverGroup = (e, group) => {
    const isInvalid = e.target.closest('.group-checkbox') || e.target.closest('.group-enabled')
    if (isInvalid) return
    !isFromStore && handleOpenDetails(group)
  }

  const getTypeTag = (type) => {
    switch (parseInt(type)) {
      case 0:
        return t('IN_HOUSE_DRIVERS', 'In house drivers')
      case 1:
        return t('DRIVER_COMPANIES', 'Driver companies')
    }
  }

  useEffect(() => {
    if (!isUseQuery || !pagination.totalPages) return
    addQueryToUrl({
      page: pagination.currentPage,
      pageSize: pagination.pageSize
    })
  }, [pagination, pagination.totalPages])

  return (
    <>
      <DriversGroupsContainer>
        <TableWrapper>
          <GroupsTable data-tour='tour_delivery_completed' disabled={isFromStore}>
            <thead>
              <tr>
                <th>
                  <GroupIdWrapper>
                    <CheckBoxWrapper
                      type='button'
                      aria-label={t('SELECT_ALL', 'Select all')}
                      aria-pressed={!driversGroupsState.loading && (selectedGroupList.length === driversGroupsState.groups.length)}
                      onClick={() => handleAllSelectGroup()}
                      isChecked={!driversGroupsState.loading && (selectedGroupList.length === driversGroupsState.groups.length)}
                    >
                      {!isFromStore && (
                        <>
                          {
                            !driversGroupsState.loading && (selectedGroupList.length === driversGroupsState.groups.length)
                              ? <SquareCheck />
                              : <Square />
                          }
                        </>
                      )}
                    </CheckBoxWrapper>
                    <span>{t('ID', 'ID')}</span>
                  </GroupIdWrapper>
                </th>
                <th>
                  <GroupNameContainer isHeader>
                    <p>{t('GROUP', 'Group')}</p>
                  </GroupNameContainer>
                </th>
                <th>
                  <DriverManagerContainer isHeader>
                    {t('DRIVER_MANAGER', 'Driver manager')}
                  </DriverManagerContainer>
                </th>
                <th>
                  <DriverGroupTypeContainer isHeader>
                    {t('TYPE', 'Type')}
                  </DriverGroupTypeContainer>
                </th>
                {!isFromStore && (
                  <th>
                    <ActionsContainer>
                      {t('ACTIONS', 'Actions')}
                    </ActionsContainer>
                  </th>
                )}
              </tr>
            </thead>
            {driversGroupsState.loading
              ? (
                  [...Array(pagination.pageSize).keys()].map(i => (
                <tbody key={i}>
                  <tr>
                    <td>
                      <GroupIdWrapper>
                        {!isFromStore && <Skeleton size='var(--od-space-4)' block='var(--od-space-4)' />}
                        <Skeleton size='var(--od-x-control-height-lg)' />
                      </GroupIdWrapper>
                    </td>
                    <td>
                      <GroupNameContainer>
                        <Skeleton size='var(--od-x-sk-foot-label)' />
                      </GroupNameContainer>
                    </td>
                    <td>
                      <DriverManagerContainer>
                        <WrapperImage isSkeleton>
                          <Skeleton size='var(--od-touch-target-minimum)' block='var(--od-touch-target-minimum)' shape='box' />
                        </WrapperImage>
                        <InfoBlock>
                          <p><Skeleton size='var(--od-x-sk-foot-label)' /></p>
                          <p><Skeleton size='var(--od-x-sk-foot-jump)' /></p>
                        </InfoBlock>
                      </DriverManagerContainer>
                    </td>
                    <td>
                      <DriverGroupTypeContainer>
                        <Skeleton size='var(--od-x-sk-total)' />
                      </DriverGroupTypeContainer>
                    </td>
                    {!isFromStore && (
                      <td>
                        <ActionsContainer>
                          <EnableWrapper>
                            <Skeleton size='var(--od-x-sk-tab)' />
                          </EnableWrapper>
                        </ActionsContainer>
                      </td>
                    )}
                  </tr>
                </tbody>
                  ))
                )
              : (
                  driversGroupsState?.groups?.map(group => (
                <tbody
                  key={group.id}
                  className={group.id === parseInt(curDriversGroup?.id) ? 'active' : null}
                  onClick={e => handleClickDriverGroup(e, group)}
                >
                  <tr>
                    <td>
                      <GroupIdWrapper>
                        {!isFromStore && (
                          <CheckBoxWrapper
                            type='button'
                            className='group-checkbox'
                            aria-label={`${t('SELECT', 'Select')} ${group?.name ?? ''}`}
                            aria-pressed={selectedGroupList.includes(group.id)}
                            onClick={() => handleSelectGroup(group.id)}
                            isChecked={selectedGroupList.includes(group.id)}
                          >
                            {
                              selectedGroupList.includes(group.id)
                                ? <SquareCheck />
                                : <Square />
                            }
                          </CheckBoxWrapper>
                        )}
                        <span>{group?.id}</span>
                      </GroupIdWrapper>
                    </td>
                    <td>
                      <GroupNameContainer>
                        <p>{group?.name}</p>
                      </GroupNameContainer>
                    </td>
                    <td>
                      <DriverManagerContainer>
                        <WrapperImage>
                          {group?.administrator?.photo
                            ? (
                            <Image bgimage={group?.administrator?.photo} />
                              )
                            : (
                            <User />
                              )}
                        </WrapperImage>
                        <InfoBlock>
                          <p className='bold'>
                            {group?.administrator?.name} {group?.administrator?.lastname}
                          </p>
                          <p>
                            {group?.administrator?.email}
                          </p>
                        </InfoBlock>
                      </DriverManagerContainer>
                    </td>
                    <td>
                      <DriverGroupTypeContainer>
                        {getTypeTag(group?.type)}
                      </DriverGroupTypeContainer>
                    </td>
                    {!isFromStore && (
                      <td>
                        <ActionsContainer>
                          <EnableWrapper className='group-enabled'>
                            <span>{t('ENABLE', 'Enable')}</span>
                            <Switch
                              disabled={actionDisabled}
                              defaultChecked={group?.enabled}
                              onChange={enabled => handleUpdateDriversGroup?.(group.id, { enabled })}
                            />
                          </EnableWrapper>
                        </ActionsContainer>
                      </td>
                    )}
                  </tr>
                </tbody>
                  ))
                )}
          </GroupsTable>
        </TableWrapper>
        {!driversGroupsState.loading && (
          <PagesBottomContainer>
            {!isFromStore && (
              <Button variant='link'
                onClick={() => handleOpenDetails(null)}
                disabled={actionDisabled}
              >
                {t('ADD_NEW_DRIVER_GROUP', 'Add new driver group')}
              </Button>
            )}
            {driversGroupsState?.groups?.length > 0 && (
              <Pagination
                page={Number(currentPage)}
                pageSize={Number(pageSize)}
                total={paginationTotal}
                hasMore={hasMore}
                itemCount={driversGroupsState.groups.length}
                pageSizeOptions={PAGE_SIZES}
                onPageChange={handleChangePage}
                onPageSizeChange={handleChangePageSize}
                showPageInput
                label={t('PAGINATION', 'Pagination')}
                previousLabel={t('PREVIOUS_PAGE', 'Previous page')}
                nextLabel={t('NEXT_PAGE', 'Next page')}
                pageSizeLabel={t('ITEMS_PER_PAGE', 'Items per page')}
                pageLabel={t('PAGE', 'Page')}
                pageOfLabel={(pages) => t('PAGE_OF_TOTAL', 'of _total_').replace('_total_', String(pages))}
                pageStatusLabel={pageStatus}
                rangeLabel={(from, to) => (knownTotal == null
                  ? pageStatus(Number(currentPage), totalPages)
                  : t('SHOWING_RANGE', 'Showing _from_–_to_ of _total_').replace('_from_', String(from)).replace('_to_', String(to)).replace('_total_', String(knownTotal)))}
              />
            )}
          </PagesBottomContainer>
        )}
      </DriversGroupsContainer>
    </>
  )
}
