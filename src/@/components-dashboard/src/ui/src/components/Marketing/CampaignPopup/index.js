import React, { useState, useEffect } from 'react'
import { useLanguage } from '../../../../../index'
import { AlertDialog, TextArea, TextField } from '../../Shared/Product'
import { PopupPreview, SaveFoot } from '../CampaignEmail/ContactParts'
import '../CampaignEmail/campaign-contact.css'

export const CampaignPopup = (props) => {
  const {
    isAddMode,
    contactState,
    handleChangeData,
    handleUpdateContact,
    handleAddCampaign,
    formState,
    // redesign CA-B2 (decision 3|4): opt-in props, all default off
    hideActions = false,
    previewOnly = false,
    onConfigStateChange
  } = props

  const [, t] = useLanguage()

  const [alertState, setAlertState] = useState({ open: false, content: [] })

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const handleSaveNotification = () => {
    if (!contactState?.changes?.contact_data?.title) {
      setAlertState({
        open: true,
        content: t('VALIDATION_ERROR_REQUIRED', 'Title is required').replace('_attribute_', t('TITLE', 'Title'))
      })
      return
    }
    if (!contactState?.changes?.contact_data?.body) {
      setAlertState({
        open: true,
        content: t('VALIDATION_ERROR_REQUIRED', 'Body is required').replace('_attribute_', t('BODY', 'Body'))
      })
      return
    }

    if (isAddMode) {
      if (formState?.changes?.conditions?.length > 0) {
        for (const item of formState?.changes?.conditions) {
          if (item?.date_condition === '=' || item?.date_condition === '>') {
            setAlertState({
              open: true,
              content: t('REQUIRED_BEFORE_OR_RANGE_OPTION_WHEN_FIXED', 'when audience type is Fixed, date condition is required Before or Date range option')
            })
            return
          }
          if (item?.condition === '=') {
            setAlertState({
              open: true,
              content: t('REQUIRED_MORE_OR_LESS_OPTION_WHEN_FIXED', 'when audience type is Fixed, order condition is required More or Less option')
            })
            return
          }
        }
      }
      handleAddCampaign()
    } else {
      handleUpdateContact()
    }
  }

  // redesign CA-B2 (decision 4): no config gate in this channel, always configured
  useEffect(() => {
    if (typeof onConfigStateChange === 'function') onConfigStateChange(true)
  }, [])

  const popupPreview = <PopupPreview title={contactState?.changes?.contact_data?.title || ''} body={contactState?.changes?.contact_data?.body || ''} />

  // redesign CA-B2 (decision 3): facsimile only, read-only
  if (previewOnly) return popupPreview

  return (
    <>
      <div className='odc-ccontact'>
        <TextField
          label={t('TITLE', 'Title')}
          name='title'
          placeholder={t('TITLE', 'Title')}
          defaultValue={contactState?.changes?.contact_data?.title || ''}
          onChange={value => handleChangeData({ target: { name: 'title', value } })}
        />
        <TextArea
          label={t('MESSAGES', 'Messages')}
          name='body'
          placeholder={t('WRITE_MESSAGE', 'Write a message')}
          defaultValue={contactState?.changes?.contact_data?.body || ''}
          onChange={value => handleChangeData({ target: { name: 'body', value } })}
        />
        {popupPreview}
      </div>
      {!hideActions && (
        <>
          <SaveFoot isAddMode={isAddMode} loading={contactState.loading} onSave={handleSaveNotification} />
          <AlertDialog
            title={t('CAMPAIGN', 'Campaign')}
            content={alertState.content}
            confirmLabel={t('ACCEPT', 'Accept')}
            closeLabel={t('CLOSE', 'Close')}
            open={alertState.open}
            onClose={closeAlert}
          />
        </>
      )}
    </>
  )
}
