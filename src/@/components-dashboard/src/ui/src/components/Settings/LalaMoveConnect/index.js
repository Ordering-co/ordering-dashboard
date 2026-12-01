import React, { useState, useEffect } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useLanguage, ApiKeysList as ApiKeysListController } from '../../../../../index'
import { AlertDialog, Button, Dialog, IconButton, StatusBadge, Tabs } from '../../Shared/Product'
import { ArrowRight, Maximize2, Minimize2 } from '../../Shared/Icon'
import { useWindowSize } from '../../../hooks/useWindowSize'

import {
  ExpandableSheet,
  PanelBody,
  ExpandRow,
  TitleRow,
  Description,
  Paragraph
} from './styles'

const EXPAND_MIN_WIDTH = 576 // the sheet already takes the full width below it (sheet.css)

const LalaMoveConnectUI = (props) => {
  const {
    actionState,
    onClose
  } = props

  const history = useHistory()
  const query = new URLSearchParams(useLocation().search)
  const [, t] = useLanguage()
  const { width } = useWindowSize()

  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [isExpand, setIsExpand] = useState(false)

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

  return (
    <>
      <ExpandableSheet
        open
        onOpenChange={(open) => { if (!open) onClose?.() }}
        title={(
          <TitleRow>
            {t('CONNECT_WITH_LALAMOVE', 'Connect with Lalamove')}
            <StatusBadge family='progress' label={t('NEW', 'New')} />
          </TitleRow>
        )}
        closeLabel={t('CLOSE', 'Close')}
        data-expanded={isExpand ? '' : undefined}
      >
        <PanelBody>
          {width > EXPAND_MIN_WIDTH && (
            <ExpandRow>
              <IconButton
                icon={isExpand ? Minimize2 : Maximize2}
                label={isExpand ? t('COLLAPSE', 'Collapse') : t('EXPAND', 'Expand')}
                onClick={() => setIsExpand(prev => !prev)}
              />
            </ExpandRow>
          )}
          <Description>
            {t('CONNECT_WITH_LALAMOVE_DESCRIPTION', 'If you have already worked with LalaMove or are running your business with LalaMove and Ordering simultaneously, this integration will help you connect both platforms and assign orders through them, making your job easy and automated.')}
          </Description>
          <Button variant='primary' iconEnd={ArrowRight} onClick={() => handleOpenMore()}>
            {t('SETTINGS', 'All settings')}
          </Button>
        </PanelBody>
      </ExpandableSheet>
      <Dialog
        open={settingsOpen}
        onOpenChange={(open) => { if (!open) handleCloseDescription() }}
        size='lg'
        title={t('MORE_INFO', 'More Info')}
        closeLabel={t('CLOSE', 'Close')}
      >
        <Tabs
          label={t('GENERAL', 'General')}
          value='general'
          items={[{ value: 'general', label: t('GENERAL', 'General') }]}
        />
        <Paragraph>
          <h3>{t('REQUIREMENTS', 'Requirements')}</h3>
          <p>
            {t('LALAMOVE_CONNECT_REQUIREMENTS',
              'For this integration to work you need: \n' +
              '1.- LalaMove account. \n' +
              '2.- The advanced logistics module must be active. \n' +
              '3.- Package of Ordering.'
            )}
          </p>
        </Paragraph>
        <Paragraph>
          <h3>{t('ARTICLE', 'Article')}</h3>
          <p>
            {t('LALAMOVE_CONNECT_ARTICLE', 'To connect with LalaMove, you’ll have to use plugins, put in your LalaMove credentials, connect your LalaMove account, and create a driver company inside this dashboard; follow the next article step by step and get this connected in less than 5 minutes.')}
          </p>
          <Button variant='link' onClick={() => handleGoToLink(t('LALAMOVE_CONNECT_ARTICLE_LINK', 'https://docs.ordering.co/docs/products/dashboard/addons/delivery-companies/lalamove/'))}>
            {t('VIEW_ARTICLE', 'View Article')}
          </Button>
        </Paragraph>
        <Paragraph>
          <h3>{t('SUPPORT', 'Support')}</h3>
          <p>
            {t('LALAMOVE_CONNECT_SUPPORT', 'Are you having trouble connecting this?')}
          </p>
          <p>
            <Button variant='link' onClick={() => handleGoToLink(t('LALAMOVE_CONNECT_SUPPORT_LINK', 'https://www.ordering.co/contact/'))}>{t('CONTACT_US', 'Contact us')}</Button>; <span>{t('WE_ARE_HAPPY_TO_HELP', 'we are happy to help.')}</span>
          </p>
        </Paragraph>
        <Paragraph>
          <h3>{t('PRICE_INSTALATION', 'Price and installation time.')}</h3>
          <p>
            <span className='bold'>{t('DOORDASH_CONNECT_PRICE', '$99 monthly')}</span> | {t('DOORDASH_CONNECT_INSTALLATION', 'less than 24 hrs to get it installed in your project.')}
          </p>
        </Paragraph>
        <Paragraph>
          <Button
            onClick={() => handleGoToLink(t('PURCHASE_INTEGRATION_LINK', 'https://www.ordering.co/contact/'))}
          >
            {t('PURCHASE_INTEGRATION', 'Purchase Integration')}
          </Button>
        </Paragraph>
      </Dialog>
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

export const LalaMoveConnect = (props) => {
  const apiKeysProps = {
    ...props,
    UIComponent: LalaMoveConnectUI
  }

  return <ApiKeysListController {...apiKeysProps} />
}
