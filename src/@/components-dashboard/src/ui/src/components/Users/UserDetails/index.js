import React, { useEffect, useRef, useState } from 'react'
import { ConfirmDialog, Dialog, IconButton, Menu, Skeleton } from '../../Shared/Product'
import { Ellipsis, Mail, Maximize2, Minimize2, Phone } from '../../Shared/Icon'
import { useLocation } from 'react-router-dom'
import { UserDetails as UserDetailsController, useLanguage, useSession } from '../../../../../index'
import { UserDetailsMenu } from '../UserDetailsMenu'
import { UserMetaFields } from '../UserMetaFields'
import { UserProfileForm } from '../UserProfileForm'
import { AddressList } from '../../Delivery'
import { OrdersManager } from '../../Orders/OrdersManager'
import { BusinessManagerBusinesses } from '../BusinessManagerBusinesses'
import { SchoolUserStudents } from '../../Schools/SchoolUserStudents'
import { PushTokens } from '../../Shared'
import { Personalization } from '../../Shared/Personalization'
import { addQueryToUrl } from '../../../utils'
import { Switch } from '../../../styles'

import {
  DetailsHeader,
  VerifiedItem,
  UserName,
  PersonalizationWrapper,
  OrdersWrapper,
  ActionSelectorWrapper,
  VerifiedItemsWrapper,
  RightHeader
} from './styles'

export const UserDetailsUI = (props) => {
  const {
    isManagers,
    userState,
    setExtraOpen,
    handleSuccessUserUpdate,
    handleDeleteUser,
    handleChangeActiveUser
  } = props

  const query = new URLSearchParams(useLocation().search)
  const [adminUserState] = useSession()
  const [, t] = useLanguage()
  const [currentMenuSelected, setCurrentMenuSelected] = useState('profile')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const deleteInFlight = useRef(false)
  const actionsTriggerRef = useRef(null)
  const pendingDelete = useRef(null)
  const [isExpand, setIsExpand] = useState(false)
  const [isCustomField, setIsCustomField] = useState(false)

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

  const expandSidebar = () => {
    const element = document.getElementById('user_lateral_bar')
    if (isExpand) element.style.width = '500px'
    else element.style.width = 'var(--app-width, 100vw)'
    setIsExpand(prev => !prev)
  }

  useEffect(() => {
    setExtraOpen(false)
  }, [currentMenuSelected])

  const handleTabClick = (tab, isInitialRender) => {
    setCurrentMenuSelected(tab)
    if (!isInitialRender) {
      addQueryToUrl({ tab })
    }
  }

  useEffect(() => {
    const tab = query.get('tab')
    if (tab) {
      handleTabClick(tab, true)
    } else {
      handleTabClick(currentMenuSelected)
    }
  }, [])

  return (
    <>
      <DetailsHeader>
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
        {isManagers && (
          <>
            <VerifiedItemsWrapper>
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
            </VerifiedItemsWrapper>
            <RightHeader isLoginUser={adminUserState.user?.id === userState.user?.id}>
              <IconButton
                icon={isExpand ? Minimize2 : Maximize2}
                label={isExpand ? t('COLLAPSE', 'Collapse') : t('EXPAND', 'Expand')}
                onClick={expandSidebar}
                className='expand'
              />
              <ActionSelectorWrapper isDelete={adminUserState.user?.id !== userState.user?.id}>
                <Menu
                  icon={Ellipsis}
                  label={t('MORE_ACTIONS', 'More actions')}
                  triggerProps={{ ref: actionsTriggerRef }}
                  items={[
                    { key: 'custom_fields', label: t('CUSTOM_FIELDS', 'Custom fields'), onSelect: () => setIsCustomField(true) },
                    ...(adminUserState.user?.id !== userState.user?.id ? [{ key: 'delete', label: t('DELETE', 'Delete'), tone: 'danger', onSelect: openDeleteDialog }] : [])
                  ]}
                />
              </ActionSelectorWrapper>
            </RightHeader>
          </>
        )}
      </DetailsHeader>
      <UserDetailsMenu
        currentMenuSelected={currentMenuSelected}
        handleChangeMenu={tab => handleTabClick(tab)}
        isBusinessOwner={userState?.user?.level === 2}
        isCallcenterAgent={userState?.user?.level === 9}
      />
      {!userState?.loading && userState?.user && (
        <>
          {currentMenuSelected === 'profile' && (
            <UserProfileForm
              user={userState.user}
              handleSuccessUpdate={handleSuccessUserUpdate}
            />
          )}
          {currentMenuSelected === 'saved_places' && (
            <>
              <div className='odc-uf-saved-places'>
                {/* redesign UF-B5 (decision 6 A): the embedded list owns its form inside this bar; passing `setExtraOpen`
                    would widen the bar to a second, empty column */}
                <AddressList
                  isEmbedded
                  isSeletectedUserAddresses
                  userId={userState.user?.id}
                  addresses={userState.user?.addresses}
                  userState={userState}
                  handleSuccessUpdate={handleSuccessUserUpdate}
                />
              </div>
            </>
          )}
          {currentMenuSelected === 'businesses' && (
            <BusinessManagerBusinesses
              userId={userState?.user?.id}
              typeBusinessPropToFetch={userState?.user?.level === 9 ? 'businesses_agent' : 'businesses'}
            />
          )}
          {currentMenuSelected === 'orders' && (
            <OrdersWrapper>
              <OrdersManager
                isSelectedOrders
                customerId={userState.user?.id}
                handleCustomOrderDetail={setExtraOpen}
              />
            </OrdersWrapper>
          )}
          {currentMenuSelected === 'personalization' && (
            <PersonalizationWrapper>
              <Personalization />
            </PersonalizationWrapper>
          )}
          {currentMenuSelected === 'push_tokens' && (
            <PushTokens
              userId={userState.user?.id}
              pushTokens={userState.user?.push_tokens || []}
            />
          )}
          {currentMenuSelected === 'school_students' && (
            <SchoolUserStudents userId={userState.user?.id} />
          )}
        </>
      )}
      {isCustomField && (
        <Dialog
          size='lg'
          scrimDismissible={false}
          closeLabel={t('CLOSE', 'Close')}
          title={t('CUSTOM_FIELDS', 'Custom fields')}
          open={isCustomField}
          onOpenChange={next => { if (!next) setIsCustomField(false) }}
        >
          <UserMetaFields
            userId={userState.user?.id}
          />
        </Dialog>
      )}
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
    </>
  )
}

export const UserDetails = (props) => {
  const userDetailsControlProps = {
    ...props,
    UIComponent: UserDetailsUI
  }

  return (
    <>
      <UserDetailsController {...userDetailsControlProps} />
    </>
  )
}
