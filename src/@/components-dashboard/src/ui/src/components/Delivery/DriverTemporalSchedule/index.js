import React, { useState } from 'react'
import moment from 'moment'

import { useLanguage } from '../../../../../contexts/LanguageContext'
import { useConfig } from '../../../../../contexts/ConfigContext'
import { getDateTimeFormats } from '../../../../../utils/settingsCustomSections'
import { DAY, todayDay } from '../../../../../utils/dateRange'

import { Button, DatePicker, Field, TimeField } from '../../Shared/Product'

import { Container } from './styles'

// redesign Product DatePicker (day) + TimeField (hour/minute, 1-minute step; the legacy picker stepped
// 15 minutes) replace react-datepicker. The dialog now shows both fields at once instead of auto-opening a calendar
// on mount; only Save closes it (the legacy onCalendarClose auto-close is dropped).
export const DriverTemporalSchedule = (props) => {
  const {
    driverSchedule,
    handleSelectDriverTemporary,
    onClose
  } = props

  const [state, t] = useLanguage()
  const [{ configs } = {}] = useConfig()
  const dateFormat = getDateTimeFormats(configs?.dates_general_format?.value).dateFormat

  const [selectedDate, setSelectedDate] = useState(() => (
    driverSchedule?.temporary_at ? moment.utc(driverSchedule.temporary_at).local() : moment()
  ))

  const commit = (localDateTime) => {
    setSelectedDate(localDateTime)
    handleSelectDriverTemporary(driverSchedule?.id, true, moment(localDateTime).utc().format('YYYY-MM-DD HH:mm:ss'))
  }

  const changeDay = (day) => {
    if (!day) return
    const [year, month, date] = day.split('-').map(Number)
    commit(selectedDate.clone().year(year).month(month - 1).date(date))
  }

  const changeTime = (time) => {
    const [hour, minute] = time.split(':').map(Number)
    commit(selectedDate.clone().hour(hour).minute(minute).second(0))
  }

  const pickerLabels = {
    title: t('SELECT_DATE', 'Select a date'),
    close: t('CLOSE', 'Close'),
    today: t('TODAY', 'Today'),
    goToToday: t('DATE_RANGE_GO_TO_TODAY', 'Go to today'),
    previousMonth: t('PREVIOUS_MONTH', 'Previous month'),
    nextMonth: t('NEXT_MONTH', 'Next month'),
    invalidDate: (format) => t('DATE_RANGE_INVALID', 'Enter a real date as _format_.').replace('_format_', () => format),
    outOfRange: t('CAMPAIGNS_DATE_UNAVAILABLE', 'That date is not available.')
  }

  return (
    <Container>
      <Field label={t('DATE', 'Date')}>
        <DatePicker
          label={t('DATE', 'Date')}
          labels={pickerLabels}
          value={selectedDate.format(DAY)}
          min={todayDay()}
          dateFormat={dateFormat}
          locale={state?.language?.code}
          onChange={changeDay}
        />
      </Field>
      <TimeField
        mode='time'
        label={t('TIME', 'Time')}
        hourLabel={t('HOUR', 'Hour')}
        minuteLabel={t('MINUTE', 'Minute')}
        amLabel={t('AM', 'AM')}
        pmLabel={t('PM', 'PM')}
        value={`${selectedDate.hour()}:${selectedDate.minute()}`}
        onChange={changeTime}
      />
      <Button
        variant='primary'
        type='submit'
        onClick={onClose}
      >
        {t('SAVE', 'Save')}
      </Button>
    </Container>
  )
}
