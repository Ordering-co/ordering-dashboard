import React, { useState, useEffect } from 'react'
import { AlertDialog, Button } from '../../Shared/Product'
import { useLanguage } from '../../../../../index'
import { ConfirmAdmin } from '../../Shared'

export const UsersDeleteButton = (props) => {
  const {
    selectedUsers,
    deleteUsersActionState,
    handleDeleteSeveralUsers,
    disabled
  } = props
  const [, t] = useLanguage()

  const [confirmAdmin, setConfirmAdmin] = useState({ open: false, handleOnConfirm: null })
  const [alertState, setAlertState] = useState({ open: false, content: [] })

  const handleModalOpen = () => {
    setConfirmAdmin({
      open: true,
      handleOnConfirm: (token) => {
        setConfirmAdmin({ ...confirmAdmin, open: false })
        handleDeleteSeveralUsers(token)
      }
    })
  }

  useEffect(() => {
    if (!deleteUsersActionState.loading && deleteUsersActionState.error) {
      setAlertState({
        open: true,
        content: deleteUsersActionState.error || [t('ERROR')]
      })
    }
  }, [deleteUsersActionState])

  return (
    <>
      <Button
        variant='secondary'
        disabled={!selectedUsers.length || deleteUsersActionState.loading || disabled}
        onClick={() => handleModalOpen()}
      >
        {t('DELETE', 'Delete')}
      </Button>
      <ConfirmAdmin
        open={confirmAdmin.open}
        action='users_delete'
        onClose={() => setConfirmAdmin({ ...confirmAdmin, open: false })}
        onConfirm={confirmAdmin.handleOnConfirm}
      />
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
