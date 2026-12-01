import React, { useState, useMemo, useEffect } from 'react'
import { useLanguage } from '../../../../../index'
import { AlertDialog, Skeleton, TextArea, TextField } from '../../Shared/Product'
import { SettingsList } from '../../Settings/SettingsList'
import { PhonePreview, SaveFoot, SetupGate } from '../CampaignEmail/ContactParts'
import '../CampaignEmail/campaign-contact.css'

export const CampaignSMS = (props) => {
  const {
    isAddMode,
    contactState,
    handleChangeData,
    handleUpdateContact,
    handleAddCampaign,
    formState,
    categoryList,
    // redesign CA-B2 (decision 3|4): opt-in props, all default off
    hideActions = false,
    previewOnly = false,
    onConfigStateChange
  } = props

  const [, t] = useLanguage()
  const [alertState, setAlertState] = useState({ open: false, content: [] })

  const category = categoryList?.categories.find(item => item.key === 'twilio')

  const isEnableConfig = useMemo(() => {
    return category?.configs?.every(config => !!config?.value)
  }, [category])

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const handleSaveSms = () => {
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

  // redesign CA-B2 (decision 4): tell the host whether the Twilio gate is satisfied (boolean, false while loading)
  useEffect(() => {
    if (typeof onConfigStateChange === 'function') onConfigStateChange(!!isEnableConfig)
  }, [isEnableConfig])

  const smsPreview = <PhonePreview title={contactState?.changes?.contact_data?.title || ''} body={contactState?.changes?.contact_data?.body || ''} />

  // redesign CA-B2 (decision 3): facsimile only, read-only, no gate
  if (previewOnly) return smsPreview

  return (
    <>
      {isEnableConfig
        ? (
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
            {smsPreview}
          </div>
          {!hideActions && <SaveFoot isAddMode={isAddMode} loading={contactState.loading} onSave={handleSaveSms} />}
        </>
          )
        : (
        <SetupGate
          url='https://docs.ordering.co/docs/products/dashboard/settings/pro/social-login-options/twilio-otp/'
          linkText={t('TWILIO_SETTINGS_LINK_DESC', 'You need to complete Twilio configuration first')}
        >
          {categoryList?.loading && (
            <div className='odc-ccontact-skeletons' role='status' aria-busy='true'>
              <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
              {[...Array(5).keys()].map(i => (
                <Skeleton key={i} block='var(--od-x-control-height)' />
              ))}
            </div>
          )}
          {!categoryList?.loading && category && (
            <SettingsList
              {...props}
              category={category}
              isRemoveGeneralTitle
            />
          )}
        </SetupGate>
          )}
      {!hideActions && (
        <AlertDialog
          title={t('CAMPAIGN', 'Campaign')}
          content={alertState.content}
          confirmLabel={t('ACCEPT', 'Accept')}
          closeLabel={t('CLOSE', 'Close')}
          open={alertState.open}
          onClose={closeAlert}
        />
      )}
    </>
  )
}
