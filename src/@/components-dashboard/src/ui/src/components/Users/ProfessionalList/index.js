import React, { useState, useEffect } from 'react'
import { Mail, Phone, Square, SquareCheck, UserRound } from '../../Shared/Icon'
import { useLanguage, useUtils } from '../../../../../index'

import { Switch } from '../../../styles'
import { ConfirmAdmin, ColumnAllowSettingPopover } from '../../Shared'
import { Button, Pagination, Skeleton } from '../../Shared/Product'
import { addQueryToUrl } from '../../../utils'

import {
  UsersConatiner,
  UserTableWrapper,
  UsersTable,
  WrapperImage,
  Image,
  UserMainInfo,
  CheckBoxWrapper,
  InfoBlock,
  UserTypeWrapper,
  UserEnableWrapper,
  WrapperPagination,
  UsersBottomContainer,
  VerifiedItemsContainer,
  VerifiedItem,
  AllCheckWrapper
} from './styles'

const PAGE_SIZES = [10, 25, 50]

export const ProfessionalList = (props) => {
  const {
    userDetailsId,
    usersList,
    paginationProps,
    getUsers,
    handleChangeActiveUser,
    selectedUsers,
    handleSelectedUsers,
    handleOpenUserDetails,
    handleOpenUserAddForm,
    setSelectedUsers,
    isUseQuery
  } = props

  const [, t] = useLanguage()
  const [{ optimizeImage }] = useUtils()

  const { currentPage, pageSize } = paginationProps
  const totalPages = Number(paginationProps.totalPages) || 0
  const itemTotal = Number(paginationProps.totalItems)
  const knownTotal = paginationProps.totalItems != null && Number.isFinite(itemTotal) && itemTotal > 0 &&
    (!totalPages || Math.ceil(itemTotal / pageSize) === totalPages)
    ? itemTotal
    : undefined
  // Product needs a bound for the jump field. With only a page count, use it for navigation and show the page status.
  const paginationTotal = knownTotal ?? (totalPages > 0 ? totalPages * pageSize : undefined)
  const hasMore = totalPages > 0 ? Number(currentPage) < totalPages : usersList.users.length >= pageSize
  const pageStatus = (page, pages) => pages > 0
    ? t('PAGE_STATUS', 'Page _page_ of _total_').replace('_page_', String(page)).replace('_total_', String(pages))
    : `${t('PAGE', 'Page')} ${page}`

  const [confirmAdmin, setConfirmAdmin] = useState({ open: false, targetId: undefined, handleOnConfirm: null })

  const [openPopover, setOpenPopover] = useState(false)
  const [isAllChecked, setIsAllChecked] = useState(false)
  const [allowColumns, setAllowColumns] = useState({
    user: true,
    city: true,
    phone: true,
    email: true,
    action: true
    // total: true
  })

  const optionsDefault = [
    {
      value: 'user',
      content: t('USER', 'USER')
    },
    {
      value: 'city',
      content: t('CITY', 'City')
    },
    {
      value: 'phone',
      content: t('PHONE', 'Phone')
    },
    {
      value: 'email',
      content: t('EMAIL', 'Email')
    },
    {
      value: 'action',
      content: t('ACTION', 'Action')
    }
  ]

  const handleChangeAllowColumns = (type) => {
    setAllowColumns({
      ...allowColumns,
      [type]: !allowColumns[type]
    })
  }

  const onChangeUserDetails = (e, user) => {
    const isInvalid = e.target.closest('.user_checkbox') || e.target.closest('.user_enable_control') || e.target.closest('.user_action')
    if (isInvalid) return
    handleOpenUserDetails(user)
  }

  const handleChangePage = (page) => {
    getUsers(page, 10)
  }

  const handleChangePageSize = (pageSize) => {
    const expectedPage = Math.ceil(paginationProps.from / pageSize)
    getUsers(expectedPage, pageSize)
  }

  const handleEnable = (user, enabled) => {
    if (user.level !== 0) {
      handleChangeActiveUser({ id: user.id, enabled })
    } else {
      setConfirmAdmin({
        open: true,
        targetId: user.id,
        handleOnConfirm: (token) => {
          setConfirmAdmin({ ...confirmAdmin, open: false })
          handleChangeActiveUser({ id: user.id, enabled, confirmationToken: token })
        }
      })
    }
  }

  const handleSelecteAllUser = () => {
    const userIds = usersList.users?.reduce((ids, user) => [...ids, user.id], [])
    if (!isAllChecked) {
      setSelectedUsers([...selectedUsers, ...userIds])
    } else {
      const userIdsToDeleteSet = new Set(userIds)
      const updatedSelectedOrderIds = selectedUsers.filter((name) => {
        return !userIdsToDeleteSet.has(name)
      })
      setSelectedUsers(updatedSelectedOrderIds)
    }
  }

  useEffect(() => {
    if (usersList.loading || usersList.users.length > 0 || paginationProps.totalPages <= 1) return
    if (paginationProps.currentPage !== paginationProps.totalPages) {
      handleChangePage(paginationProps.currentPage)
    } else {
      handleChangePage(paginationProps.currentPage - 1)
    }
  }, [usersList.users, paginationProps])

  useEffect(() => {
    if (usersList.loading) return
    const userIds = usersList.users?.reduce((ids, user) => [...ids, user.id], [])
    const _isAllChecked = userIds.every(elem => selectedUsers.includes(elem))
    setIsAllChecked(_isAllChecked)
  }, [usersList.users, selectedUsers])

  useEffect(() => {
    if (!isUseQuery || !paginationProps?.currentPage || !paginationProps?.pageSize || !paginationProps?.totalPages) return
    addQueryToUrl({
      page: paginationProps.currentPage,
      pageSize: paginationProps.pageSize
    })
  }, [paginationProps?.currentPage, paginationProps?.pageSize, paginationProps?.totalPages])

  return (
    <>
      <UsersConatiner>
        <UserTableWrapper>
          <UsersTable>
            <thead>
              <tr>
                {allowColumns?.user && (
                  <th>
                    <AllCheckWrapper>
                      <CheckBoxWrapper
                        as='button'
                        type='button'
                        role='checkbox'
                        aria-checked={!usersList?.loading && isAllChecked}
                        aria-label={t('SELECT_ALL', 'Select all')}
                        className='user_checkbox'
                        isChecked={!usersList?.loading && isAllChecked}
                        onClick={() => handleSelecteAllUser()}
                      >
                        {(!usersList?.loading && isAllChecked)
                          ? (
                          <SquareCheck />
                            )
                          : (
                          <Square />
                            )}
                      </CheckBoxWrapper>
                      {t('USER', 'User')}
                    </AllCheckWrapper>
                  </th>
                )}
                {allowColumns?.phone && (
                  <th>{t('PHONE', 'Phone')}</th>
                )}
                {allowColumns?.email && (
                  <th>{t('EMAIL', 'Email')}</th>
                )}
                <th className='allow-colums'>
                  <ColumnAllowSettingPopover
                    open={openPopover}
                    title={t('DISPLAYED_DATA_PROFESSIONAL', 'Displayed data the professional')}
                    allowColumns={allowColumns}
                    optionsDefault={optionsDefault}
                    onClick={() => setOpenPopover(!openPopover)}
                    onClose={() => setOpenPopover(false)}
                    handleChangeAllowColumns={handleChangeAllowColumns}
                  />
                </th>
              </tr>
            </thead>
            {usersList.loading
              ? (
                  [...Array(10).keys()].map(i => (
                <tbody key={i}>
                  <tr>
                    {allowColumns?.user && (
                      <td>
                        <UserMainInfo>
                          <CheckBoxWrapper>
                            <Skeleton size='var(--od-space-5)' block='var(--od-space-5)' shape='box' />
                          </CheckBoxWrapper>
                          <WrapperImage isSkeleton>
                            <Skeleton size='var(--od-x-avatar-lg)' block='var(--od-x-avatar-lg)' shape='round' />
                          </WrapperImage>
                          <InfoBlock>
                            <p className='bold'><Skeleton size='80%' /></p>
                            <p><Skeleton size='60%' /></p>
                          </InfoBlock>
                        </UserMainInfo>
                      </td>
                    )}
                    {allowColumns?.phone && (
                      <td>
                        <Skeleton size='60%' />
                      </td>
                    )}
                    {allowColumns?.email && (
                      <td>
                        <UserTypeWrapper>
                          <Skeleton size='45%' />
                        </UserTypeWrapper>
                      </td>
                    )}
                    <td>
                      <Skeleton size='var(--od-space-5)' />
                    </td>
                  </tr>
                </tbody>
                  ))
                )
              : (
                  usersList?.users.map(user => (
                <tbody key={user.id} className={user.id === parseInt(userDetailsId) ? 'active' : null}>
                  <tr
                    onClick={(e) => onChangeUserDetails(e, user)}
                  >
                    {allowColumns?.user && (
                      <td>
                        <UserMainInfo>
                          <CheckBoxWrapper
                            as='button'
                            type='button'
                            role='checkbox'
                            aria-checked={selectedUsers.includes(user.id)}
                            aria-label={t('SELECT_USER', 'Select a user')}
                            className='user_checkbox'
                            isChecked={selectedUsers.includes(user.id)}
                            onClick={() => handleSelectedUsers(user.id)}
                          >
                            {selectedUsers.includes(user.id)
                              ? (
                              <SquareCheck />
                                )
                              : (
                              <Square />
                                )}
                          </CheckBoxWrapper>
                          <WrapperImage>
                            {user?.photo
                              ? (
                              <Image bgimage={optimizeImage(user?.photo, 'h_50,c_limit')} />
                                )
                              : (
                              <UserRound />
                                )}
                          </WrapperImage>
                          <InfoBlock>
                            <p className='bold'>{user.name} {user?.lastname}</p>
                            {allowColumns?.city && user?.city && <p>{user?.city}</p>}
                          </InfoBlock>
                          {(user?.phone_verified || user?.email_verified) && (
                            <VerifiedItemsContainer>
                              {!!user?.phone_verified && (
                                <VerifiedItem>
                                  <Phone />
                                  {t('VERIFIED', 'Verified')}
                                </VerifiedItem>
                              )}

                              {!!user?.email_verified && (
                                <VerifiedItem>
                                  <Mail />
                                  {t('VERIFIED', 'Verified')}
                                </VerifiedItem>
                              )}
                            </VerifiedItemsContainer>
                          )}
                        </UserMainInfo>
                      </td>
                    )}
                    {allowColumns?.phone && (
                      <td>
                        <InfoBlock>
                          <p className='bold'>{t('PHONE')}</p>
                          <p>{user?.cellphone}</p>
                        </InfoBlock>
                      </td>
                    )}
                    {allowColumns?.email && (
                      <td>
                        <UserTypeWrapper>
                          <p>{user?.email}</p>
                        </UserTypeWrapper>
                      </td>
                    )}
                    <td>
                      {allowColumns?.action && (
                        <UserEnableWrapper className='user_enable_control'>
                          <span>{t('ENABLE', 'Enable')}</span>
                          <Switch
                            notAsync={user.level === 0}
                            defaultChecked={user?.enabled}
                            onChange={enabled => handleEnable(user, enabled)}
                          />
                        </UserEnableWrapper>
                      )}
                    </td>
                  </tr>
                </tbody>
                  ))
                )}
          </UsersTable>
        </UserTableWrapper>
        <UsersBottomContainer>
          <Button variant='link' onClick={() => handleOpenUserAddForm()}>
            {t('ADD_NEW_USER', 'Add new user')}
          </Button>
          {usersList?.users.length > 0 && (
            <WrapperPagination>
              <Pagination
                page={Number(currentPage)}
                pageSize={Number(pageSize)}
                total={paginationTotal}
                hasMore={hasMore}
                itemCount={usersList.users.length}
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
            </WrapperPagination>
          )}
        </UsersBottomContainer>
      </UsersConatiner>

      <ConfirmAdmin
        open={confirmAdmin.open}
        action='user_enabled'
        targetId={confirmAdmin.targetId}
        onClose={() => setConfirmAdmin({ ...confirmAdmin, open: false })}
        onConfirm={confirmAdmin.handleOnConfirm}
      />
    </>
  )
}
