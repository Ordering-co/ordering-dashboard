import React, { useEffect, useRef, useState } from 'react'

import { useLanguage } from '../../../../../index'
import { Button, Checkbox, FilterChips, SearchField, SegmentedControl } from '../../Shared/Product'
import { formatCount, listOf } from './campaignData'
import { useAudienceOptions } from './useAudienceOptions'
import './campaign-form.css'

// The limit of a campaign to some of the businesses of the project: «Businesses · All 14 businesses · Limit to businesses». Closed by default
// (most campaigns go to every business). Open, a segmented control chooses «All businesses», «Only these» or «All except these», and a
// searchable list picks the businesses. It is NOT the rule «Ordered at business»: that one is a condition on the customer; this one limits
// the campaign (who is reached, and whose orders its figures count).
//
// What it writes is the API's: `businesses` (the ids; none is «all businesses») and `exclude_businesses` (true for «all except these»).
//
// @param {number[]}  props.ids            The ids of the businesses chosen.
// @param {boolean}   props.exclude        The chosen ones are the ones LEFT OUT.
// @param {Function}  props.onChange       `({ ids, exclude }) => void`, once per user action.
// @param {Function}  [props.nameOf]       `(id) => name | undefined`
// @param {Function}  [props.onName]       `(id, name) => void`: the person picked a business; the host remembers its name.
// @param {Function}  [props.getAudienceOptions] The controller's lister.
// @param {string[]}  [props.errors]       What the API refused about the limit.

const SEARCH_DELAY = 300

const modeOf = (ids, exclude) => (ids.length === 0 ? 'all' : (exclude ? 'except' : 'only'))

const names = (ids, nameOf, locale, t) => {
  if (ids.length > 2) return t('CAMPAIGNS_SENT_N_BUSINESSES', '_count_ businesses').replace('_count_', () => String(ids.length))
  return listOf(ids.map(id => nameOf?.(id) ?? `#${id}`), locale)
}

const BusinessPicker = ({ ids, exclude, nameOf, onName, onChange, getAudienceOptions, t }) => {
  const options = useAudienceOptions(getAudienceOptions, 'business')
  const [query, setQuery] = useState('')
  const first = useRef(true)

  // the API matches the name; the list is asked again once the person stops typing
  useEffect(() => {
    if (first.current) {
      first.current = false
      return undefined
    }
    const id = window.setTimeout(() => options.search(query), SEARCH_DELAY)
    return () => window.clearTimeout(id)
  }, [query])

  const toggle = (item) => {
    if (ids.includes(item.id)) {
      onChange({ ids: ids.filter(id => id !== item.id), exclude })
      return
    }
    onName?.(item.id, item.name)
    onChange({ ids: [...ids, item.id], exclude })
  }

  const message = options.error
    ? null
    : (options.loading && options.items.length === 0
        ? `${t('LOADING', 'Loading')}...`
        : (options.items.length === 0 ? t('NO_RESULTS_FOUND', 'No results found') : null))

  return (
    <div className='odc-campaign-biz-picker'>
      {ids.length > 0 && (
        <FilterChips
          label={t('CAMPAIGNS_BIZ_SELECTED', 'Chosen businesses')}
          chips={ids.map(id => {
            const name = nameOf?.(id) ?? `#${id}`
            return {
              key: id,
              label: name,
              removeLabel: t('CAMPAIGNS_BIZ_REMOVE', 'Remove _name_').replace('_name_', () => name),
              onRemove: () => onChange({ ids: ids.filter(other => other !== id), exclude })
            }
          })}
        />
      )}
      <SearchField
        value={query}
        onChange={setQuery}
        label={t('CAMPAIGNS_BIZ_SEARCH', 'Search businesses')}
        placeholder={t('CAMPAIGNS_BIZ_SEARCH', 'Search businesses')}
        clearLabel={t('CLEAR_SEARCH', 'Clear search')}
      />
      <div className='odc-campaign-biz-list' role='group' aria-label={t('BUSINESSES', 'Businesses')} aria-busy={options.loading ? 'true' : undefined}>
        {!options.error && options.items.map(item => (
          <Checkbox key={item.id} checked={ids.includes(item.id)} onCheckedChange={() => toggle(item)}>
            <span className='odc-campaign-biz-name'>{item.name}</span>
          </Checkbox>
        ))}
      </div>
      <div role='status' className='odc-campaign-biz-status'>
        {options.error
          ? (
            <>
              <span>{t('CAMPAIGNS_OPTIONS_LOAD_FAILED', "We couldn't load this list.")}</span>
              {' '}
              <Button variant='link' onClick={options.retry}>{t('RETRY', 'Retry')}</Button>
            </>
            )
          : message}
      </div>
      {options.hasMore && (
        <div>
          <Button variant='link' busy={options.loading} onClick={options.more}>{t('LOAD_MORE', 'Load more')}</Button>
        </div>
      )}
    </div>
  )
}

