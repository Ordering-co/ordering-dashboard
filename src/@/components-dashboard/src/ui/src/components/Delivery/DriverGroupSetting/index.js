import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLanguage, useSession, DriverGroupSetting as DriverGroupSettingController } from '../../../../../index'
import { AlertDialog, ConfirmDialog, InlineNotice, SelectableList } from '../../Shared/Product'
import { canOpenDashboardRoute, getDashboardRoleFlags } from '../../../../../utils/dashboardNavigation'

// redesign the driver's «Driver group» section (a manager uses DriversDirectory/ManagedGroupsSection). Each click saves at once.

const GROUPS_PATH = '/delivery/drivers-groups'
// Where «Create driver group» goes: the list's create form, then back to this driver's section (the list reads `return`)
const createGroupLink = (userId) => `${GROUPS_PATH}?add=1&return=${encodeURIComponent(`/delivery/drivers-list?id=${userId}&tab=driver_group`)}`

const DriverGroupSettingUI = (props) => {
  const {
    userId,
    onCreateGroup,
    includedGroupIds,
    driversGroupsState,
    actionState,
    handleCheckboxClick,
    handleSelectAllDriver,
    reloadGroups
  } = props

  const [, t] = useLanguage()
  const [{ user }] = useSession()
  const [searchText, setSearchText] = useState('')
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [confirm, setConfirm] = useState({ open: false, isSelectAll: true }) // isSelectAll stays while the dialog fades out

  const groups = driversGroupsState?.groups || []
  const failedToLoad = !driversGroupsState?.loading && Boolean(driversGroupsState?.error)
  const loading = Boolean(driversGroupsState?.loading) || (!driversGroupsState?.loaded && !failedToLoad)
  const search = searchText.trim().toLowerCase()
  const catalog = (search ? groups.filter((group) => group?.name?.toLowerCase().includes(search)) : groups)
    .map((group) => ({ id: group.id, name: group.name }))

  useEffect(() => {
    if (!actionState?.error) return
    setAlertState({ open: true, content: actionState.error })
  }, [actionState?.error])

  const closeAlert = () => setAlertState({ open: false, content: [] })
  const acceptConfirm = () => {
    setConfirm({ ...confirm, open: false })
    handleSelectAllDriver && handleSelectAllDriver(confirm.isSelectAll)
  }

  const noGroups = !loading && !failedToLoad && groups.length === 0
  const canCreate = canOpenDashboardRoute(GROUPS_PATH, user?.level) && !getDashboardRoleFlags(user).isReadOnly
  const groupLink = createGroupLink(userId)
  const handleCreateClick = (event) => {
    if (!onCreateGroup || event.defaultPrevented || event.button !== 0 || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    onCreateGroup(groupLink)
  }

  return (
    <>
      {noGroups
        ? (
          <InlineNotice
            tone='info'
            action={canCreate && (
              <Link to={groupLink} onClick={handleCreateClick}>
                {t('DRIVER_GROUP_SETTING_CREATE', 'Create driver group')}
              </Link>
            )}
          >
            {t('DRIVER_GROUP_SETTING_EMPTY', 'This project has no driver groups yet. Create one, then assign this driver to it.')}
          </InlineNotice>
          )
        : (
          <SelectableList
            label={t('DRIVER_GROUP', 'Driver group')}
            items={catalog}
            selectedIds={includedGroupIds}
            onToggle={(id) => handleCheckboxClick(id)}
            locked={Boolean(actionState?.loading)}
            loading={loading}
            loadingLabel={t('LOADING', 'Loading')}
            emptyTitle={t('MANAGED_GROUPS_NO_MATCH', 'No groups match this search')}
            error={failedToLoad}
            errorTitle={t('MANAGED_GROUPS_LOAD_ERROR', "We couldn't load the groups.")}
            retryLabel={t('RETRY', 'Retry')}
            onRetry={() => reloadGroups?.()}
            onSearch={setSearchText}
            searchLabel={t('SEARCH', 'Search')}
            clearSearchLabel={t('CLEAR_SEARCH', 'Clear search')}
            onSelectAll={() => setConfirm({ open: true, isSelectAll: true })}
            selectAllLabel={t('SELECT_ALL', 'Select all')}
            onSelectNone={() => setConfirm({ open: true, isSelectAll: false })}
            selectNoneLabel={t('SELECT_NONE', 'Select none')}
          />
          )}
      <AlertDialog
        open={alertState.open}
        title={t('WEB_APPNAME', 'Ordering')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        onClose={closeAlert}
      />
      <ConfirmDialog
        open={confirm.open}
        tone='primary'
        title={t('DRIVER_GROUP', 'Driver Group')}
        confirmLabel={t('ACCEPT', 'Accept')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={acceptConfirm}
        onCancel={() => setConfirm({ ...confirm, open: false })}
      >
        {confirm.isSelectAll
          ? t('QUESTION_SELECT_ALL', 'Are you sure that you want to select all?')
          : t('QUESTION_SELECT_NONE', 'Are you sure that you want to unselect all?')}
      </ConfirmDialog>
    </>
  )
}

export const DriverGroupSetting = (props) => {
  const driversGroupSettingProps = {
    ...props,
    UIComponent: DriverGroupSettingUI
  }
  return <DriverGroupSettingController {...driversGroupSettingProps} />
}
