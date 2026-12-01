import React, { useState, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useLanguage, CampaignDetail as CampaignDetailController } from '../../../../../index'
import { Ellipsis, Info, Trash2 } from '../../Shared/Icon'
import { AlertDialog, ConfirmDialog, InlineNotice, Menu } from '../../Shared/Product'
import { translateApiMessage } from '../../../../../utils/translateApiMessage'
import { CampaignDetailGeneral } from '../CampaignDetailGeneral'
import { CampaignEmail } from '../CampaignEmail'
import { CampaignSMS } from '../CampaignSMS'
import { CampaignWhatsapp } from '../CampaignWhatsapp'
import { CampaignNotification } from '../CampaignNotification'
import { CampaignPopup } from '../CampaignPopup'
import { CampaignWebHook } from '../CampaignWebHook'
import { addQueryToUrl } from '../../../utils'

import './campaign-detail.css'

const CampaignDetailUI = (props) => {
  const {
    isAddMode,
    formState,
    campaignState,
    handleDeleteCampaign,
    contactState
  } = props

  const query = new URLSearchParams(useLocation().search)
  const [, t] = useLanguage()
  const contactError = [contactState?.error].flat(Infinity)
    .map(error => typeof error === 'string' ? error : error?.message)
    .find(message => typeof message === 'string' && message.trim())

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [selectedOption, setSelectedOption] = useState('general')

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const contentOptionList = [
    { key: 'general', name: t('GENERAL', 'General'), enabled: true },
    { key: 'content', name: t('CONTENT', 'Content'), enabled: true }
  ]

  const onClickDeteteCampaign = () => setConfirmOpen(true)

  const handleConfirmDelete = () => {
    setConfirmOpen(false)
    handleDeleteCampaign()
  }

  useEffect(() => {
    if (!formState?.error || formState.loading) return
    setAlertState({
      open: true,
      content: formState?.error
    })
  }, [formState?.error])

  const handleTabClick = (tab, isInitialRender) => {
    if (!contactState?.changes?.contact_type && tab === 'content') {
      setAlertState({
        open: true,
        content: t('REQUIRED_CONTACT_TYPE', 'Contact type is required')
      })
      return
    }
    setSelectedOption(tab)

    if (!isInitialRender) {
      addQueryToUrl({ tab })
    }
  }

  useEffect(() => {
    const tab = query.get('tab')
    if (tab) {
      handleTabClick(tab, true)
    } else {
      handleTabClick(selectedOption)
    }
  }, [])

  return (
    <>
      <div className='odc-campaign-detail'>
        {/* only CampaignPanel mounts this detail; its RecordPanel already names the campaign and opens it as a page,
            so the name and the expand button of the old header (which looked for a #campaignDetail that no longer exists) are gone */}
        {!isAddMode && (
          <div className='odc-campaign-detail-header'>
            <div className='odc-campaign-detail-right'>
              <Menu
                label={t('MORE_ACTIONS', 'More actions')}
                icon={Ellipsis}
                items={[{
                  key: 'delete',
                  label: t('DELETE', 'Delete'),
                  icon: Trash2,
                  tone: 'danger',
                  onSelect: onClickDeteteCampaign
                }]}
              />
            </div>
          </div>
        )}
        {campaignState?.campaign?.status === 'ended' && (
          <div className='odc-campaign-detail-ended'>
            <Info className='odc-icon' aria-hidden='true' />
            <p>{t('CAMPAIGN_ENDED_INFO', 'Information not editable when campaign has ended')}</p>
          </div>
        )}
        <div className='odc-campaign-detail-tabs'>
          {contentOptionList.map(option => (
            option.enabled && (
              <button
                key={option.key}
                type='button'
                className='odc-campaign-detail-tab'
                data-active={selectedOption === option.key ? '' : undefined}
                aria-pressed={selectedOption === option.key}
                onClick={() => handleTabClick(option.key)}
              >
                {option.name}
              </button>
            )
          ))}
        </div>
        {selectedOption === 'general' && <CampaignDetailGeneral {...props} />}
        {selectedOption === 'content' && (
          <div
            className='odc-campaign-detail-content'
            data-disabled={campaignState?.campaign?.status ? '' : undefined}
            aria-busy={contactState?.loading || undefined}
          >
            {contactState?.changes?.contact_type === 'email' && <CampaignEmail {...props} />}
            {contactState?.changes?.contact_type === 'sms' && <CampaignSMS {...props} />}
            {contactState?.changes?.contact_type === 'whatsapp' && <CampaignWhatsapp {...props} />}
            {contactState?.changes?.contact_type === 'notification' && <CampaignNotification {...props} />}
            {contactState?.changes?.contact_type === 'popup' && <CampaignPopup {...props} />}
            {contactState?.changes?.contact_type === 'webhook' && <CampaignWebHook {...props} />}
            {contactState?.error && (
              <InlineNotice tone='danger' role='alert' className='odc-campaign-contact-error'>
                {t('USER_SAVE_ERROR', "We couldn't save the changes. Try again.")}
                {contactError && <> {translateApiMessage(t, contactError)}</>}
              </InlineNotice>
            )}
          </div>
        )}
      </div>
      <AlertDialog
        title={t('CAMPAIGN', 'Campaign')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={closeAlert}
      />
      <ConfirmDialog
        open={confirmOpen}
        title={t('WEB_APPNAME', 'Ordering')}
        confirmLabel={t('ACCEPT', 'Accept')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmOpen(false)}
      >
        {t('QUESTION_DELETE_ITEM', 'Are you sure to delete this _item_?').replace('_item_', t('CAMPAIGN', 'Campaign'))}
      </ConfirmDialog>
    </>
  )
}

export const CampaignDetail = (props) => {
  const campaignDetailProps = {
    ...props,
    UIComponent: CampaignDetailUI
  }
  return <CampaignDetailController {...campaignDetailProps} />
}
