import React, { useState, useEffect, useRef } from 'react'
import { useLanguage, useUtils, UsersList as UsersListController } from '../../../../../index'
import { Button, Dialog, Pagination, SearchField, Skeleton } from '../../Shared/Product'
import { ChevronRight } from '../../Shared/Icon'
import { useTheme } from 'styled-components'
import { useWindowSize } from '../../../hooks/useWindowSize'

import {
  Container,
  InnerContainer,
  Header,
  SearchWrapper,
  ProfessionalListWrapper,
  ProfessionalItemContainer,
  CheckWrapper,
  WrapperImage,
  Image,
  UserInfo,
  AddBtn,
  BottomWrapper,
  WrapperPagination
} from './styles'
import { BusinessServiceProfessionalDetail } from '../BusinessServiceProfessionalDetail'

const PAGE_SIZES = [10, 25, 50]
// the same wait the legacy search bar had before it asked for the typed text
const SEARCH_DEBOUNCE_MS = 750

// «Showing _from_–_to_ of _total_»: the numbers become .odc-figure nodes and keep their direction in RTL
const fillTemplate = (template, values, figure) => template.split(/(_[a-z]+_)/).map((part, index) => {
  const name = part.match(/^_([a-z]+)_$/)?.[1]
  return name && values[name] !== undefined ? <React.Fragment key={index}>{figure(values[name])}</React.Fragment> : part
})

