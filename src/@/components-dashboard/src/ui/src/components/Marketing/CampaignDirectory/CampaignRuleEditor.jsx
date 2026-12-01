import React from 'react'

import { Button, DatePicker, DateRangePopover, IconButton, NumberField, Select } from '../../Shared/Product'
import { Calendar, X } from '../../Shared/Icon'
import { dateOperatorOptions, entityOperatorOptions, numberOperatorOptions } from './campaignData'
import { dayOfStamp, endOfDay, pickerLabels, startOfDay } from './campaignDraft'
import { useAudienceOptions } from './useAudienceOptions'
import './campaign-form.css'

// The body of the popover of one filter chip: the rule written as a sentence with its controls inline («have ordered [at least ▾] [3]
// times»). It draws the controls and reports changes as patches of the row (`onPatch({ key: value })`); a key patched to `undefined`
// leaves the row. It holds no state of its own, so the row of the form is always what is on screen.
//
// Every word is a literal t() call. The kinds of rule (see campaignData RULE_TYPES):
//   count   [verb] [operator] [number] ([and] [number]) [times]       and, for the birthday, «in the next [number] days»
//   money   [verb] [operator] [amount] ([and] [amount])               whole units of the currency, no cents
//   entity  [has / has not ordered at ▾] [the business, product… picked from a searchable list]
//   date    [verb] [operator] [a day | a range | a number of days]    a fixed audience writes days, a dynamic one counts back from the send
// and, for the types that count orders, an optional time limit written the same way as a date: nothing until it is asked for.

const VERBS = {
  orders_count: (t) => t('CAMPAIGNS_VERB_ORDERED', 'have ordered'),
  orders_total: (t) => t('CAMPAIGNS_VERB_SPENT', 'have spent'),
  average_ticket: (t) => t('CAMPAIGNS_VERB_TICKET', 'have an average ticket of'),
  days_to_birthday: (t) => t('CAMPAIGNS_VERB_BIRTHDAY', 'have a birthday in the next'),
  user_created_at: (t) => t('CAMPAIGNS_VERB_SIGNED_UP', 'signed up'),
  user_last_order_at: (t) => t('CAMPAIGNS_VERB_LAST_ORDER', 'last ordered'),
  user_last_open_cart_at: (t) => t('CAMPAIGNS_VERB_LAST_CART', 'last opened a cart')
}

const Text = ({ children }) => <span className='odc-campaign-sentence-text'>{children}</span>

// A whole number as the person types it; empty is «no value» (the key leaves the row)
const wholeOrNone = (next) => {
  if (next === null || next === undefined || Number.isNaN(next)) return undefined
  return Math.trunc(next)
}

const Number_ = ({ label, value, min = 0, max, onChange, money = false }) => (
  <NumberField
    className='odc-campaign-sentence-number'
    aria-label={label}
    value={value ?? null}
    min={min}
    max={max}
    step={1}
    format={{ maximumFractionDigits: 0, useGrouping: money }}
    onChange={(next) => onChange(wholeOrNone(next))}
  />
)

// ---- the date of a rule, or the time limit of its orders ---------------------------------------------------------------------------

