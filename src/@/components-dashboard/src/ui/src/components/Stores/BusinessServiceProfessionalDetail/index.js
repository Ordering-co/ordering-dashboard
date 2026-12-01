import React, { useState, useEffect } from 'react'
import { useLanguage } from '../../../../../index'
import { useWindowSize } from '../../../hooks/useWindowSize'
import { useForm } from 'react-hook-form'
import { UserProfileForm } from '../../Users/UserProfileForm'
import { AlertDialog, ConfirmDialog, IconButton, Menu } from '../../Shared/Product'
import { Ellipsis, Trash2, X } from '../../Shared/Icon'
import { ProfessionalAddForm } from '../../Users/ProfessionalAddForm'

import {
  Container,
  Header,
  ActionBlock,
  DialogActions
} from './styles'

export const BusinessServiceProfessionalDetail = (props) => {
  const {
    inDialog,
    open,
    onClose,
    professional,
    handleSuccessUpdate,
    handleSuccessAddUser,
    handleDeleteUser
  } = props

  const [, t] = useLanguage()
  const { width } = useWindowSize()
  const formMethods = useForm()

  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })

  const actionSidebar = (value) => {
    if (!value) {
      props.onClose()
    }
    setIsMenuOpen(value)
    document.getElementById('business_service').style.width = value
      ? width > 1000 ? 'var(--od-x-professional-panel)' : '100%'
      : '0'
  }

  const onDeleteCustomer = async () => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_USER', 'Are you sure that you want to delete this user?'),
      handleOnAccept: async () => {
        setConfirm({ ...confirm, open: false })
        await handleDeleteUser(professional?.id)
        onClose && onClose()
      }
    })
  }

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  useEffect(() => {
    if (isMenuOpen) {
      if (width < 1000) {
        document.getElementById('business_service').style.width = '100%'
      } else {
        document.getElementById('business_service').style.width = 'var(--od-x-professional-panel)'
      }
    }
  }, [width])

  useEffect(() => {
    if (!open) return
    actionSidebar(true)
  }, [open])

  useEffect(() => {
    if (Object.keys(formMethods.errors).length > 0) {
      setAlertState({
        open: true,
        content: Object.values(formMethods.errors).map(error => error.message)
      })
    }
  }, [formMethods.errors])

  const actionsMenu = (
    <Menu
      icon={Ellipsis}
      label={t('MORE_ACTIONS', 'More actions')}
      items={[{ key: 'delete', label: t('DELETE', 'Delete'), icon: Trash2, tone: 'danger', onSelect: () => onDeleteCustomer() }]}
    />
  )

  return (
    <>
      <Container id='business_service' noPadding={!professional} inDialog={inDialog}>
        {professional && (inDialog
          ? <DialogActions>{actionsMenu}</DialogActions>
          : (
            <Header>
              <h1>{professional?.name}</h1>
              <ActionBlock>
                {actionsMenu}
                <IconButton
                  icon={X}
                  label={t('CLOSE', 'Close')}
                  onClick={() => onClose()}
                />
              </ActionBlock>
            </Header>
            ))}
        {professional
          ? (
          <UserProfileForm
            user={professional}
            handleSuccessUpdate={handleSuccessUpdate}
            isProfessional
            isService
          />
            )
          : (
          <ProfessionalAddForm
            handleSuccessAdd={handleSuccessAddUser}
            onClose={() => onClose()}
            isService={!inDialog}
            showTitle={!inDialog}
          />
            )}
      </Container>
      <AlertDialog
        title={t('PROFESSIONAL', 'Professional')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={() => closeAlert()}
      />
      <ConfirmDialog
        open={confirm.open}
        title={t('WEB_APPNAME', 'Ordering')}
        confirmLabel={t('ACCEPT', 'Accept')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={confirm.handleOnAccept}
        onCancel={() => setConfirm({ ...confirm, open: false })}
      >
        {confirm.content}
      </ConfirmDialog>
    </>
  )
}
