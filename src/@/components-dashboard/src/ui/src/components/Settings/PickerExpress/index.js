import React, { useState, useEffect } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useLanguage, ApiKeysList as ApiKeysListController } from '../../../../../index'
import { AlertDialog, Button, Dialog, Sheet, Status } from '../../Shared/Product'
import { ArrowRight } from '../../Shared/Icon'

import { Description, Paragraph } from './styles'

const PickerExpressUI = (props) => {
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
        title={t('CONNECT_WITH_PICKER_EXPRESS', 'Connect with Picker Express')}
        closeLabel={t('CLOSE', 'Close')}
        onOpenChange={(open) => { if (!open) onClose?.() }}
      >
        <Status family='progress' label={t('NEW', 'New')} />
        <Description>
          {t('CONNECT_WITH_PICKER_EXPRESS_DESCRIPTION', 'If you have already worked with Pickerexpress or are running your business with Pickerexpress and Ordering simultaneously, this integration will help you connect both platforms and assign orders through them, making your job easy and automated.')}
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
        footer={(
          <Button
            variant='primary'
            onClick={() => handleGoToLink(t('PURCHASE_INTEGRATION_LINK', 'https://www.ordering.co/contact/'))}
          >
            {t('PURCHASE_INTEGRATION', 'Purchase Integration')}
          </Button>
        )}
      >
        <Paragraph>
          <h3>{t('REQUIREMENTS', 'Requirements')}</h3>
          <p>
            {t('PICKER_EXPRESS_CONNECT_REQUIREMENTS',
              'For this integration to work you need: \n' +
              '1.- Picker Express account. \n' +
              '2.- The advanced logistics module must be active. \n' +
              '3.- Package of Ordering.'
            )}
          </p>
        </Paragraph>
        <Paragraph>
          <h3>{t('ARTICLE', 'Article')}</h3>
          <p>
            {t('PICKER_EXPRESS_CONNECT_ARTICLE', 'To connect with Picker Express, you’ll have to use plugins, put in your Picker Express credentials, connect your Picker Express account, and create a driver company inside this dashboard; follow the next article step by step and get this connected in less than 5 minutes.')}
          </p>
          <Button variant='link' onClick={() => handleGoToLink(t('PICKER_EXPRESS_CONNECT_ARTICLE_LINK', 'https://docs.ordering.co/docs/products/dashboard/addons/delivery-companies/pickerexpress/'))}>
            {t('VIEW_ARTICLE', 'View Article')}
          </Button>
        </Paragraph>
        <Paragraph>
          <h3>{t('SUPPORT', 'Support')}</h3>
          <p>
            {t('PICKER_EXPRESS_CONNECT_SUPPORT', 'Are you having trouble connecting this?')}
          </p>
          <p>
            <Button variant='link' onClick={() => handleGoToLink(t('PICKER_EXPRESS_CONNECT_SUPPORT_LINK', 'https://www.ordering.co/contact/'))}>{t('CONTACT_US', 'Contact us')}</Button>; <span>{t('WE_ARE_HAPPY_TO_HELP', 'we are happy to help.')}</span>
          </p>
        </Paragraph>
        <Paragraph>
          <h3>{t('PRICE_INSTALATION', 'Price and installation time.')}</h3>
          <p>
            <span className='bold'>{t('PICKER_EXPRESS_CONNECT_PRICE', '$99 monthly')}</span> | {t('PICKER_EXPRESS_CONNECT_INSTALLATION', 'less than 24 hrs to get it installed in your project.')}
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

export const PickerExpress = (props) => {
  const apiKeysProps = {
    ...props,
    UIComponent: PickerExpressUI
  }

  return <ApiKeysListController {...apiKeysProps} />
}
