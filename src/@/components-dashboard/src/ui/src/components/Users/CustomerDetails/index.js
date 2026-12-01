import React, { useEffect, useState, useRef } from 'react'
import { ConfirmDialog, IconButton, Menu, Skeleton } from '../../Shared/Product'
import { ChevronRight, Ellipsis, Mail, Maximize2, Minimize2, Phone, UserRound } from '../../Shared/Icon'
import { useLocation } from 'react-router-dom'
import {
  UserDetails as UserDetailsController,
  useLanguage,
  useUtils
} from '../../../../../index'
import { UserDetails } from '../UserDetails'
import { CustomerCashWallet } from '../CustomerCashWallet'
import { UserMetaFields } from '../UserMetaFields'
import { SideBar } from '../../Shared'
import { Switch } from '../../../styles'
import { addQueryToUrl, removeQueryToUrl } from '../../../utils'

import {
  DetailsContainer,
  HeaderContainer,
  LeftHeader,
  ActionSelectorWrapper,
  VerifiedItem,
  PhotoWrapper,
  MenusContainer,
  OptionMenu,
  UserDetailsWrapper,
  UserName,
  RightHeader,
  UserMetaFieldsWrapper
} from './styles'
import { CustomerPointsWallet } from '../CustomerPointsWallet'
import { useWindowSize } from '../../../hooks/useWindowSize'

