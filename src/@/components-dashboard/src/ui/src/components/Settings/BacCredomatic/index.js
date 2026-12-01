import React, { useState, useEffect } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useLanguage, ApiKeysList as ApiKeysListController } from '../../../../../index'
import { AlertDialog, Button, Dialog, Sheet } from '../../Shared/Product'
import { ArrowRight } from '../../Shared/Icon'

import { Description, Paragraph } from './styles'

const BacCredomaticUI = (props) => {
  const {
    actionState,
    onClose
  } = props

  const history = useHistory()
  const location = useLocation()
  const query = new URLSearchParams(location.search)
  const [, t] = useLanguage()

  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [settingsOpen, setSettingsOpen] = useState(false)

  const handleGoToLink = (link) => {
    window.open(link, '_blank', 'noopener,noreferrer')
  }

  useEffect(() => {
    if (!actionState?.error) return
    setAlertState({
      open: true,
      content: actionState?.error
    })
  }, [actionState?.error])

  const handleOpenMore = (isInitialRender) => {
    setSettingsOpen(true)
    if (!isInitialRender) {
      const id = query.get('id')
      history.replace(`${location.pathname}?id=${id}&more=settings`)
    }
  }

  const handleCloseDescription = () => {
    setSettingsOpen(false)
    const id = query.get('id')
    history.replace(`${location.pathname}?id=${id}`)
  }

  useEffect(() => {
    const more = query.get('more')
    if (more === 'settings') {
      handleOpenMore(true)
    }
  }, [])

  const closeAlert = () => setAlertState({ open: false, content: [] })

  return (
    <>
      <Sheet
        open
        title={t('BAC_CREDOMATIC', 'BAC Credomatic')}
        closeLabel={t('CLOSE', 'Close')}
        onOpenChange={(open) => { if (!open) onClose?.() }}
      >
        <Description>
          {t('CONNECT_WITH_BAC_CREDOMATIC_DESCRIPTION', 'BAC Credomatic is a financial group in Central America, with operations in Guatemala, El Salvador, Honduras, Nicaragua, Costa Rica , Panama, Grand Cayman, The Bahamas, and the United States.')}
        </Description>
        <Button variant='primary' iconEnd={ArrowRight} onClick={() => handleOpenMore()}>
          {t('SETTINGS', 'All settings')}
        </Button>
      </Sheet>
      <Dialog
        open={settingsOpen}
        title={t('MORE_INFO', 'More Info')}
        closeLabel={t('CLOSE', 'Close')}
        onOpenChange={(open) => { if (!open) handleCloseDescription() }}
      >
        <Paragraph>
          <h3>{t('SUPPORT', 'Support')}</h3>
          <p>
            {t('BAC_CREDOMATIC_CONNECT_SUPPORT', 'Are you having trouble connecting this')}
          </p>
          <p>
            <Button variant='link' onClick={() => handleGoToLink(t('BAC_CREDOMATIC_CONNECT_SUPPORT_LINK', 'https://www.ordering.co/contact/'))}>{t('CONTACT_US', 'Contact us')}</Button>; <span>{t('WE_ARE_HAPPY_TO_HELP', 'we are happy to help.')}</span>
          </p>
        </Paragraph>
      </Dialog>
      <AlertDialog
        title={t('WEB_APPNAME', 'Ordering')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={closeAlert}
      />
    </>
  )
}

export const BacCredomatic = (props) => {
  const apiKeysProps = {
    ...props,
    UIComponent: BacCredomaticUI
  }

  return <ApiKeysListController {...apiKeysProps} />
}
