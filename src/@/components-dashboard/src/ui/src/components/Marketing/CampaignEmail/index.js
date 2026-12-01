import React, { useState, useEffect, useMemo, useId } from 'react'
import { useLanguage } from '../../../../../index'
import { AlertDialog, Button, TextField } from '../../Shared/Product'
import { RichHtmlEditor } from '../../Shared/RichHtmlEditor'
import { getUtils } from './utils'
import { EmailPreviewFrame } from '../../CartRecovery/RecoveryRules/EmailPreviewFrame'
import { SaveFoot, SetupGate, WindowPreview } from './ContactParts'
import './campaign-contact.css'

const CampaignEmailUI = (props) => {
  const {
    isAddMode,
    contactState,
    handleChangeData,
    handleUpdateContact,
    handleAddCampaign,
    formState,
    handleChangeContact,
    categoryList,
    // redesign CA-B2 (decision 3|4): opt-in props, all default off
    hideActions = false,
    previewOnly = false,
    onConfigStateChange
  } = props

  const [, t] = useLanguage()
  const fieldId = useId() // redesign CA-R2 (P7): ties each visible label to its field
  const { defaultBodyContent, defaultSubjectContent } = getUtils()
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [category, setCategory] = useState()

  const generalList = [
    'email_smtp_use_default',
    'email_smtp_host',
    'email_smtp_username',
    'email_smtp_password',
    'email_smtp_encryption',
    'email_smtp_port'
  ]

  const isEnableConfig = useMemo(() => {
    return category?.configs?.filter(config => generalList.includes(config.key)).every(config => !!config?.value)
  }, [category])

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const handleSetDefaultContent = () => {
    handleChangeData({ target: { value: defaultSubjectContent, name: 'title' } })
    handleChangeContact('body', defaultBodyContent)
  }

  const handleSaveEmail = () => {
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
      const selectedCategory = categoryList?.categories.find(item => item.key === 'pro_white_labeling')
      const configs = selectedCategory?.configs.filter(config => generalList.includes(config.key))
      setCategory({ ...selectedCategory, configs })
    }
  }, [categoryList])

  // redesign CA-B2 (decision 4): tell the host whether the SMTP gate is satisfied (boolean, false while loading)
  useEffect(() => {
    if (typeof onConfigStateChange === 'function') onConfigStateChange(!!isEnableConfig)
  }, [isEnableConfig])

  const emailPreview = (
    <WindowPreview>
      <h2>{contactState?.changes?.contact_data?.title || ''}</h2>
      {/* the body is painted in a sandboxed iframe (no scripts), never injected into the app */}
      <div className='odc-ccontact-email'>
        <EmailPreviewFrame body={contactState?.changes?.contact_data?.body || ''} />
      </div>
    </WindowPreview>
  )

  // redesign CA-B2 (decision 3): facsimile only, read-only, no gate and no editor
  if (previewOnly) return emailPreview

  return (
    <>
      {!isEnableConfig && (
        <SetupGate
          url='https://docs.ordering.co/docs/products/dashboard/settings/pro/white-label/'
          linkText={t('SMTP_SETTINGS_LINK_DESC', 'You need to complete SMTP configuration first')}
        />
      )}
      {isEnableConfig && (
        <>
          <div className='odc-ccontact'>
            <div className='odc-ccontact-tools'>
              <Button size='sm' onClick={() => handleSetDefaultContent()}>{t('USE_DEFAULT_TEMPLATE', 'Use default template')}</Button>
            </div>
            <TextField
              label={t('TITLE', 'Title')}
              name='title'
              placeholder={t('TITLE', 'Title')}
              value={contactState?.changes?.contact_data?.title ?? ''}
              onChange={value => handleChangeData({ target: { name: 'title', value } })}
            />
            <div className='odc-ccontact-group' role='group' aria-labelledby={`${fieldId}-body-label`}>
              <span id={`${fieldId}-body-label`} className='odc-field-label'>{t('MESSAGES', 'Messages')}</span>
              <RichHtmlEditor
                linkAsButton
                video={false}
                label={t('MESSAGES', 'Messages')}
                placeholder={t('EMAIL_CONTENT', 'Email content')}
                value={contactState?.changes?.contact_data?.body ?? ''}
                onChange={html => handleChangeContact('body', html)}
              />
            </div>
            {emailPreview}
          </div>
          {!hideActions && <SaveFoot isAddMode={isAddMode} loading={contactState.loading} onSave={handleSaveEmail} />}
        </>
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

export const CampaignEmail = CampaignEmailUI