const CustomerDetailsUI = (props) => {
  const {
    userState,
    handleDeleteUser,
    handleParentSidebarMove,
    handleChangeActiveUser,
    setSideBarWidth,
    userId
  } = props

  const query = new URLSearchParams(useLocation().search)
  const [, t] = useLanguage()
  const [{ optimizeImage }] = useUtils()
  const { width } = useWindowSize()
  const firstRender = useRef(true)
  const [showOption, setShowOption] = useState(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const deleteInFlight = useRef(false)
  const actionsTriggerRef = useRef(null)
  const pendingDelete = useRef(null)
  const [isOpenMenu, setIsOpenMenu] = useState(false)
  const [menuMoveDistance, setMenuMoveDistance] = useState(0)
  const [isExpand, setIsExpand] = useState(false)

  const customerMenus = [
    { key: 'user_details', value: t('USER_DETAILS', 'User details'), enabled: true },
    { key: 'businesses_opened', value: t('BUSINESSES_OPENED', 'Businesses opened'), enabled: false },
    { key: 'products_opened', value: t('PRODUCTS_OPENED', 'Products opened'), enabled: false },
    { key: 'cash_wallet', value: t('CASH_WALLET_NAME', 'Cash wallet'), enabled: true },
    { key: 'points_wallet', value: t('POINTS_WALLET', 'Points wallet'), enabled: true }
  ]

  const openDeleteDialog = () => {
    if (deleteInFlight.current) return
    pendingDelete.current = handleDeleteUser
    // The menu item disappears when selected, so the dialog should restore the menu trigger.
    actionsTriggerRef.current?.focus()
    setDeleteOpen(true)
  }

  const closeDeleteDialog = () => {
    if (deleteInFlight.current) return
    pendingDelete.current = null
    setDeleteOpen(false)
  }

  const confirmDelete = async () => {
    const deleteUser = pendingDelete.current
    if (!deleteUser || deleteInFlight.current) return
    deleteInFlight.current = true
    setDeleteBusy(true)
    try {
      await deleteUser()
    } finally {
      deleteInFlight.current = false
      setDeleteBusy(false)
      closeDeleteDialog()
    }
  }

  const handleClickMenu = (key, isInitialRender) => {
    setShowOption(key)
    setSideBarWidth(isExpand ? width : 1000)
    handleParentSidebarMove(isExpand ? width / 2 : 500)
    setIsOpenMenu(true)
    if (!isInitialRender) {
      addQueryToUrl({ section: key })
    }
    firstRender.current = false
  }

  const handleCloseMenu = () => {
    setSideBarWidth(isExpand ? width : 500)
    handleParentSidebarMove(0)
    setShowOption(null)
    setIsOpenMenu(false)
    setMenuMoveDistance(0)
    removeQueryToUrl(['section', 'tab'])
  }

  const expandSidebar = () => {
    const element = document.getElementById('customer_details')
    if (isExpand) element.style.width = '500px'
    else element.style.width = 'var(--app-width, 100vw)'
    setIsExpand(prev => !prev)
  }

  useEffect(() => {
    if (firstRender.current) return
    handleParentSidebarMove(0)
    setIsOpenMenu(false)
    setShowOption(null)
    setSideBarWidth(500)
    removeQueryToUrl(['section', 'tab'])
  }, [userId])

  useEffect(() => {
    if (userState.loading) return
    const section = query.get('section')
    if (section) {
      handleClickMenu(section, true)
    }
  }, [userState.loading])

  return (
    <>
      <DetailsContainer>
        <HeaderContainer>
          <LeftHeader>
            <UserName>
              {userState?.loading
                ? (
                <Skeleton size='calc(6 * var(--od-space-6))' />
                  )
                : (
                <span className='customer-name'>{userState.user?.name} {userState.user?.lastname}</span>
                  )}
              {userState?.loading
                ? (
                <Skeleton size='calc(2 * var(--od-space-6))' />
                  )
                : (
                <>
                  {handleChangeActiveUser && (
                    <Switch
                      defaultChecked={userState?.user?.enabled || false}
                      onChange={enabled => handleChangeActiveUser({ ...userState?.user, enabled })}
                    />
                  )}
                </>
                  )}
            </UserName>
            {!!userState.user?.phone_verified && (
              <VerifiedItem>
                <Phone />
                {t('VERIFIED', 'Verified')}
              </VerifiedItem>
            )}

            {!!userState.user?.email_verified && (
              <VerifiedItem>
                <Mail />
                {t('VERIFIED', 'Verified')}
              </VerifiedItem>
            )}
          </LeftHeader>
          <RightHeader>
            {width > 576 && !isOpenMenu && (
              <IconButton
                icon={isExpand ? Minimize2 : Maximize2}
                label={isExpand ? t('COLLAPSE', 'Collapse') : t('EXPAND', 'Expand')}
                onClick={() => expandSidebar()}
              />
            )}
            <ActionSelectorWrapper>
              <Menu
                icon={Ellipsis}
                label={t('MORE_ACTIONS', 'More actions')}
                triggerProps={{ ref: actionsTriggerRef }}
                items={[
                  { key: 'custom_fields', label: t('CUSTOM_FIELDS', 'Custom fields'), onSelect: () => handleClickMenu('metafields') },
                  { key: 'delete', label: t('DELETE', 'Delete'), tone: 'danger', onSelect: openDeleteDialog }
                ]}
              />
            </ActionSelectorWrapper>
          </RightHeader>
        </HeaderContainer>

        <PhotoWrapper>
          {userState.loading
            ? (
            <Skeleton />
              )
            : (
                userState.user?.photo
                  ? (
              <img src={optimizeImage(userState.user?.photo, 'w_220,c_limit')} alt='' />
                    )
                  : (
              <UserRound />
                    )
              )}
        </PhotoWrapper>

        <MenusContainer isLoading={userState.loading}>
          {customerMenus.filter((option) => (option.enabled)).map(option => (
            <OptionMenu
              key={option.key}
              as='button'
              type='button'
              aria-pressed={showOption === option.key}
              active={showOption === option.key}
              onClick={() => handleClickMenu(option.key)}
            >
              <span>{option.value}</span>
              <ChevronRight />
            </OptionMenu>
          ))}
        </MenusContainer>
      </DetailsContainer>
      <ConfirmDialog
        open={deleteOpen}
        tone='danger'
        busy={deleteBusy}
        size='lg'
        title={t('WEB_APPNAME', 'Ordering')}
        closeLabel={t('CLOSE', 'Close')}
        cancelLabel={t('CANCEL', 'Cancel')}
        confirmLabel={t('ACCEPT', 'Accept')}
        scrimDismissible={false}
        returnFocus={actionsTriggerRef}
        preferReturnFocus
        onCancel={closeDeleteDialog}
        onConfirm={confirmDelete}
      >
        {t('QUESTION_DELETE_USER', 'Are you sure that you want to delete this user?')}
      </ConfirmDialog>

      {isOpenMenu && (
        <SideBar
          open={isOpenMenu}
          onClose={() => handleCloseMenu()}
          isBorderShow
          defaultSideBarWidth={isExpand ? width / 2 : 500 + menuMoveDistance}
          moveDistance={menuMoveDistance}
        >
          {showOption === 'user_details' && (
            <UserDetailsWrapper>
              <UserDetails
                userId={props.userId}
                user={userState.user}
                setExtraOpen={isOpen => setMenuMoveDistance(isOpen ? 500 : 0)}
              />
            </UserDetailsWrapper>
          )}
          {showOption === 'cash_wallet' && (
            <CustomerCashWallet
              userId={userState.user?.id}
            />
          )}
          {showOption === 'points_wallet' && (
            <CustomerPointsWallet
              userId={userState.user?.id}
              user={userState.user}
            />
          )}
          {showOption === 'metafields' && (
            <UserMetaFieldsWrapper>
              <h3>{t('CUSTOM_FIELDS', 'Custom fields')}</h3>
              <UserMetaFields
                userId={userState.user?.id}
              />
            </UserMetaFieldsWrapper>
          )}
        </SideBar>
      )}
    </>
  )
}

export const CustomerDetails = (props) => {
  const customerDetailsProps = {
    ...props,
    UIComponent: CustomerDetailsUI
  }

  return (
    <>
      <UserDetailsController {...customerDetailsProps} />
    </>
  )
}