const DateTail = ({ row, audience, t, dateFormat, locale, formatDate, onPatch }) => {
  const operator = row.date_condition
  const relative = audience === 'dynamic'
  const from = dayOfStamp(row.date)
  const to = dayOfStamp(row.max_date)
  const show = (stamp) => (typeof formatDate === 'function' ? formatDate(stamp) : '')
  const labels = {
    ...pickerLabels(t),
    presets: t('DATE_RANGE', 'Date range'),
    done: t('DONE', 'Done'),
    from: t('FROM', 'From'),
    to: t('TO', 'To'),
    rangeOrder: t('DATE_RANGE_ORDER', 'The start date must not be after the end date.')
  }
  // a change of operator starts the dates (or the days) again: what was typed for «since» means nothing for «between»
  const changeOperator = (next) => onPatch({ date_condition: next, date: undefined, max_date: undefined, days: undefined, max_days: undefined })

  return (
    <>
      <Select
        label={t('CAMPAIGNS_RULE_WHEN', 'When')}
        value={operator ?? ''}
        placeholder={t('CAMPAIGNS_RULE_CHOOSE', 'Choose')}
        options={dateOperatorOptions(t, audience)}
        onValueChange={changeOperator}
      />
      {relative && operator === '>=' && (
        <>
          <Number_ label={t('CAMPAIGNS_RULE_DAYS', 'Number of days')} value={row.days} min={1} max={3650} onChange={(days) => onPatch({ days })} />
          <Text>{t('CAMPAIGNS_UNIT_DAYS', 'days')}</Text>
        </>
      )}
      {relative && operator === '<' && (
        <>
          <Number_ label={t('CAMPAIGNS_RULE_DAYS', 'Number of days')} value={row.days} min={1} max={3650} onChange={(days) => onPatch({ days })} />
          <Text>{t('CAMPAIGNS_UNIT_DAYS_AGO', 'days ago')}</Text>
        </>
      )}
      {relative && operator === '><' && (
        <>
          <Number_ label={t('CAMPAIGNS_RULE_DAYS_FAR', 'Days ago, from')} value={row.days} min={1} max={3650} onChange={(days) => onPatch({ days })} />
          <Text>{t('CAMPAIGNS_SENTENCE_AND', 'and')}</Text>
          <Number_ label={t('CAMPAIGNS_RULE_DAYS_NEAR', 'Days ago, to')} value={row.max_days} min={0} max={3650} onChange={(maxDays) => onPatch({ max_days: maxDays })} />
          <Text>{t('CAMPAIGNS_UNIT_DAYS_AGO', 'days ago')}</Text>
        </>
      )}
      {!relative && (operator === '>=' || operator === '<') && (
        <DatePicker
          label={t('DATE', 'Date')}
          labels={pickerLabels(t)}
          dateFormat={dateFormat}
          locale={locale}
          value={from}
          onChange={(day) => onPatch({ date: startOfDay(day) ?? undefined, max_date: undefined })}
        />
      )}
      {!relative && operator === '><' && (
        <DateRangePopover
          presets={[]}
          presetValue=''
          from={from}
          to={to}
          dateFormat={dateFormat}
          triggerText=''
          empty={!from}
          labels={labels}
          locale={locale}
          align='start'
          onPreset={() => {}}
          onRange={() => {}}
          // a range is a draft until «Done»: the popover never reports it piece by piece. The last day is included whole: it ends at 23:59:59.
          onApplyRange={(range) => onPatch({ date: startOfDay(range.from) ?? undefined, max_date: endOfDay(range.to) ?? undefined })}
          renderTrigger={({ ref, expanded, toggle }) => (
            <Button ref={ref} icon={Calendar} aria-haspopup='dialog' aria-expanded={expanded} onClick={toggle}>
              {from && to
                ? <span className='odc-figure'>{show(row.date)} – {show(row.max_date)}</span>
                : from
                  ? <span className='odc-figure'>{show(row.date)} – …</span>
                  : t('CAMPAIGNS_RULE_PICK_RANGE', 'Select dates')}
            </Button>
          )}
        />
      )}
    </>
  )
}

// ---- the list a rule picks one id from -----------------------------------------------------------------------------------------------

const EntitySelect = ({ rule, row, t, nameOf, getAudienceOptions, onPick }) => {
  const options = useAudienceOptions(getAudienceOptions, rule.entity)
  const byId = new Map(options.items.map(item => [String(item.id), item]))
  const labelOf = (item) => (item.secondary ? `${item.name} · ${item.secondary}` : item.name)
  const known = nameOf ? nameOf(rule.type, row.value) : null
  return (
    <Select
      label={rule.entity === 'loyalty_level' ? t('CAMPAIGNS_PICK_LEVEL', 'Loyalty level') : t('CAMPAIGNS_PICK_ITEM', 'Item')}
      value={row.value ?? null}
      valueLabel={known ?? undefined}
      placeholder={t('CAMPAIGNS_RULE_CHOOSE', 'Choose')}
      options={options.items.map(item => ({ value: item.id, label: labelOf(item), keywords: [item.name, item.secondary].filter(Boolean) }))}
      onValueChange={(value) => {
        const item = byId.get(String(value))
        onPick(Number(value), item ? labelOf(item) : null)
      }}
      searchable={rule.entity !== 'loyalty_level' || options.items.length > 8}
      searchLabel={t('SEARCH', 'Search')}
      clearSearchLabel={t('CLEAR_SEARCH', 'Clear search')}
      // the API matches the text; the list is not filtered here (the loyalty levels are a short list the controller already filtered)
      onSearchChange={options.search}
      searchValue={options.searchText}
      searchDelay={300}
      loading={options.loading}
      loadError={options.error}
      onRetry={options.retry}
      loadingLabel={`${t('LOADING', 'Loading')}...`}
      noResultsLabel={t('NO_RESULTS_FOUND', 'No results found')}
      errorLabel={t('CAMPAIGNS_OPTIONS_LOAD_FAILED', "We couldn't load this list.")}
      retryLabel={t('RETRY', 'Retry')}
      footer={options.hasMore
        ? <Button variant='link' busy={options.loading} onClick={options.more}>{t('LOAD_MORE', 'Load more')}</Button>
        : undefined}
    />
  )
}

