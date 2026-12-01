import React, { useEffect, useState } from 'react'
import moment from 'moment'
import { useConfig, useLanguage } from '../../../../../index'
import { ChevronRight, Square, SquareCheck } from '../../Shared/Icon'
import { AlertDialog, Button, DatePicker, Dialog, Skeleton, Switch, SelectField, TextField } from '../../Shared/Product'
import { dayOf } from '../../../../../utils/dateRange'
import { CampaignAmountOption } from '../CampaignAmountOption'
import { CampaignSignUpOption } from '../CampaignSignUpOption'
import { radioGroupKeyDown, radioTabIndex } from '../../../utils/radioGroupKeyboard'
import { dateSettings, minEndDay, minScheduleDay, pickerLabels } from '../CampaignDirectory/campaignDraft'
import './campaign-detail-general.css'

// A radio drawn by CSS from aria-checked: a ring, and a dot inside when it is the chosen one
const RadioMark = () => <span className='odc-campaign-general-mark' aria-hidden='true' />

export const CampaignDetailGeneral = (props) => {
  const {
    formState,
    campaignState,
    handleChangeItem,
    handleChangeInput,
    isAddMode,
    handleUpdateClick,
    handleAddCampaign,
    audienceState,
    handleDeleteCondition,
    contactState,
    handleChangeType
  } = props

  const [languageState, t] = useLanguage()
  const [{ configs } = {}] = useConfig() || []
  const { dateFormat } = dateSettings(configs)
  const locale = languageState?.language?.code

  const audienceType = formState?.changes?.audience_type ?? campaignState?.campaign?.audience_type
  const isAudienceTypeSet = audienceType === 'dynamic' || audienceType === 'fixed'

  const [isASAP, setIsASAP] = useState(true)
  const [isRuleModal, setIsRuleModal] = useState(false)
  const [selectedRule, setSelectedRule] = useState(null)
  const [alertState, setAlertState] = useState({ open: false, content: [] })

  const ruleList = [
    { key: 'orders_count', title: t('AMOUNT_OF_ORDERS_OPTIONS', 'Amount of orders options') },
    { key: 'user_created_at', title: t('SIGN_UP_DATE_OPTIONS', 'Sign up date options') },
    { key: 'user_last_order_at', title: t('LAST_ORDER_DATE_OPTIONS', 'Last order date options') },
    { key: 'user_last_open_cart_at', title: t('OPEN_CARTS', 'Open Carts') }
  ]

  const typeList = [
    { value: 'email', label: t('EMAIL', 'Email'), enabled: true },
    { value: 'sms', label: t('SMS', 'SMS'), enabled: true },
    { value: 'notification', label: t('PUSH_NOTIFICATIONS', 'Push notifications'), enabled: true },
    { value: 'webhook', label: t('WEBHOOK', 'Webhook'), enabled: false },
    { value: 'popup', label: t('POPUP', 'Popup'), enabled: false },
    { value: 'whatsapp', label: t('WHATSAPP', 'Whatsapp'), enabled: false }
  ]
  const typeOptions = typeList.filter(option => option.enabled)
  const contactType = contactState?.changes?.contact_type || ''

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const handleCloseRuleModal = (index) => {
    const isClosed = isConditionStatus(selectedRule)
    if (index && isClosed) handleChangeCheckBox(selectedRule)
    setIsRuleModal(false)
    setSelectedRule(null)
  }

  const handleOpenRuleModal = (evt, index) => {
    if (evt.target.closest('.rule-control')) return
    setSelectedRule(index)
    setIsRuleModal(true)
  }

  const handleChangeDateTime = (name, date) => {
    handleChangeItem(name, date)
  }

  const handleChangeSchedule = () => {
    handleChangeItem('scheduled_at', null)
    setIsASAP(true)
  }

  // the dot of a fixed campaign's status: ended is green, scheduled is amber, anything else (draft) is neutral
  const statusTone = (status) => {
    const index = status.toLocaleLowerCase()
    return index === 'ended' || index === 'scheduled' ? index : 'neutral'
  }

  const handleChangeCheckBox = (key) => {
    const isUpdate = isEnableStatus(key)
    if (!isUpdate) {
      setSelectedRule(key)
      setIsRuleModal(true)
      return
    }

    const conditions = isAddMode ? formState?.changes?.conditions : campaignState?.campaign?.conditions
    if (conditions?.length < 2) {
      setAlertState({
        open: true,
        content: t(
          'VALIDATION_ERROR_REQUIRED',
          'Conditions filed is required'
        ).replace('_attribute_', t('CONDITIONS', 'Conditions'))
      })
      !isAddMode && handleDeleteCondition(isUpdate?.id)
      return
    }

    if (isAddMode) {
      const updatedConditions = formState?.changes?.conditions.filter(item => item.type !== key)
      handleChangeItem('conditions', updatedConditions)
    } else {
      handleDeleteCondition(isUpdate?.id)
    }
  }

  const handleSubmitBtnClick = () => {
    if ((formState?.changes?.audience_type ?? campaignState?.campaign?.audience_type) === 'fixed') {
      if (!formState?.changes?.scheduled_at && !isASAP) {
        setAlertState({
          open: true,
          content: t('REQUIRED_SCHEDULED_DATE', 'Scheduled date is required')
        })
        return
      }
    }
    if (Object.keys(formState.changes).length > 0) {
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
        handleUpdateClick()
      }
    }
  }

  const isConditionStatus = (index) => {
    const conditions = isAddMode ? formState?.changes?.conditions : campaignState?.campaign?.conditions
    let isClosed = true
    conditions.forEach(item => {
      if (item.type === index && (item?.condition || item?.date_condition)) isClosed = false
    })
    return isClosed
  }

  const isEnableStatus = (key) => {
    const conditions = formState?.changes?.conditions ?? campaignState?.campaign?.conditions
    if (!conditions) {
      return false
    } else {
      const findIndex = conditions.find(item => item.type === key)
      return findIndex
    }
  }

  useEffect(() => {
    if ((typeof formState?.changes?.scheduled_at === 'undefined') ? campaignState?.campaign?.scheduled_at : formState?.changes?.scheduled_at) setIsASAP(false)
    else setIsASAP(true)
  }, [campaignState?.campaign?.scheduled_at, formState?.changes?.scheduled_at])

  return (
    <>
      <div className='odc-campaign-general' data-disabled={campaignState?.campaign?.status ? '' : undefined}>
        <TextField
          fieldClassName='odc-campaign-general-field'
          label={t('NAME', 'Name')}
          placeholder={t('NAME', 'Name')}
          name='name'
          value={formState?.changes?.name ?? campaignState?.campaign?.name ?? ''}
          onChange={(value) => handleChangeInput({ target: { name: 'name', value } })}
        />
        <SelectField
          fieldClassName='odc-campaign-general-field'
          label={t('CONTACT_TYPE', 'Contact type')}
          options={typeOptions.map(({ value, label }) => ({ value, label }))}
          value={contactType}
          valueLabel={typeList.find(option => option.value === contactType)?.label}
          placeholder={t('SELECT_OPTION', 'Select an option')}
          onValueChange={(value) => handleChangeType('contact_type', value)}
          disabled={!isAddMode}
        />
        <div className='odc-campaign-general-audience' role='radiogroup' aria-labelledby='campaign-audience-heading'>
          <h2 id='campaign-audience-heading'>{t('AUDIENCE', 'Audience')}</h2>
          <div className='odc-campaign-general-option'>
            <button
              type='button'
              className='odc-campaign-general-radio'
              role='radio'
              aria-checked={(formState?.changes?.audience_type ?? campaignState?.campaign?.audience_type) === 'dynamic'}
              tabIndex={radioTabIndex(audienceType === 'dynamic', true, isAudienceTypeSet)}
              onKeyDown={radioGroupKeyDown}
              onClick={() => handleChangeItem('audience_type', 'dynamic')}
            >
              <RadioMark />
              <span>{t('DYNAMIC', 'Dynamic')}</span>
            </button>
            <div className='odc-campaign-general-body'>
              <p>{t('CAMPAIGN_DYNAMIC_DESCRIPTION', 'People who match rules now and in the future')}</p>
              {(formState?.changes?.audience_type ?? campaignState?.campaign?.audience_type) === 'dynamic' && (
                <>
                  <Switch
                    className='odc-campaign-general-switch'
                    defaultChecked={formState?.changes?.enabled ?? campaignState?.campaign?.enabled ?? false}
                    onCheckedChange={val => handleChangeItem('enabled', val)}
                  >
                    {t('ENABLE', 'Enable')}
                  </Switch>
                  {/* {campaignState?.campaign?.end_at && (
                    <p>{t('LAST_TIME_ON', 'Last time on')}: <span>{moment(campaignState?.campaign?.end_at).format('MM/DD/YYYY · HH:mm a')}</span></p>
                  )} */}
                  <div className='odc-campaign-general-date'>
                    <span>{t('END_DATE', 'End date')}</span>
                    <DatePicker
                      label={t('END_DATE', 'End date')}
                      labels={pickerLabels(t)}
                      dateFormat={dateFormat}
                      locale={locale}
                      value={dayOf(formState?.changes?.end_at ?? campaignState?.campaign?.end_at)}
                      min={minEndDay()}
                      onChange={(next) => next && handleChangeDateTime('end_at', `${next} 00:00:00`)}
                    />
                  </div>
                </>
              )}
            </div>
          </div>
          <div className='odc-campaign-general-option'>
            <button
              type='button'
              className='odc-campaign-general-radio'
              role='radio'
              aria-checked={(formState?.changes?.audience_type ?? campaignState?.campaign?.audience_type) === 'fixed'}
              tabIndex={radioTabIndex(audienceType === 'fixed', false, isAudienceTypeSet)}
              onKeyDown={radioGroupKeyDown}
              onClick={() => handleChangeItem('audience_type', 'fixed')}
            >
              <RadioMark />
              <span>{t('FIXED', 'Fixed')}</span>
            </button>
            <div className='odc-campaign-general-body'>
              <p>{t('CAMPAIGN_FIXED_DESCRIPTION', 'Only people who match rules right now')}</p>
              {(formState?.changes?.audience_type ?? campaignState?.campaign?.audience_type) === 'fixed' && (
                <>
                  {(formState?.changes?.status || campaignState?.campaign?.status) && (
                    <div className='odc-campaign-general-status'>
                      <span>{formState?.changes?.status ?? campaignState?.campaign?.status}</span>
                      <span className='odc-campaign-general-dot' data-tone={statusTone(formState?.changes?.status ?? campaignState?.campaign?.status)} aria-hidden='true' />
                    </div>
                  )}
                  <h3 id='campaign-delivery-schedule-heading'>{t('DELIVERY_SCHEDULE', 'Delivery Schedule')}</h3>
                  <div role='radiogroup' aria-labelledby='campaign-delivery-schedule-heading' className='odc-campaign-general-schedule'>
                    <button
                      type='button'
                      className='odc-campaign-general-radio'
                      role='radio'
                      aria-checked={isASAP}
                      tabIndex={radioTabIndex(isASAP, true, true)}
                      onKeyDown={radioGroupKeyDown}
                      onClick={() => handleChangeSchedule()}
                      data-spaced=''
                    >
                      <RadioMark />
                      <span>{t('CHECKOUT_ASAP', 'ASAP')} ({moment(new Date()).format('LLLL')})</span>
                    </button>
                    <button
                      type='button'
                      className='odc-campaign-general-radio'
                      role='radio'
                      aria-checked={!isASAP}
                      tabIndex={radioTabIndex(!isASAP, false, true)}
                      onKeyDown={radioGroupKeyDown}
                      onClick={() => setIsASAP(false)}
                    >
                      <RadioMark />
                      <span>{t('SCHEDULE_FOR_LATER', 'Schedule for later')}</span>
                    </button>
                  </div>
                  {!isASAP && (
                    <div className='odc-campaign-general-date'>
                      <DatePicker
                        label={t('DATE', 'Date')}
                        labels={pickerLabels(t)}
                        dateFormat={dateFormat}
                        locale={locale}
                        value={dayOf(formState?.changes?.scheduled_at ?? campaignState?.campaign?.scheduled_at)}
                        min={minScheduleDay()}
                        onChange={(next) => next && handleChangeDateTime('scheduled_at', `${next} 00:00:00`)}
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
        <div className='odc-campaign-general-rules'>
          <h2>{t('RULES', 'Rules')}</h2>
          {audienceState?.loading && (
            <div className='odc-campaign-general-reach-skeleton' role='status' aria-busy='true'>
              <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
              <Skeleton size='40%' />
            </div>
          )}
          {!audienceState?.loading && !audienceState?.error && campaignState?.campaign?.status !== 'ended' && campaignState?.campaign?.status !== 'pending' && (
            <p>
              <span>{t('REACHING', 'Reaching')}: </span>
              {audienceState?.pagination?.total || 0} {t('PEOPLE', 'People')}
            </p>
          )}
          <div className='odc-campaign-general-rule-list'>
            {ruleList.map((rule, i) => (
              <div
                key={i}
                className='odc-campaign-general-rule'
                onClick={(e) => handleOpenRuleModal(e, rule.key)}
              >
                <div>
                  <button
                    type='button'
                    className='rule-control'
                    role='checkbox'
                    aria-checked={!!isEnableStatus(rule.key)}
                    aria-label={rule.title}
                    onClick={() => handleChangeCheckBox(rule.key)}
                  >
                    {isEnableStatus(rule.key) ? <SquareCheck className='odc-icon' aria-hidden='true' data-checked='' /> : <Square className='odc-icon' aria-hidden='true' />}
                  </button>
                  <p>{rule.title}</p>
                </div>
                <ChevronRight className='odc-icon odc-icon-flip' aria-hidden='true' />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className='odc-campaign-general-actions'>
        <Button
          variant='primary'
          onClick={() => handleSubmitBtnClick()}
          disabled={Object.keys(formState.changes).length === 0 || formState.loading}
        >
          {isAddMode ? t('ADD', 'Add') : t('SAVE', 'Save')}
        </Button>
      </div>
      <AlertDialog
        title={t('CAMPAIGN', 'Campaign')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={closeAlert}
      />
      {isRuleModal && (
        <Dialog
          scrimDismissible={false}
          open={isRuleModal}
          onOpenChange={() => handleCloseRuleModal(true)}
          title={ruleList.find(rule => rule.key === selectedRule)?.title ?? ''}
          closeLabel={t('CLOSE', 'Close')}
        >
          {selectedRule === 'orders_count' && (
            <CampaignAmountOption
              {...props}
              onClose={handleCloseRuleModal}
              type='orders_count'
            />
          )}
          {selectedRule === 'user_created_at' && (
            <CampaignSignUpOption
              {...props}
              onClose={handleCloseRuleModal}
              type='user_created_at'
            />
          )}
          {selectedRule === 'user_last_order_at' && (
            <CampaignSignUpOption
              type='user_last_order_at'
              {...props}
              onClose={handleCloseRuleModal}
            />
          )}
          {selectedRule === 'user_last_open_cart_at' && (
            <CampaignSignUpOption
              type='user_last_open_cart_at'
              {...props}
              onClose={handleCloseRuleModal}
            />
          )}
        </Dialog>
      )}
    </>
  )
}
