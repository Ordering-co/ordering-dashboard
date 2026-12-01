import React, { useEffect, useMemo, useState } from 'react'
import { useLanguage } from '../../../../../index'
import { AlertDialog, Skeleton, TextArea, TextField } from '../../Shared/Product'
import { SettingsList } from '../../Settings/SettingsList'
import { PhonePreview, SaveFoot, SetupGate } from '../CampaignEmail/ContactParts'
import '../CampaignEmail/campaign-contact.css'

export const CampaignNotification = (props) => {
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
  const [category, setCategory] = useState()

  const oneSignalList = [
    'onesignal_user_auth',
    'onesignal_orderingapp_id',
    'onesignal_businessapp_id',
    'onesignal_deliveryapp_id',
    'notification_toast'
  ]
  const firebaseKey = 'firebase_service_account'
  const generalList = [...oneSignalList, firebaseKey]

  const isEnableConfig = useMemo(() => {
    const configs = category?.configs
    if (!configs) return undefined
    if (configs.some(config => config.key === firebaseKey && !!config?.value)) return true
    return configs.filter(config => oneSignalList.includes(config.key)).every(config => !!config?.value)
  }, [category])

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

  useEffect(() => {
    if (categoryList?.categories?.length > 0) {
      const selectedCategory = categoryList?.categories.find(item => item.key === 'notification')
      const configs = selectedCategory?.configs.filter(config => generalList.includes(config.key))
      setCategory({ ...selectedCategory, configs })
    }
  }, [categoryList])

  // redesign CA-B2 (decision 4): tell the host whether the push gate is satisfied (boolean, false while loading)
  useEffect(() => {
    if (typeof onConfigStateChange === 'function') onConfigStateChange(!!isEnableConfig)
  }, [isEnableConfig])

  const notificationPreview = <PhonePreview title={contactState?.changes?.contact_data?.title || ''} body={contactState?.changes?.contact_data?.body || ''} />

  // redesign CA-B2 (decision 3): facsimile only, read-only, no gate
  if (previewOnly) return notificationPreview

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
            {notificationPreview}
          </div>
          {!hideActions && <SaveFoot isAddMode={isAddMode} loading={contactState.loading} onSave={handleSaveNotification} />}
        </>
          )
        : (
        <SetupGate
          url='https://docs.ordering.co/docs/products/dashboard/settings/pro/push-notifications/'
          linkText={t('CAMPAIGNS_PUSH_SETUP_HELP', 'To send push notifications, complete the OneSignal settings or add a Firebase service account')}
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
