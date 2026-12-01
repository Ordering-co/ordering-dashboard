import React, { useEffect, useRef, useState } from 'react'

import { useConfig, useLanguage } from '../../../../../index'
import { Button, FilterPopover, IconButton, Menu } from '../../Shared/Product'
import {
  Banknote,
  Clock,
  Gift,
  ListFilter,
  MapPin,
  Package,
  ShoppingBag,
  ShoppingCart,
  Star,
  Store,
  UserRound,
  X
} from '../../Shared/Icon'
import { RULE_GROUPS, RULE_TYPES, ruleOf, ruleSummary } from './campaignData'
import { dateSettings, newRule, ruleProblem } from './campaignDraft'
import { RuleEditor } from './CampaignRuleEditor'
import './campaign-form.css'

// The rules of the audience as a bar of filter chips, like the filters of Orders. One chip per rule (the API keys the conditions by `type`,
// so a type is used once and leaves the «Add filter» menu); a chip reads like the rule («Orders | at least 3, placed in the last 30 days»)
// and opens a popover where the rule is edited as a sentence with its controls inline (see CampaignRuleEditor).
//
// The list is the DRAFT of the form: a chip that is not finished is in it too (dashed, with what it lacks in its popover). The host decides
// what the controller gets (only the finished rules, so the audience is counted once per real change).
//
// The shapes written are the API's (see campaignData RULE_TYPES), with no null key: a key that is not set is not in the row.
//
// @param {Array}    props.conditions      The rows.
// @param {Function} props.onChange        `(nextConditions) => void`, called once per user action.
// @param {string}   [props.audience]      `fixed` (dates are days of the calendar) or `dynamic` (dates count back from the moment it is sent).
// @param {Function} [props.formatDate]    `(stamp) => text`: a stored date in the project format (parseDate); without it the dates are not written.
// @param {Function} [props.formatMoney]   `(number) => text`: an amount in the project's currency.
// @param {Function} [props.nameOf]        `(type, id) => name | undefined`: the name of the business, product… a rule points at.
// @param {Function} [props.onPickEntity]  `(type, id, name) => void`: the person picked an item; the host remembers its name.
// @param {Function} [props.getAudienceOptions] The controller's lister (`(kind, { search, page, pageSize }) => Promise`).
// @param {Array}    [props.invalidTypes]  Types of rules the API refused: their chips are marked.

// What a chip says while it is not finished (not an alert: the host also names it in the footer)
const PROBLEM_TEXT = {
  operator: (t) => t('CAMPAIGNS_RULE_NEEDS_OPERATOR', 'Choose an option'),
  number: (t) => t('CAMPAIGNS_RULE_NEEDS_NUMBER', 'Enter a number'),
  number_range: (t) => t('CAMPAIGNS_RULE_NEEDS_NUMBERS', 'Enter both numbers'),
  number_order: (t) => t('CAMPAIGNS_RULE_NUMBER_ORDER', 'The second number must be greater than the first'),
  entity: (t) => t('CAMPAIGNS_RULE_NEEDS_ITEM', 'Choose an item'),
  date: (t) => t('CAMPAIGNS_RULE_NEEDS_DATE', 'Pick a date'),
  range: (t) => t('CAMPAIGNS_RULE_NEEDS_RANGE', 'Pick both dates'),
  range_order: (t) => t('MAX_DATE_AFTER_DATE', 'The Max date must be a date after date'),
  days: (t) => t('CAMPAIGNS_RULE_NEEDS_DAYS', 'Enter a number of days'),
  days_range: (t) => t('CAMPAIGNS_RULE_NEEDS_BOTH_DAYS', 'Enter both numbers of days'),
  days_order: (t) => t('CAMPAIGNS_RULE_DAYS_ORDER', 'The second number of days must be smaller than the first')
}

// A problem that is an error to fix, not a thing that is still to do
const ERROR_PROBLEMS = ['number_order', 'range_order', 'days_order']