export const CampaignBusinesses = ({ ids = [], exclude = false, onChange, nameOf, onName, getAudienceOptions, errors = [] }) => {
  const [languageState, t] = useLanguage()
  const locale = languageState?.language?.code
  const [open, setOpen] = useState(false)
  // «Only these» with nothing chosen yet is still «all businesses» to the API, so the mode is the person's choice, not derived
  const [mode, setMode] = useState(() => modeOf(ids, exclude))
  const [total, setTotal] = useState(null)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  // how many businesses there are, for «All 14 businesses»; a project that cannot be counted says «All businesses»
  useEffect(() => {
    if (typeof getAudienceOptions !== 'function') return
    Promise.resolve(getAudienceOptions('business', { search: '', page: 1, pageSize: 1 }))
      .then(answer => { if (alive.current && answer?.ok) setTotal(Number(answer.total) || 0) })
      .catch(() => {})
  }, [])

  const chooseMode = (next) => {
    setMode(next)
    if (next === 'all') onChange({ ids: [], exclude: false })
    else onChange({ ids, exclude: next === 'except' })
  }

  const limited = ids.length > 0
  let summary
  if (!limited) {
    summary = total ? t('CAMPAIGNS_BIZ_ALL_COUNT', 'All _count_ businesses').replace('_count_', () => formatCount(total, locale)) : t('ALL_BUSINESSES', 'All businesses')
  } else if (exclude) {
    summary = t('CAMPAIGNS_BIZ_SUMMARY_EXCEPT', 'All except _names_').replace('_names_', () => names(ids, nameOf, locale, t))
  } else {
    summary = t('CAMPAIGNS_BIZ_SUMMARY_ONLY', 'Only _names_').replace('_names_', () => names(ids, nameOf, locale, t))
  }

  return (
    <div className='odc-campaign-biz' data-open={open ? '' : undefined}>
      <div className='odc-campaign-biz-row'>
        <span className='odc-campaign-biz-title'>{t('BUSINESSES', 'Businesses')}</span>
        <span className='odc-campaign-biz-value'>{summary}</span>
        {!open && (
          <Button variant='link' onClick={() => setOpen(true)}>
            {limited ? t('CAMPAIGNS_BIZ_CHANGE', 'Change') : t('CAMPAIGNS_BIZ_LIMIT', 'Limit to businesses')}
          </Button>
        )}
      </div>
      {open && (
        <div className='odc-campaign-biz-editor'>
          <SegmentedControl
            label={t('CAMPAIGNS_BIZ_LIMIT_LABEL', 'Limit to businesses')}
            value={mode}
            onValueChange={chooseMode}
            options={[
              { value: 'all', label: t('ALL_BUSINESSES', 'All businesses') },
              { value: 'only', label: t('CAMPAIGNS_BIZ_ONLY', 'Only these') },
              { value: 'except', label: t('CAMPAIGNS_BIZ_EXCEPT', 'All except these') }
            ]}
          />
          {mode !== 'all' && (
            <BusinessPicker
              ids={ids}
              // the mode is the person's choice: with nothing picked yet the request has no flag to read it from
              exclude={mode === 'except'}
              nameOf={nameOf}
              onName={onName}
              onChange={onChange}
              getAudienceOptions={getAudienceOptions}
              t={t}
            />
          )}
          {limited && (
            <p className='odc-campaign-rule-hint'>
              {mode === 'except'
                ? t('CAMPAIGNS_BIZ_METRICS_EXCEPT', 'The campaign\'s orders and revenue count only orders at the other businesses.')
                : t('CAMPAIGNS_BIZ_METRICS_ONLY', 'The campaign\'s orders and revenue count only orders at these businesses.')}
            </p>
          )}
          <div className='odc-campaign-biz-done'>
            <Button variant='primary' size='sm' onClick={() => setOpen(false)}>{t('DONE', 'Done')}</Button>
          </div>
        </div>
      )}
      {errors.length > 0 && errors.map(message => <p key={message} role='alert' className='odc-campaign-field-error'>{message}</p>)}
    </div>
  )
}
