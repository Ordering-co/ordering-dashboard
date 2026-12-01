import React, { useEffect, useRef, useState } from 'react'
import { AlertDialog, Button, ConfirmDialog, IconButton, Menu, Skeleton } from '../../Shared/Product'
import { CalendarDays, Ellipsis, Maximize2, Minimize2 } from '../../Shared/Icon'
import { useLocation } from 'react-router-dom'
import { useLanguage, useSession, UserDetails as UserDetailsController } from '../../../../../index'
import { Personalization, SideBar } from '../../Shared'
import { UserDetailsMenu } from '../UserDetailsMenu'
import { UserProfileForm } from '../UserProfileForm'
import { ProfessionalSchedule } from '../ProfessionalSchedule'
import { ProfessionalBusinessService } from '../ProfessionalBusinessService'
import { UserMetaFields } from '../UserMetaFields'
import { Switch } from '../../../styles'
import { addQueryToUrl } from '../../../utils'

import {
  DetailsHeader,
  UserName,
  ActionSelectorWrapper,
  SideBarWrapper,
  CalendarSyncWrapper,
  RightHeader
} from './styles'
import { useWindowSize } from '../../../hooks/useWindowSize'

export const ProfessionalDetailUI = (props) => {
  const {
    userState,
    occupations,
    setExtraOpen,
    handleSuccessUserUpdate,
    handleDeleteUser,
    handleChangeActiveUser,
    handleGoogleCalendarSync,
    actionStatus
  } = props

  const query = new URLSearchParams(useLocation().search)
  const [adminUserState] = useSession()
  const [, t] = useLanguage()
  const { width } = useWindowSize()
  const [currentMenuSelected, setCurrentMenuSelected] = useState('profile')
  const [extraSelected, setExtraSelected] = useState(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const deleteInFlight = useRef(false)
  const actionsTriggerRef = useRef(null)
  const pendingDelete = useRef(null)
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [isExpand, setIsExpand] = useState(false)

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

  const handleOpenExtra = (index) => {
    if (index) {
      setExtraSelected(index)
      setExtraOpen(true)
    } else {
      setExtraSelected(null)
      setExtraOpen(false)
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
    setExtraSelected(null)
  }, [currentMenuSelected])

  useEffect(() => {
    if (actionStatus.error) {
      setAlertState({
        open: true,
        content: actionStatus.error
      })
    }
  }, [actionStatus.error])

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

        <CalendarSyncWrapper>
          <Button
            variant='primary'
            onClick={handleGoogleCalendarSync}
          >
            <span>{t('CALENDAR_SYNC', 'Calendar sync')}</span>
            <CalendarDays />
          </Button>
        </CalendarSyncWrapper>
        <RightHeader>
          {width > 576 && (
            <IconButton
              icon={isExpand ? Minimize2 : Maximize2}
              label={isExpand ? t('COLLAPSE', 'Collapse') : t('EXPAND', 'Expand')}
              onClick={expandSidebar}
            />
          )}
          {adminUserState.user?.id !== userState.user?.id && (
            <ActionSelectorWrapper>
              <Menu
                icon={Ellipsis}
                label={t('MORE_ACTIONS', 'More actions')}
                triggerProps={{ ref: actionsTriggerRef }}
                items={[
                  { key: 'custom_fields', label: t('CUSTOM_FIELDS', 'Custom fields'), onSelect: () => handleOpenExtra('custom_fields') },
                  ...(adminUserState?.user?.level === 0 ? [{ key: 'delete', label: t('DELETE', 'Delete'), tone: 'danger', onSelect: openDeleteDialog }] : [])
                ]}
              />
            </ActionSelectorWrapper>
          )}
        </RightHeader>
      </DetailsHeader>
      <UserDetailsMenu
        currentMenuSelected={currentMenuSelected}
        handleChangeMenu={handleTabClick}
        isProfessional
      />
      {!userState?.loading && userState?.user && (
        <>
          {currentMenuSelected === 'profile' && (
            <UserProfileForm
              user={userState.user}
              occupations={occupations}
              handleSuccessUpdate={handleSuccessUserUpdate}
              isProfessional
            />
          )}
          {currentMenuSelected === 'schedule' && (
            <ProfessionalSchedule
              user={userState.user}
              handleSuccessUpdate={handleSuccessUserUpdate}
              setExtraOpen={setExtraOpen}
            />
          )}
          {currentMenuSelected === 'business_services' && (
            <ProfessionalBusinessService
              user={userState.user}
              handleSuccessUpdate={handleSuccessUserUpdate}
              setExtraOpen={setExtraOpen}
              extraSelected={extraSelected}
              setExtraSelected={setExtraSelected}
            />
          )}
        </>
      )}
      {extraSelected && (
        <SideBar
          sidebarId='extra_field'
          defaultSideBarWidth={500}
          isBorderShow
          IconTop='30px'
          open={extraSelected}
          onClose={() => handleOpenExtra()}
        >
          <SideBarWrapper>
            {extraSelected === 'custom_fields' && (
              <>
                <h1>{t('CUSTOM_FIELDS', 'Custom fields')}</h1>
                <UserMetaFields
                  userId={userState.user?.id}
                />
              </>
            )}
            {extraSelected === 'personalization' && (
              <>
                <h1>{t('PERSONALIZATION', 'Personalization')}</h1>
                <Personalization />
              </>
            )}
          </SideBarWrapper>
        </SideBar>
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
      <AlertDialog
        title={t('WEB_APPNAME', 'Ordering')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={() => setAlertState({ open: false, content: [] })}
      />
    </>
  )
}

export const ProfessionalDetail = (props) => {
  const userDetailsControlProps = {
    ...props,
    UIComponent: ProfessionalDetailUI
  }

  return (
    <>
      <UserDetailsController {...userDetailsControlProps} />
    </>
  )
}
