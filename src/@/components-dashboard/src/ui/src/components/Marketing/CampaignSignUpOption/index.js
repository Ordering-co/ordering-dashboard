import React, { useEffect, useRef, useState } from 'react'
import { useConfig, useLanguage, CampaignSignUpOption as CampaignSignUpOptionController } from '../../../../../index'
import { AlertDialog, Button, DatePicker, DateRangePopover, RadioGroup } from '../../Shared/Product'
import { dateSettings, pickerLabels } from '../CampaignDirectory/campaignDraft'
import { dayOf, describeDateFormat, formatDay } from '../../../../../utils/dateRange'
import './campaign-signup-option.css'

const CampaignSignUpOptionUI = (props) => {
  const {
    type,
    handleChangeItem,
    onClose,
    isAddMode,
    handleUpdateRule,
    formState,
    handleAddRule,
    ruleFormState,
    handleChangeDate,
    handleChangeOption,
    handleChangeDateTime
  } = props

  const [languageState, t] = useLanguage()
  const [{ configs } = {}] = useConfig() || []
  const { dateFormat } = dateSettings(configs)
  const locale = languageState?.language?.code
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const rangeFrom = dayOf(ruleFormState.changes?.date)
  const rangeTo = dayOf(ruleFormState.changes?.max_date)
  const rangeSpec = describeDateFormat(dateFormat, locale)
  // legacy prefilled the calendar only with both ends and re-read them whenever the props changed
  const savedRange = rangeFrom && rangeTo ? { from: rangeFrom, to: rangeTo } : { from: null, to: null }
  // the panel keeps its own pending end (as the legacy calendar did): a range it just sent coming back as props is not re-fed,
  // or the second pick would start a new range instead of closing the first
  const [draft, setDraft] = useState(savedRange)
  const sentRange = useRef(null)
  useEffect(() => {
    if (sentRange.current?.from === rangeFrom && sentRange.current?.to === rangeTo) return
    setDraft(savedRange)
  }, [rangeFrom, rangeTo])
  const rangeTriggerText = rangeFrom && rangeTo
    ? `${formatDay(rangeFrom, rangeSpec)} – ${formatDay(rangeTo, rangeSpec)}`
    : t('SELECT_DATE_RANGE', 'Select Date Range')
  const rangeLabels = {
    title: t('SELECT_DATE_RANGE', 'Select Date Range'),
    presets: t('DATE_RANGE', 'Date range'),
    close: t('CLOSE', 'Close'),
    done: t('DONE', 'Done'),
    from: t('START_DATE', 'Start date'),
    to: t('END_DATE', 'End date'),
    today: t('TODAY', 'Today'),
    goToToday: t('DATE_RANGE_GO_TO_TODAY', 'Go to today'),
    previousMonth: t('PREVIOUS_MONTH', 'Previous month'),
    nextMonth: t('NEXT_MONTH', 'Next month'),
    rangeOrder: t('DATE_RANGE_ORDER', 'The start date must not be after the end date.'),
    invalidDate: (format) => t('DATE_RANGE_INVALID', 'Enter a real date as _format_.').replace('_format_', () => format)
  }

  const optionList = [
    { key: '<', title: t('BEFORE', 'Before') }
  ]

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const handleSaveRule = () => {
    if (!ruleFormState.changes?.date_condition) {
      setAlertState({
        open: true,
        content: t('VALIDATION_ERROR_REQUIRED', 'Date condition is required').replace('_attribute_', t('DATE_CONDITION', 'Date condition'))
      })
      return
    }

    if (!ruleFormState.changes?.date) {
      setAlertState({
        open: true,
        content: t('VALIDATION_ERROR_REQUIRED', 'Date is required').replace('_attribute_', t('DATE', 'Date'))
      })
      return
    }

    if (ruleFormState?.changes?.date === ruleFormState?.changes?.max_date) {
      setAlertState({
        open: true,
        content: t('MAX_DATE_AFTER_DATE', 'The Max date must be a date after date')
      })
      return
    }

    if (isAddMode) {
      // if (formState?.changes?.audience_type === 'fixed' &&
      //   (ruleFormState?.changes?.date_condition === '=' ||
      //     ruleFormState?.changes?.date_condition === '>')
      // ) {
      //   setAlertState({
      //     open: true,
      //     content: t('REQUIRED_BEFORE_OR_RANGE_OPTION_WHEN_FIXED', 'when audience type is Fixed, date condition is required Before or Date range option')
      //   })
      //   return
      // }
      const found = formState?.changes?.conditions?.find(item => item.type === type)
      let updatedConditions = [...formState?.changes?.conditions]
      if (found) {
        updatedConditions = formState?.changes?.conditions.map(condition => {
          if (condition.type === type) {
            return { ...ruleFormState.changes }
          }
          return condition
        })
      } else {
        updatedConditions.push({ ...ruleFormState.changes, type })
      }
      handleChangeItem('conditions', updatedConditions)
    } else if (ruleFormState.changes?.id) {
      handleUpdateRule()
    } else {
      handleAddRule()
    }
    onClose && onClose()
  }

  const condition = ruleFormState.changes?.date_condition

  return (
    <>
      <div className='odc-signup-option'>
        <RadioGroup
          label={t('DATE_CONDITION', 'Date condition')}
          hideLabel
          value={condition ?? ''}
          onValueChange={handleChangeOption}
          // Base UI reports no change when the chosen option is pressed again; the legacy button reported it (and reset the date)
          onClick={(event) => {
            if (condition && event.target.closest('[role="radio"][aria-checked="true"]')) handleChangeOption(condition)
          }}
          options={[...optionList.map(option => ({ value: option.key, label: option.title })), { value: '><', label: t('DATE_RANGE', 'Date range') }]}
        />
        {condition === '<' && (
          <DatePicker
            label={t('DATE', 'Date')}
            labels={pickerLabels(t)}
            dateFormat={dateFormat}
            locale={locale}
            value={dayOf(ruleFormState.changes?.date)}
            onChange={(next) => next && handleChangeDateTime(`${next} 00:00:00`)}
          />
        )}
        {condition === '><' && (
          <DateRangePopover
            presets={[]}
            from={draft.from}
            to={draft.to}
            dateFormat={dateFormat}
            triggerText={rangeTriggerText}
            labels={rangeLabels}
            locale={locale}
            onPreset={() => {}}
            // applied at every pick, as the legacy calendar did: its first click already reported a one-day range (from, from)
            onRange={(next) => {
              setDraft(next)
              if (!next.from) return
              sentRange.current = { from: next.from, to: next.to || next.from }
              handleChangeDate(sentRange.current.from, sentRange.current.to)
            }}
          />
        )}
      </div>
      <div className='odc-signup-option-actions'>
        <Button variant='primary' onClick={handleSaveRule}>
          {t('DONE', 'Done')}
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
  )
}

export const CampaignSignUpOption = (props) => {
  const campaignSignUpOptionProps = {
    ...props,
    UIComponent: CampaignSignUpOptionUI
  }
  return <CampaignSignUpOptionController {...campaignSignUpOptionProps} />
}