const COUNTS_NOTE = {
  orders: (t) => t('CAMPAIGNS_RULE_NOTE_ORDERS', 'Canceled and deleted orders are not counted.'),
  carts: (t) => t('CAMPAIGNS_RULE_NOTE_CARTS', 'Carts that became an order are not counted.')
}

const ICONS = {
  orders_count: ShoppingCart,
  orders_total: Banknote,
  average_ticket: Banknote,
  user_last_order_at: Clock,
  user_last_open_cart_at: ShoppingBag,
  ordered_at_business: Store,
  ordered_product: Package,
  ordered_category: ListFilter,
  ordered_in_delivery_zone: MapPin,
  days_to_birthday: Gift,
  loyalty_level: Star,
  user_created_at: UserRound
}

// The pill of the chip of a type (the button that opens its editor)
const pillOf = (root, type) => {
  const chip = Array.from(root?.querySelectorAll('[data-rule-type]') || []).find(node => node.tagName === 'LI' && node.getAttribute('data-rule-type') === type)
  return chip?.querySelector('.odc-pill') || null
}

export const CampaignRules = ({
  conditions,
  onChange,
  audience,
  formatDate,
  formatMoney,
  nameOf,
  onPickEntity,
  getAudienceOptions,
  invalidTypes = []
}) => {
  const [languageState, t] = useLanguage()
  const [{ configs } = {}] = useConfig() || []
  const { dateFormat } = dateSettings(configs)
  const locale = languageState?.language?.code
  // redesign CA-R2 (P2): where the focus goes after a chip is removed: `{ type }` the pill of that chip, `{ add: true }` the «Add filter» menu
  const root = useRef(null)
  const pending = useRef(null)
  // the type whose editor opens when its chip mounts: the rule that was just added
  const [opening, setOpening] = useState(null)
  const opened = useRef(null)
  opened.current = opening

  const rows = Array.isArray(conditions) ? conditions : []

  // The chips in the order of the types; a type this form does not know goes last, so it is still seen (and can be removed)
  const known = RULE_TYPES.map(rule => ({ rule, row: rows.find(item => item.type === rule.type) })).filter(item => item.row)
  const unknown = rows.filter(row => !ruleOf(row.type)).map(row => ({ rule: null, row }))
  const drawn = [...known, ...unknown]
  const unused = RULE_TYPES.filter(rule => !rows.some(row => row.type === rule.type))

  // The editor of the new chip has opened by now: it must not open again if the chip is ever mounted again
  useEffect(() => {
    if (opening !== null) setOpening(null)
  }, [opening])

  // Applies `pending` once the rows have changed (a removal)
  useEffect(() => {
    const target = pending.current
    if (!target) return
    pending.current = null
    const node = target.add ? root.current?.querySelector('.odc-campaign-filters-add button') : pillOf(root.current, target.type)
    node?.focus()
  }, [conditions])

  const patch = (type, changes) => onChange(rows.map(row => {
    if (row.type !== type) return row
    const next = { ...row, ...changes }
    // a key patched to undefined leaves the row: no key is ever null
    Object.keys(next).forEach(key => { if (next[key] === undefined) delete next[key] })
    return next
  }))

  const remove = (row) => {
    // the neighbor that takes its place: the next chip, the previous one if it was the last, «Add filter» if none is left
    const index = drawn.findIndex(item => item.row === row)
    const neighbor = drawn[index + 1] ?? drawn[index - 1]
    pending.current = neighbor ? { type: neighbor.row.type } : { add: true }
    onChange(rows.filter(item => item !== row))
  }

  const addRule = (rule) => {
    setOpening(rule.type)
    onChange([...rows, newRule(rule)])
  }

  const menuItems = []
  RULE_GROUPS.forEach(group => {
    group.types.map(type => unused.find(rule => rule.type === type)).filter(Boolean).forEach((rule, position) => {
      menuItems.push({
        key: rule.type,
        label: rule.label(t),
        icon: ICONS[rule.type],
        separatorBefore: position === 0 && menuItems.length > 0,
        onSelect: () => addRule(rule)
      })
    })
  })

  const renderChip = ({ rule, row }) => {
    const problem = ruleProblem(row, audience)
    const summary = rule && !problem ? ruleSummary(t, row, formatDate, { formatMoney, nameOf }) : null
    // «Did not order at business»: the label follows the operator of an id rule
    const label = !rule
      ? t('CAMPAIGNS_RULE_UNKNOWN', 'Rule')
      : (rule.kind === 'entity' && row.condition === '<>' ? rule.labelNot(t) : rule.label(t))
    const note = problem && Object.prototype.hasOwnProperty.call(PROBLEM_TEXT, problem) ? PROBLEM_TEXT[problem](t) : null
    return (
      <li
        key={row.type}
        className='odc-campaign-chip-item'
        data-rule-type={row.type}
        data-incomplete={problem ? '' : undefined}
        data-invalid={invalidTypes.includes(row.type) ? '' : undefined}
      >
        <FilterPopover
          icon={ICONS[row.type] || ListFilter}
          label={label}
          value={summary && summary.text !== '—' ? summary.text : undefined}
          popupClassName='odc-campaign-rule-popup'
          defaultOpen={opened.current === row.type}
        >
          {({ close }) => (
            <div className='odc-campaign-rule-popup-body' data-rule-type={row.type}>
              <p className='odc-campaign-rule-lead'>{t('CAMPAIGNS_RULE_LEAD', 'Customers who')}</p>
              {rule
                ? (
                  <RuleEditor
                    rule={rule}
                    row={row}
                    audience={audience}
                    t={t}
                    dateFormat={dateFormat}
                    locale={locale}
                    formatDate={formatDate}
                    nameOf={nameOf}
                    getAudienceOptions={getAudienceOptions}
                    onPatch={(changes) => patch(row.type, changes)}
                    onPickEntity={(id, name) => {
                      onPickEntity?.(row.type, id, name)
                      patch(row.type, { value: id })
                    }}
                  />
                  )
                : <p className='odc-campaign-rule-hint'>{t('CAMPAIGNS_RULE_CANT_EDIT', 'This filter can\'t be edited here.')}</p>}
              {rule?.counts && <p className='odc-campaign-rule-hint'>{COUNTS_NOTE[rule.counts](t)}</p>}
              {note && (
                <p className='odc-campaign-rule-note' data-tone={ERROR_PROBLEMS.includes(problem) ? 'error' : undefined}>{note}</p>
              )}
              <div className='odc-campaign-rule-foot'>
                <Button variant='link' onClick={() => { close(); remove(row) }}>{t('CAMPAIGNS_FILTER_REMOVE_LINK', 'Remove filter')}</Button>
                <Button variant='primary' size='sm' onClick={close}>{t('DONE', 'Done')}</Button>
              </div>
            </div>
          )}
        </FilterPopover>
        <IconButton
          icon={X}
          size='sm'
          label={t('CAMPAIGNS_FILTER_REMOVE', 'Remove filter _rule_').replace('_rule_', () => label)}
          onClick={() => remove(row)}
        />
      </li>
    )
  }

  return (
    <div ref={root} className='odc-campaign-rules'>
      {drawn.length === 0 && (
        <p className='odc-campaign-muted'>{t('CAMPAIGNS_FILTERS_EMPTY', 'No filters yet. Add at least one to choose who receives this campaign.')}</p>
      )}
      <ul className='odc-campaign-filters' aria-label={t('CAMPAIGNS_RULES_BAR', 'Filters')}>
        {drawn.map(renderChip)}
        {menuItems.length > 0 && (
          <li className='odc-campaign-filters-add'>
            <Menu
              label={t('CAMPAIGNS_FILTERS_ADD', 'Add filter')}
              align='start'
              // the editor of the new chip opens by itself: the menu does not take the focus back from it
              finalFocus={() => opened.current === null}
              items={menuItems}
            />
          </li>
        )}
      </ul>
    </div>
  )
}
