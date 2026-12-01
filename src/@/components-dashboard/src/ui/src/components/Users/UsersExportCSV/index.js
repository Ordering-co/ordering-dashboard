import React, { useState, useEffect } from 'react'
import { AlertDialog, Button } from '../../Shared/Product'
import { Download as DownloadIcon } from '../../Shared/Icon'
import { useLanguage, UsersExportCSV as UsersExportCSVController } from '../../../../../index'
import { SpinnerLoader } from '../../Shared'
import {
  ExportContainer
} from './styles'

const UsersExportCSVUI = (props) => {
  const {
    actionStatus,
    getCSV,
    disabled
  } = props
  const [, t] = useLanguage()
  const [popoverOpen, setPopoverOpen] = useState(false)
  const [alertState, setAlertState] = useState({ open: false, content: [] })

  // const handleExportAll = () => {
  //   setPopoverOpen(false)
  //   getCSV(false)
  // }

  // const handleExportFiltered = () => {
  //   setPopoverOpen(false)
  //   getCSV(true)
  // }

  const closePopover = () => {
    setPopoverOpen(false)
  }

  const handleCSV = () => {
    getCSV(true)
  }

  useEffect(() => {
    if (!popoverOpen) return
    document.addEventListener('click', closePopover)
    return () => document.removeEventListener('click', closePopover)
  }, [popoverOpen])

  useEffect(() => {
    if (!actionStatus.result) return
    setAlertState({
      open: true,
      content: actionStatus.result
    })
  }, [actionStatus.result])

  return (
    <>
      <ExportContainer>
        <Button
          variant='secondary'
          disabled={actionStatus.loading || disabled}
          onClick={() => handleCSV()}
        >
          {t('CSV', 'CSV')}
          <DownloadIcon />
        </Button>
        {/* {popoverOpen && (
          <PopoverContainer>
            <Item onClick={() => handleExportAll()}>
              {t('EXPROT_ALL', 'Export all')}
            </Item>
            <Item onClick={() => handleExportFiltered()}>
              {t('EXPROT_FILTERED', 'Export filtered')}
            </Item>
          </PopoverContainer>
        )} */}

        {actionStatus.loading && (
          <SpinnerLoader primary />
        )}
      </ExportContainer>
      <AlertDialog
        title={t('PROFILE', 'Profile')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={() => setAlertState({ open: false, content: [] })}
      />
    </>
  )
}

export const UsersExportCSV = (props) => {
  const ExportCSVControlProps = {
    ...props,
    UIComponent: UsersExportCSVUI
  }
  return <UsersExportCSVController {...ExportCSVControlProps} />
}