// ---- the editor ------------------------------------------------------------------------------------------------------------------------

export const RuleEditor = ({ rule, row, audience, t, dateFormat, locale, formatDate, nameOf, getAudienceOptions, onPatch, onPickEntity }) => {
  const operator = row.condition
  const between = operator === '><'
  const hasWindow = rule.window && row.date_condition !== undefined && row.date_condition !== null && row.date_condition !== ''
  const verb = VERBS[rule.type]

  const changeNumberOperator = (next) => onPatch({
    condition: next,
    // a second number only exists for «between»; the first one stays so a change of operator does not lose it
    ...(next === '><' ? {} : { max_value: undefined })
  })

  const clearWindow = () => onPatch({ date_condition: undefined, date: undefined, max_date: undefined, days: undefined, max_days: undefined })
  const dateProps = { audience, t, dateFormat, locale, formatDate }

  let sentence
  if (rule.kind === 'count' && rule.birthday) {
    sentence = (
      <>
        {verb && <Text>{verb(t)}</Text>}
        <Number_ label={t('CAMPAIGNS_RULE_DAYS', 'Number of days')} value={row.value} min={0} max={365} onChange={(value) => onPatch({ value })} />
        <Text>{t('CAMPAIGNS_UNIT_DAYS', 'days')}</Text>
      </>
    )
  } else if (rule.kind === 'count' || rule.kind === 'money') {
    const money = rule.kind === 'money'
    const min = operator === '<' ? 1 : 0
    sentence = (
      <>
        {verb && <Text>{verb(t)}</Text>}
        <Select
          label={t('CONDITION', 'Condition')}
          value={operator ?? ''}
          placeholder={t('CAMPAIGNS_RULE_CHOOSE', 'Choose')}
          options={numberOperatorOptions(t)}
          onValueChange={changeNumberOperator}
        />
        <Number_ label={t('VALUE', 'Value')} value={row.value} min={min} money={money} onChange={(value) => onPatch({ value })} />
        {between && (
          <>
            <Text>{t('CAMPAIGNS_SENTENCE_AND', 'and')}</Text>
            <Number_ label={t('CAMPAIGNS_RULE_SECOND_VALUE', 'Second value')} value={row.max_value} min={min} money={money} onChange={(maxValue) => onPatch({ max_value: maxValue })} />
          </>
        )}
        {!money && <Text>{operator === '=' && Number(row.value) === 1 ? t('CAMPAIGNS_UNIT_TIME', 'time') : t('CAMPAIGNS_UNIT_TIMES', 'times')}</Text>}
      </>
    )
  } else if (rule.kind === 'entity') {
    sentence = (
      <>
        <Select
          label={t('CONDITION', 'Condition')}
          value={operator ?? ''}
          placeholder={t('CAMPAIGNS_RULE_CHOOSE', 'Choose')}
          options={entityOperatorOptions(t, rule.entity)}
          onValueChange={(next) => onPatch({ condition: next })}
        />
        <EntitySelect rule={rule} row={row} t={t} nameOf={nameOf} getAudienceOptions={getAudienceOptions} onPick={onPickEntity} />
      </>
    )
  } else {
    sentence = (
      <>
        {verb && <Text>{verb(t)}</Text>}
        <DateTail row={row} onPatch={onPatch} {...dateProps} />
      </>
    )
  }

  return (
    <>
      <div className='odc-campaign-sentence'>{sentence}</div>
      {rule.kind === 'money' && (
        <p className='odc-campaign-rule-hint'>{t('CAMPAIGNS_RULE_WHOLE_UNITS', 'Whole currency units, no cents.')}</p>
      )}
      {rule.window && (
        hasWindow
          ? (
            <div className='odc-campaign-sentence odc-campaign-window'>
              <DateTail row={row} onPatch={onPatch} {...dateProps} />
              <IconButton icon={X} size='sm' label={t('CAMPAIGNS_RULE_WINDOW_REMOVE', 'Remove time limit')} onClick={clearWindow} />
            </div>
            )
          : (
            <div>
              <Button variant='link' onClick={() => onPatch({ date_condition: '>=' })}>{t('CAMPAIGNS_RULE_WINDOW_ADD', '+ Add time limit')}</Button>
            </div>
            )
      )}
    </>
  )
}