const BusinessServiceProfessionalsUI = (props) => {
  const {
    searchValue,
    onSearch,
    usersList,
    setIsExtendExtraOpen,
    handleSuccessUpdate,
    handleSuccessAddUser,
    handleDeleteUser,
    getUsers,
    paginationProps
    // product
    // handleUpdateClick
  } = props

  const [, t] = useLanguage()
  const { width } = useWindowSize()

  const [selectedProfessional, setSelectedProfessional] = useState(null)
  const [{ optimizeImage }] = useUtils()
  const theme = useTheme()
  const [openDetail, setOpenDetail] = useState(false)
  const [searchText, setSearchText] = useState(searchValue ?? '')
  const searchTimer = useRef(null)
  const searchInput = useRef(null)

  // the search goes out after the typing stops; clearing it goes out at once, as the legacy search bar did
  const typeSearch = (value) => {
    setSearchText(value)
    clearTimeout(searchTimer.current)
    if (value === '') return onSearch('')
    searchTimer.current = setTimeout(() => onSearch(value), SEARCH_DEBOUNCE_MS)
  }

  // a search set from outside shows in the field, never while the person is typing in it
  useEffect(() => {
    if (document.activeElement === searchInput.current) return
    setSearchText(searchValue ?? '')
  }, [searchValue])

  useEffect(() => () => clearTimeout(searchTimer.current), [])

  const handleOpenDetail = (professional) => {
    setOpenDetail(true)
    setSelectedProfessional(professional)
    setIsExtendExtraOpen(true)
  }

  const handleCloseDetail = () => {
    setOpenDetail(false)
    setSelectedProfessional(null)
    setIsExtendExtraOpen(false)
  }

  const handleProfessionalClick = (e, professional) => {
    if (e.target.closest('.check-box')) return
    handleOpenDetail(professional)
  }

  const handleChangePage = (page) => {
    getUsers(page, paginationProps.pageSize)
  }

  const handleChangePageSize = (pageSize) => {
    const expectedPage = Math.ceil(paginationProps.from / pageSize)
    getUsers(expectedPage, pageSize)
  }

  // const handleChangeCheckBox = (user) => {
  //   let users = []
  //   if (isEnableCheck(user?.id)) users = product?.users?.filter(item => item.id !== user.id)
  //   else users = [...product?.users, user]
  //   handleUpdateClick({ users: users })
  // }

  // const isEnableCheck = (userId) => {
  //   let valid = false
  //   if (product?.users?.map(({ id }) => id).includes(userId)) valid = true
  //   return valid
  // }

  useEffect(() => {
    if (usersList.loading || usersList.users.length > 0 || paginationProps.totalPages <= 1) return
    if (paginationProps.currentPage !== paginationProps.totalPages) {
      handleChangePage(paginationProps.currentPage)
    } else {
      handleChangePage(paginationProps.currentPage - 1)
    }
  }, [usersList.users, paginationProps])

  return (
    <Container>
      <InnerContainer>
        <Header>
          <h1>{t('PROFESSIONALS', 'Professionals')}</h1>
          <Button onClick={() => handleOpenDetail(null)}>
            {t('ADD_PROFESSIONAL', 'Add professional')}
          </Button>
        </Header>
        <SearchWrapper>
          <SearchField
            value={searchText}
            onChange={typeSearch}
            inputRef={searchInput}
            label={t('SEARCH', 'Search')}
            placeholder={t('SEARCH', 'Search')}
            clearLabel={t('CLEAR_SEARCH', 'Clear search')}
          />
        </SearchWrapper>
        {usersList?.loading
          ? (<ProfessionalListWrapper>
              {
                [...Array(5).keys()].map(i => (
                  <ProfessionalItemContainer key={i}>
                    <CheckWrapper>
                      {/* <Skeleton width={16} height={16} /> */}
                      <label>
                        <WrapperImage>
                          <Skeleton shape='box' size='100%' block='100%' />
                        </WrapperImage>
                        <UserInfo>
                          <h3>
                            <Skeleton size='calc(10 * var(--od-x-space-2-5))' block='calc(var(--od-x-space-3-5) + var(--od-space-1))' />
                          </h3>
                          <p>
                            <Skeleton size='calc(13 * var(--od-x-space-2-5))' />
                          </p>
                        </UserInfo>
                      </label>
                    </CheckWrapper>
                    <Skeleton shape='box' size='var(--od-x-icon)' block='var(--od-x-icon)' />
                  </ProfessionalItemContainer>
                ))
              }
            </ProfessionalListWrapper>)
          : (
              usersList?.users?.map((user, i) => (
            <ProfessionalItemContainer
              key={i}
              onClick={(e) => handleProfessionalClick(e, user)}
              active={user.id === selectedProfessional?.id}
            >
              <CheckWrapper>
                {/* <span className='check-box'>
                  {isEnableCheck(user.id)
                    ? <CheckSquareFill className='active' />
                    : <Square />}
                </span> */}
                <label htmlFor={user?.id}>
                  <WrapperImage>
                    <Image bgimage={optimizeImage(user?.photo || theme.images?.dummies?.businessLogo)} />
                  </WrapperImage>
                  <UserInfo>
                    <h3>{user?.name}</h3>
                    <p>{user?.email}</p>
                  </UserInfo>
                </label>
              </CheckWrapper>
              <ChevronRight />
            </ProfessionalItemContainer>)))}
        <BottomWrapper>
          <AddBtn as='button' type='button' onClick={() => handleOpenDetail(null)}>{t('ADD_PROFESSIONAL', 'Add professional')}</AddBtn>
          {usersList?.users.length > 0 && (
            <WrapperPagination>
              <Pagination
                page={paginationProps.currentPage}
                pageSize={paginationProps.pageSize}
                total={paginationProps.totalItems}
                pageSizeOptions={PAGE_SIZES}
                onPageChange={handleChangePage}
                onPageSizeChange={handleChangePageSize}
                busy={usersList?.loading}
                label={t('PAGINATION', 'Pagination')}
                previousLabel={t('PREVIOUS_PAGE', 'Previous page')}
                nextLabel={t('NEXT_PAGE', 'Next page')}
                pageSizeLabel={t('ITEMS_PER_PAGE', 'Items per page')}
                showPageInput
                pageLabel={t('PAGE', 'Page')}
                pageOfLabel={(total, figure) => fillTemplate(t('PAGE_OF_TOTAL', 'of _total_'), { total }, figure)}
                rangeLabel={(from, to, total, figure) => fillTemplate(t('SHOWING_RANGE', 'Showing _from_–_to_ of _total_'), { from, to, total }, figure)}
                pageStatusLabel={(current, total) => t('PAGE_STATUS', 'Page _page_ of _total_').replace('_page_', String(current)).replace('_total_', String(total))}
              />
            </WrapperPagination>
          )}
        </BottomWrapper>
      </InnerContainer>
      {width >= 1000
        ? (
        <>
          {openDetail && (
            <BusinessServiceProfessionalDetail
              open={openDetail}
              onClose={handleCloseDetail}
              professional={selectedProfessional}
              handleSuccessUpdate={handleSuccessUpdate}
              handleSuccessAddUser={handleSuccessAddUser}
              handleDeleteUser={handleDeleteUser}
            />
          )}
        </>
          )
        : (
        <>
          {openDetail && (
            <Dialog
              open={openDetail}
              size='lg'
              onOpenChange={(next) => { if (!next) handleCloseDetail() }}
              title={selectedProfessional?.name ?? t('NEW_PROFESSIONAL', 'New professional')}
              closeLabel={t('CLOSE', 'Close')}
            >
              <BusinessServiceProfessionalDetail
                inDialog
                open={openDetail}
                onClose={handleCloseDetail}
                professional={selectedProfessional}
                handleSuccessUpdate={handleSuccessUpdate}
                handleSuccessAddUser={handleSuccessAddUser}
                handleDeleteUser={handleDeleteUser}
              />
            </Dialog>
          )}
        </>
          )}
    </Container>
  )
}

export const BusinessServiceProfessionals = (props) => {
  const businessProfessionalListProps = {
    ...props,
    defaultUserTypesSelected: [8],
    isSearchByUserEmail: true,
    isSearchByUserPhone: true,
    isSearchByUserName: true,
    UIComponent: BusinessServiceProfessionalsUI
  }
  return <UsersListController {...businessProfessionalListProps} />
}
