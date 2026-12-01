import React, { useState, useEffect, useId } from 'react'
import { useLanguage } from '../../../../../index'
import { useTheme } from 'styled-components'
import { AlertDialog, Button, TextArea, TextField } from '../../Shared/Product'
import './campaign-whatsapp.css'

export const CampaignWhatsapp = (props) => {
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
  const fieldId = useId() // redesign CA-R2 (P7): ties each visible label to its field
  const theme = useTheme()

  const [alertState, setAlertState] = useState({ open: false, content: [] })

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const handleSaveWhatsApp = () => {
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

  const whatsappPreview = (
    <div className='odc-whatsapp-phone'>
      <div className='odc-whatsapp-header' style={{ backgroundImage: `url(${theme.images.general.whatsappHeader})` }} />
      <div className='odc-whatsapp-chat'>
        <div className='odc-whatsapp-bubble'>
          <h2>{contactState?.changes?.contact_data?.title || ''}</h2>
          <p>{contactState?.changes?.contact_data?.body || ''}</p>
        </div>
      </div>
    </div>
  )

  // redesign CA-B2 (decision 3): facsimile only, read-only
  if (previewOnly) return whatsappPreview

  // the controller reads `e.target.name` / `e.target.value`: same shape as the other contact editors
  const handleField = (name) => (value) => handleChangeData({ target: { name, value } })

  return (
    <>
      <div className='odc-whatsapp-form'>
        <TextField
          name='title'
          id={`${fieldId}-title`}
          label={t('TITLE', 'Title')}
          placeholder={t('TITLE', 'Title')}
          defaultValue={contactState?.changes?.contact_data?.title || ''}
          onChange={handleField('title')}
        />
        <TextArea
          name='body'
          id={`${fieldId}-body`}
          label={t('MESSAGES', 'Messages')}
          placeholder={t('WRITE_MESSAGE', 'Write a message')}
          defaultValue={contactState?.changes?.contact_data?.body || ''}
          onChange={handleField('body')}
        />
        {whatsappPreview}
      </div>
      {!hideActions && (
        <>
          <div className='odc-whatsapp-actions'>
            <Button
              variant='primary'
              onClick={() => handleSaveWhatsApp()}
              disabled={contactState.loading}
            >
              {isAddMode ? t('ADD', 'Add') : t('SAVE', 'Save')}
            </Button>
          </div>
          <AlertDialog
            open={alertState.open}
            title={t('CAMPAIGN', 'Campaign')}
            content={alertState.content}
            closeLabel={t('CLOSE', 'Close')}
            confirmLabel={t('ACCEPT', 'Accept')}
            onClose={() => closeAlert()}
          />
        </>
      )}
    </>
  )
}
