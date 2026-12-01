// redesign CA-B5 (decision 3, decision 7; M-CA2, M-CA9, M-CA12, M-CA13; auditor #3, #5, #6): the pure side of the create form:
// the draft read from the controller's state, what is still missing before «Send», and the overrides of the one POST.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { RULE_TYPES } from '../campaignData'
import {
  AUDIENCE_EMPTY,
  AUDIENCE_TOO_LONG,
  actionOf,
  audienceKey,
  buildOverrides,
  conditionsKey,
  convertRulesForAudience,
  dayOfStamp,
  endOfDay,
  errorTarget,
  fixedOperatorProblem,
  hasText,
  isDirty,
  minEndDay,
  minScheduleDay,
  missingForSend,
  newRule,
  readFailure,
  ruleProblem,
  splitStamp,
  stampOf,
  startOfDay,
  timeSlots,
  toDraft
} from '../campaignDraft'

const READY = {
  name: 'Spring offer',
  channel: 'notification',
  audience: 'fixed',
  conditions: [{ type: 'orders_count', condition: '>', value: 3 }],
  businesses: { ids: [], exclude: false },
  reach: null,
  title: 'Hello',
  body: 'World',
  when: 'asap',
  scheduledAt: null,
  scheduledTime: '00:00',
  enabled: true,
  endAt: null,
  endTime: '00:00',
  isConfigured: true
}
const draftOf = (patch = {}) => ({ ...READY, ...patch })

describe('toDraft · the draft read from the state of the controller', () => {
  const formState = (changes = {}) => ({ loading: false, changes: { enabled: true, conditions: [], status: 'pending', ...changes } })
  const contactState = (changes = {}) => ({ changes })

  it('starts empty, as the controller leaves it in add mode: ASAP, enabled, no rules', () => {
    expect(toDraft(formState(), contactState())).toEqual({
      name: '',
      channel: '',
      audience: '',
      conditions: [],
      businesses: { ids: [], exclude: false },
      reach: null,
      title: '',
      body: '',
      when: 'asap',
      scheduledAt: null,
      scheduledTime: '09:00',
      enabled: true,
      endAt: null,
      endTime: '09:00',
      isConfigured: null
    })
  })

  it('reads the name, the channel, the audience and the message the controller holds', () => {
    const draft = toDraft(
      formState({ name: 'Spring', contact_type: 'sms', audience_type: 'dynamic', contact_data: { title: 'Hi', body: 'Text' } }),
      contactState({ contact_type: 'sms' })
    )
    expect(draft).toMatchObject({ name: 'Spring', channel: 'sms', audience: 'dynamic', title: 'Hi', body: 'Text' })
  })

  it('falls back to the contact state when the form state has not caught up (the message is mirrored in two places)', () => {
    const draft = toDraft(formState(), contactState({ contact_type: 'email', contact_data: { title: 'Subject', body: '<p>Hi</p>' } }))
    expect(draft).toMatchObject({ channel: 'email', title: 'Subject', body: '<p>Hi</p>' })
  })

  it('is «later» when the form holds a scheduled date, and keeps its day and time', () => {
    const draft = toDraft(formState({ scheduled_at: '2026-12-24 09:30:00' }), contactState())
    expect(draft).toMatchObject({ when: 'later', scheduledAt: '2026-12-24 09:30:00', scheduledTime: '09:30' })
  })

  it('takes the choice ASAP / later from the host, even with no date yet (M-CA12)', () => {
    expect(toDraft(formState(), contactState(), { when: 'later' })).toMatchObject({ when: 'later', scheduledAt: null })
    expect(toDraft(formState({ scheduled_at: '2026-12-24 09:30:00' }), contactState(), { when: 'asap' }).when).toBe('asap')
  })

  it('takes the time of day the host kept while there is no date yet', () => {
    expect(toDraft(formState(), contactState(), { scheduledTime: '13:30', endTime: '18:00' })).toMatchObject({ scheduledTime: '13:30', endTime: '18:00' })
  })

  it('keeps the rules the host holds (with the unfinished ones) over the ones of the controller', () => {
    const rows = [{ type: 'orders_count', condition: '>', value: null }]
    expect(toDraft(formState({ conditions: [] }), contactState(), { conditions: rows }).conditions).toEqual(rows)
  })

  it('tells whether the channel is set up only when the editor said so', () => {
    expect(toDraft(formState(), contactState(), { isConfigured: false }).isConfigured).toBe(false)
    expect(toDraft(formState(), contactState(), { isConfigured: true }).isConfigured).toBe(true)
    expect(toDraft(formState(), contactState()).isConfigured).toBeNull()
  })

  it('keeps the dynamic switch off when the form says so, and the end date', () => {
    const draft = toDraft(formState({ enabled: false, end_at: '2027-01-01 00:00:00' }), contactState())
    expect(draft).toMatchObject({ enabled: false, endAt: '2027-01-01 00:00:00' })
  })

  it('survives a controller that has not started (no state at all)', () => {
    expect(() => toDraft(undefined, undefined)).not.toThrow()
    expect(toDraft(undefined, undefined).conditions).toEqual([])
  })
})

describe('missingForSend · what stops the button (M-CA2, M-CA9)', () => {
  it('is empty for a draft that has everything', () => {
    expect(missingForSend(READY)).toEqual([])
  })

  it('asks for the name, the channel, the audience, the title, the body and a rule of an empty draft, in that order', () => {
    expect(missingForSend(draftOf({ name: '', channel: '', audience: '', title: '', body: '', conditions: [] }))).toEqual(['name', 'channel', 'audience', 'title', 'body', 'rules'])
  })

  it('M-CA2: a draft with only a name sends nothing', () => {
    expect(missingForSend(draftOf({ name: 'Only a name', channel: '', audience: '', title: '', body: '' }))).not.toEqual([])
  })

  it.each([
    ['channel', { channel: '' }],
    ['audience', { audience: '' }],
    ['title', { title: '' }],
    ['body', { body: '' }]
  ])('names «%s» when it is missing', (reason, patch) => {
    expect(missingForSend(draftOf(patch))).toEqual([reason])
  })

  it('treats a title or a body of only spaces as missing', () => {
    expect(missingForSend(draftOf({ title: '   ' }))).toEqual(['title'])
    expect(missingForSend(draftOf({ body: ' \n ' }))).toEqual(['body'])
  })

  it('treats the empty paragraph of the email editor as no body, and an image alone as a body', () => {
    expect(missingForSend(draftOf({ channel: 'email', body: '<p><br></p>' }))).toEqual(['body'])
    expect(missingForSend(draftOf({ channel: 'email', body: '<p>&nbsp;</p>' }))).toEqual(['body'])
    expect(missingForSend(draftOf({ channel: 'email', body: '<p><img src="a.png"></p>' }))).toEqual([])
  })

  it('asks to set the channel up only when its editor said it is not (false), never while unknown', () => {
    expect(missingForSend(draftOf({ isConfigured: false }))).toEqual(['setup'])
    expect(missingForSend(draftOf({ isConfigured: null }))).toEqual([])
    expect(missingForSend(draftOf({ isConfigured: undefined }))).toEqual([])
  })

  it('does not ask to set up a channel nobody chose: the channel is the reason', () => {
    expect(missingForSend(draftOf({ channel: '', isConfigured: false }))).toEqual(['channel'])
  })

  it('requires the name: the API refuses a campaign without one', () => {
    expect(missingForSend(draftOf({ name: '' }))).toEqual(['name'])
    expect(missingForSend(draftOf({ name: '   ' }))).toEqual(['name'])
  })

  it('requires a rule: the API refuses a campaign without one', () => {
    expect(missingForSend(draftOf({ conditions: [] }))).toEqual(['rules'])
    expect(missingForSend(draftOf({ audience: 'dynamic', endAt: '2026-12-24 09:00:00', conditions: [] }))).toEqual(['rules'])
  })

  it('requires the end date of a dynamic campaign, and not of a fixed one', () => {
    expect(missingForSend(draftOf({ audience: 'dynamic', endAt: null }))).toEqual(['end_date'])
    expect(missingForSend(draftOf({ audience: 'dynamic', endAt: '2026-12-24 09:00:00' }))).toEqual([])
    expect(missingForSend(draftOf({ audience: 'fixed', endAt: null }))).toEqual([])
  })

  it('asks for the date of a scheduled fixed campaign', () => {
    expect(missingForSend(draftOf({ when: 'later', scheduledAt: null }))).toEqual(['schedule_date'])
    expect(missingForSend(draftOf({ when: 'later', scheduledAt: '2026-12-24 00:00:00' }))).toEqual([])
  })

  it('does not ask for a date of ASAP, nor of a dynamic campaign', () => {
    expect(missingForSend(draftOf({ when: 'asap', scheduledAt: null }))).toEqual([])
    expect(missingForSend(draftOf({ audience: 'dynamic', when: 'later', scheduledAt: null, endAt: '2026-12-24 09:00:00' }))).toEqual([])
  })

  it('asks to finish a rule that has no number', () => {
    expect(missingForSend(draftOf({ conditions: [{ type: 'orders_count', condition: '>', value: null }] }))).toEqual(['rule_incomplete'])
  })

  it('asks to finish a rule that has no operator, no date or half a range', () => {
    expect(missingForSend(draftOf({ conditions: [{ type: 'orders_count', value: 3 }] }))).toEqual(['rule_incomplete'])
    expect(missingForSend(draftOf({ conditions: [{ type: 'user_created_at', date_condition: '<', date: null, max_date: null }] }))).toEqual(['rule_incomplete'])
    expect(missingForSend(draftOf({ conditions: [{ type: 'user_created_at', date_condition: '><', date: '2026-01-01 00:00:00', max_date: null }] }))).toEqual(['rule_incomplete'])
  })

  it('asks to finish a range that ends before it starts, but a single whole day (00:00:00 to 23:59:59) is a real range', () => {
    const backwards = { type: 'user_last_order_at', date_condition: '><', date: '2026-01-02 00:00:00', max_date: '2026-01-01 23:59:59' }
    const sameDay = { type: 'user_last_order_at', date_condition: '><', date: '2026-01-01 00:00:00', max_date: '2026-01-01 23:59:59' }
    expect(missingForSend(draftOf({ conditions: [backwards] }))).toEqual(['rule_incomplete'])
    expect(missingForSend(draftOf({ conditions: [sameDay] }))).toEqual([])
  })

  it('a fixed audience still refuses a date written as an exact instant («=» or «<>»), and only a date', () => {
    expect(missingForSend(draftOf({ conditions: [{ type: 'user_created_at', date_condition: '=', date: '2026-01-01 00:00:00' }] }))).toEqual(['rule_fixed_operator'])
    expect(missingForSend(draftOf({ conditions: [{ type: 'user_created_at', date_condition: '<>', date: '2026-01-01 00:00:00' }] }))).toEqual(['rule_fixed_operator'])
  })

  it('«=» on a count or an id is NOT a problem (it is the main operator of an id rule), and «>» on a date is not either', () => {
    expect(missingForSend(draftOf({ conditions: [{ type: 'orders_count', condition: '=', value: 2 }] }))).toEqual([])
    expect(missingForSend(draftOf({ conditions: [{ type: 'ordered_at_business', condition: '=', value: 12 }] }))).toEqual([])
    expect(missingForSend(draftOf({ conditions: [{ type: 'user_created_at', date_condition: '>', date: '2026-01-01 00:00:00' }] }))).toEqual([])
    expect(missingForSend(draftOf({ conditions: [{ type: 'orders_count', condition: '>=', value: 1, date_condition: '>', date: '2026-01-01 00:00:00' }] }))).toEqual([])
  })

  it('a dynamic audience is not held to the fixed checks', () => {
    const exact = { type: 'user_created_at', date_condition: '=', days: 3 }
    expect(missingForSend(draftOf({ audience: 'dynamic', endAt: '2026-12-24 09:00:00', conditions: [exact] }))).toEqual([])
  })

  it('a fixed audience that reaches nobody cannot be sent: «no_match», once the rest is ready', () => {
    expect(missingForSend(draftOf({ reach: 0 }))).toEqual(['no_match'])
    expect(missingForSend(draftOf({ reach: 1 }))).toEqual([])
    expect(missingForSend(draftOf({ reach: null }))).toEqual([])
  })

  it('a dynamic audience that reaches nobody NOW can still be created (people match later)', () => {
    expect(missingForSend(draftOf({ audience: 'dynamic', endAt: '2026-12-24 09:00:00', reach: 0 }))).toEqual([])
  })

  it('«no_match» needs a rule: with none the reason is «rules»', () => {
    expect(missingForSend(draftOf({ conditions: [], reach: 0 }))).toEqual(['rules'])
  })

  it('lists every reason, in the order of the form', () => {
    const everything = draftOf({
      channel: 'sms',
      isConfigured: false,
      audience: 'fixed',
      title: '',
      body: '',
      when: 'later',
      scheduledAt: null,
      conditions: [{ type: 'orders_count', condition: '>', value: null }, { type: 'user_created_at', date_condition: '=', date: '2026-01-01 00:00:00' }]
    })
    expect(missingForSend({ ...everything, reach: 0 })).toEqual(['setup', 'title', 'body', 'schedule_date', 'rule_incomplete', 'rule_fixed_operator', 'no_match'])
  })
})

describe('ruleProblem · why a rule is not finished', () => {
  it.each([
    [{ type: 'orders_count', condition: '>', value: 0 }, null],
    [{ type: 'orders_count', condition: '>', value: 7 }, null],
    [{ type: 'orders_count', condition: '<', value: 1 }, null],
    [{ type: 'orders_count', condition: '>', value: null }, 'number'],
    [{ type: 'orders_count', condition: '>', value: '' }, 'number'],
    [{ type: 'orders_count', condition: '>', value: NaN }, 'number'],
    [{ type: 'orders_count', condition: '<', value: 0 }, 'number'],
    [{ type: 'orders_count', condition: '>', value: -1 }, 'number'],
    [{ type: 'orders_count', value: 3 }, 'operator'],
    [{ type: 'user_created_at', date_condition: '<', date: '2026-01-01 00:00:00', max_date: null }, null],
    [{ type: 'user_created_at', date_condition: '<', date: null, max_date: null }, 'date'],
    [{ type: 'user_created_at', date_condition: '><', date: '2026-01-01 00:00:00', max_date: '2026-02-01 00:00:00' }, null],
    [{ type: 'user_created_at', date_condition: '><', date: null, max_date: null }, 'range'],
    [{ type: 'user_created_at', date_condition: '><', date: '2026-01-01 00:00:00', max_date: null }, 'range'],
    [{ type: 'user_created_at', date_condition: '><', date: '2026-01-01 00:00:00', max_date: '2026-01-01 00:00:00' }, 'range_order'],
    [{ type: 'user_created_at', date_condition: '><', date: '2026-01-01 00:00:00', max_date: '2026-01-01 23:59:59' }, null],
    [{ type: 'user_created_at', date_condition: '><', date: '2026-02-01 00:00:00', max_date: '2026-01-01 23:59:59' }, 'range_order'],
    [{ type: 'user_created_at', date: '2026-01-01 00:00:00' }, 'operator']
  ])('%j → %s', (condition, problem) => {
    expect(ruleProblem(condition)).toBe(problem)
  })

  it('calls a type it does not know «unknown» (it cannot be edited here, so it cannot be finished here)', () => {
    expect(ruleProblem({ type: 'something_else' })).toBe('unknown')
  })
})

describe('ruleProblem · the new types', () => {
  it.each([
    // count and money: any of the seven operators, from zero ("never ordered" is a rule), and a between needs two numbers
    [{ type: 'orders_count', condition: '=', value: 0 }, null],
    [{ type: 'orders_count', condition: '<=', value: 0 }, null],
    [{ type: 'orders_count', condition: '<>', value: 2 }, null],
    [{ type: 'orders_count', condition: '>=', value: 3 }, null],
    [{ type: 'orders_count', condition: '><', value: 2, max_value: 5 }, null],
    [{ type: 'orders_count', condition: '><', value: 2 }, 'number_range'],
    [{ type: 'orders_count', condition: '><', value: 2, max_value: 2 }, 'number_order'],
    [{ type: 'orders_count', condition: '><', value: 5, max_value: 2 }, 'number_order'],
    [{ type: 'orders_count', condition: '>=', value: 1.5 }, 'number'],
    [{ type: 'orders_total', condition: '>=', value: 200 }, null],
    [{ type: 'orders_total', condition: '><', value: 100, max_value: 500 }, null],
    [{ type: 'average_ticket', condition: '<', value: 0 }, 'number'],
    [{ type: 'average_ticket', condition: '<', value: 1 }, null],
    // the birthday is within a year
    [{ type: 'days_to_birthday', condition: '<=', value: 0 }, null],
    [{ type: 'days_to_birthday', condition: '<=', value: 365 }, null],
    [{ type: 'days_to_birthday', condition: '<=', value: 366 }, 'number'],
    // an id rule: has / has not and an id
    [{ type: 'ordered_at_business', condition: '=', value: 12 }, null],
    [{ type: 'ordered_product', condition: '<>', value: 884 }, null],
    [{ type: 'loyalty_level', condition: '=', value: 2 }, null],
    [{ type: 'ordered_category', condition: '=' }, 'entity'],
    [{ type: 'ordered_in_delivery_zone', condition: '=', value: 0 }, 'entity'],
    [{ type: 'ordered_in_delivery_zone', value: 7 }, 'operator'],
    // a time limit over the orders: absent is fine, begun has to be finished
    [{ type: 'orders_count', condition: '>=', value: 3, date_condition: '>=', date: '2026-01-01 00:00:00' }, null],
    [{ type: 'orders_count', condition: '>=', value: 3, date_condition: '>=' }, 'date'],
    [{ type: 'orders_count', condition: '>=', value: 3, date_condition: '><', date: '2026-01-01 00:00:00' }, 'range'],
    [{ type: 'ordered_at_business', condition: '=', value: 12, date_condition: '><', date: '2026-01-01 00:00:00', max_date: '2026-01-31 23:59:59' }, null],
    // a type without a time limit ignores the fields of one
    [{ type: 'loyalty_level', condition: '=', value: 2, date_condition: '>=' }, null]
  ])('%j → %s', (condition, problem) => {
    expect(ruleProblem(condition)).toBe(problem)
  })

  it.each([
    [{ type: 'user_created_at', date_condition: '>=', days: 30 }, null],
    [{ type: 'user_created_at', date_condition: '<', days: 60 }, null],
    [{ type: 'user_created_at', date_condition: '>=' }, 'days'],
    [{ type: 'user_created_at', date_condition: '>=', days: 0 }, 'days'],
    [{ type: 'user_created_at', date_condition: '>=', days: 3651 }, 'days'],
    [{ type: 'user_created_at', date_condition: '>=', days: 2.5 }, 'days'],
    // the days of a dynamic audience, not the dates of a fixed one
    [{ type: 'user_created_at', date_condition: '>=', date: '2026-01-01 00:00:00' }, 'days'],
    [{ type: 'user_last_order_at', date_condition: '><', days: 60, max_days: 30 }, null],
    [{ type: 'user_last_order_at', date_condition: '><', days: 60, max_days: 0 }, null],
    [{ type: 'user_last_order_at', date_condition: '><', days: 60 }, 'days_range'],
    [{ type: 'user_last_order_at', date_condition: '><', days: 30, max_days: 30 }, 'days_order'],
    [{ type: 'user_last_order_at', date_condition: '><', days: 30, max_days: 45 }, 'days_order'],
    [{ type: 'orders_count', condition: '>=', value: 3, date_condition: '>=', days: 30 }, null],
    [{ type: 'orders_count', condition: '>=', value: 3, date_condition: '>=' }, 'days']
  ])('dynamic · %j → %s', (condition, problem) => {
    expect(ruleProblem(condition, 'dynamic')).toBe(problem)
  })

  it('a fixed audience wants dates and a dynamic one wants days: the same row is not finished for the other', () => {
    const relative = { type: 'user_created_at', date_condition: '>=', days: 30 }
    expect(ruleProblem(relative, 'fixed')).toBe('date')
    expect(ruleProblem(relative)).toBe('date')
    expect(ruleProblem(relative, 'dynamic')).toBeNull()
  })
})

describe('newRule · a new rule is unfinished and has no null key', () => {
  const rule = (type) => RULE_TYPES.find(item => item.type === type)

  it.each([
    ['orders_count', { type: 'orders_count', condition: '>=' }],
    ['orders_total', { type: 'orders_total', condition: '>=' }],
    ['average_ticket', { type: 'average_ticket', condition: '>=' }],
    ['days_to_birthday', { type: 'days_to_birthday', condition: '<=' }],
    ['ordered_at_business', { type: 'ordered_at_business', condition: '=' }],
    ['loyalty_level', { type: 'loyalty_level', condition: '=' }],
    ['user_created_at', { type: 'user_created_at', date_condition: '>=' }],
    ['user_last_order_at', { type: 'user_last_order_at', date_condition: '<' }],
    ['user_last_open_cart_at', { type: 'user_last_open_cart_at', date_condition: '>=' }]
  ])('%s', (type, expected) => {
    const row = newRule(rule(type))
    expect(row).toEqual(expected)
    expect(Object.values(row).every(value => value !== null && value !== undefined)).toBe(true)
    expect(ruleProblem(row)).not.toBeNull()
  })

  it('every type has one, and the controller gets none of them until it is finished', () => {
    RULE_TYPES.forEach(item => {
      const row = newRule(item)
      expect(row.type).toBe(item.type)
      expect(['operator', 'number', 'entity', 'date', 'days', 'range']).toContain(ruleProblem(row))
    })
  })
})

describe('the end of a day is the whole day', () => {
  it('writes the first and the last second of a day, and reads the day back', () => {
    expect(startOfDay('2026-10-31')).toBe('2026-10-31 00:00:00')
    expect(endOfDay('2026-10-31')).toBe('2026-10-31 23:59:59')
    expect(startOfDay(null)).toBeNull()
    expect(endOfDay('')).toBeNull()
    expect(dayOfStamp('2026-10-31 23:59:59')).toBe('2026-10-31')
    expect(dayOfStamp(null)).toBeNull()
    expect(dayOfStamp('short')).toBeNull()
  })
})

describe('convertRulesForAudience · dates are days for a fixed audience and a number of days for a dynamic one', () => {
  const fixedRows = [
    { type: 'orders_count', condition: '>=', value: 3, date_condition: '><', date: '2026-01-01 00:00:00', max_date: '2026-01-31 23:59:59' },
    { type: 'user_created_at', date_condition: '<', date: '2026-01-01 00:00:00' },
    { type: 'loyalty_level', condition: '=', value: 2 },
    { type: 'orders_total', condition: '>=', value: 5 }
  ]

  it('changing between fixed and dynamic drops the dates and the days (the operator stays) and touches nothing else', () => {
    expect(convertRulesForAudience(fixedRows, 'fixed', 'dynamic')).toEqual([
      { type: 'orders_count', condition: '>=', value: 3, date_condition: '><' },
      { type: 'user_created_at', date_condition: '<' },
      { type: 'loyalty_level', condition: '=', value: 2 },
      { type: 'orders_total', condition: '>=', value: 5 }
    ])
    expect(convertRulesForAudience([{ type: 'user_created_at', date_condition: '>=', days: 30, max_days: 10 }], 'dynamic', 'fixed'))
      .toEqual([{ type: 'user_created_at', date_condition: '>=' }])
    expect(convertRulesForAudience(fixedRows, '', 'dynamic')[1]).toEqual({ type: 'user_created_at', date_condition: '<' })
  })

  it('keeps the same list when the audience is still of the same kind (no audience counts as fixed), and never mutates', () => {
    expect(convertRulesForAudience(fixedRows, 'fixed', 'fixed')).toBe(fixedRows)
    expect(convertRulesForAudience(fixedRows, '', 'fixed')).toBe(fixedRows)
    expect(convertRulesForAudience(fixedRows, 'dynamic', 'dynamic')).toBe(fixedRows)
    const before = JSON.stringify(fixedRows)
    convertRulesForAudience(fixedRows, 'fixed', 'dynamic')
    expect(JSON.stringify(fixedRows)).toBe(before)
  })
})

describe('conditionsKey and audienceKey · what was counted against what the form holds', () => {
  it('ignores null keys, the order of the keys and what the API never stores', () => {
    const a = [{ type: 'orders_count', condition: '>=', value: 3, date_condition: null }]
    const b = [{ value: 3, condition: '>=', type: 'orders_count', id: 9, created_at: 'x' }]
    expect(conditionsKey(a)).toBe(conditionsKey(b))
    expect(conditionsKey([{ type: 'orders_count', condition: '>=', value: 4 }])).not.toBe(conditionsKey(a))
    expect(conditionsKey(undefined)).toBe(conditionsKey([]))
  })

  it('the business limit is part of the key, but «all businesses» (no ids) is the same whatever the mode', () => {
    const rules = [{ type: 'orders_count', condition: '>=', value: 3 }]
    expect(audienceKey(rules, [12], false)).not.toBe(audienceKey(rules, [], false))
    expect(audienceKey(rules, [12], false)).not.toBe(audienceKey(rules, [12], true))
    expect(audienceKey(rules, [12, 15], false)).not.toBe(audienceKey(rules, [12], false))
    expect(audienceKey(rules, [], true)).toBe(audienceKey(rules, [], false))
    expect(audienceKey(rules, undefined, undefined)).toBe(audienceKey(rules, [], false))
  })
})

describe('fixedOperatorProblem · only a date written as an exact instant', () => {
  it.each([
    [{ type: 'user_created_at', date_condition: '=' }, 'date'],
    [{ type: 'user_created_at', date_condition: '<>' }, 'date'],
    [{ type: 'orders_count', condition: '>=', value: 1, date_condition: '=' }, 'date'],
    [{ type: 'user_created_at', date_condition: '>' }, null],
    [{ type: 'user_created_at', date_condition: '>=' }, null],
    [{ type: 'user_created_at', date_condition: '<' }, null],
    [{ type: 'user_created_at', date_condition: '><' }, null],
    [{ type: 'orders_count', condition: '=' }, null],
    [{ type: 'ordered_at_business', condition: '=', value: 12 }, null],
    [{ type: 'loyalty_level', condition: '<>', value: 2 }, null],
    [null, null],
    [undefined, null]
  ])('%j → %s', (condition, problem) => {
    expect(fixedOperatorProblem(condition)).toBe(problem)
  })
})

describe('buildOverrides · the one POST sends only the fields of the chosen audience (M-CA13)', () => {
  it('fixed + ASAP: no end date, no scheduled date, pending, enabled', () => {
    const overrides = buildOverrides(draftOf({ audience: 'fixed', when: 'asap', scheduledAt: '2026-12-24 00:00:00', endAt: '2027-01-01 00:00:00' }))
    expect(overrides).toEqual({ end_at: undefined, enabled: true, scheduled_at: undefined, status: 'pending' })
    expect(Object.keys(overrides)).toEqual(expect.arrayContaining(['end_at', 'scheduled_at']))
  })

  it('fixed + later: the scheduled date and the «scheduled» status, no end date', () => {
    expect(buildOverrides(draftOf({ audience: 'fixed', when: 'later', scheduledAt: '2026-12-24 09:30:00', endAt: '2027-01-01 00:00:00' }))).toEqual({
      end_at: undefined,
      enabled: true,
      scheduled_at: '2026-12-24 09:30:00',
      status: 'scheduled'
    })
  })

  it('fixed is always enabled, whatever the dynamic switch said before', () => {
    expect(buildOverrides(draftOf({ audience: 'fixed', enabled: false })).enabled).toBe(true)
  })

  it('dynamic: no scheduled date, pending, and the end date only when there is one', () => {
    expect(buildOverrides(draftOf({ audience: 'dynamic', scheduledAt: '2026-12-24 00:00:00', when: 'later' }))).toEqual({
      scheduled_at: undefined,
      status: 'pending',
      end_at: undefined,
      enabled: true
    })
    expect(buildOverrides(draftOf({ audience: 'dynamic', endAt: '2027-01-01 18:00:00' }))).toEqual({
      scheduled_at: undefined,
      status: 'pending',
      end_at: '2027-01-01 18:00:00',
      enabled: true
    })
  })

  it('dynamic keeps the switch the user chose, off included (auditor #6)', () => {
    expect(buildOverrides(draftOf({ audience: 'dynamic', enabled: false })).enabled).toBe(false)
    expect(buildOverrides(draftOf({ audience: 'dynamic', enabled: true })).enabled).toBe(true)
  })

  it('«all businesses» sends no limit, and the keys are undefined so a stale one never travels', () => {
    const overrides = buildOverrides(draftOf({ businesses: { ids: [], exclude: true } }))
    expect(overrides).toHaveProperty('businesses', undefined)
    expect(overrides).toHaveProperty('exclude_businesses', undefined)
    expect(Object.keys(overrides)).toEqual(expect.arrayContaining(['businesses', 'exclude_businesses']))
  })

  it('a limit to businesses rides along as the ids (an array) and the flag, for fixed and dynamic', () => {
    expect(buildOverrides(draftOf({ audience: 'fixed', businesses: { ids: [12, 15], exclude: false } }))).toMatchObject({ businesses: [12, 15], exclude_businesses: false })
    expect(buildOverrides(draftOf({ audience: 'dynamic', businesses: { ids: [12], exclude: true } }))).toMatchObject({ businesses: [12], exclude_businesses: true })
    expect(buildOverrides(draftOf({ audience: '', businesses: { ids: [12], exclude: true } }))).toEqual({ businesses: [12], exclude_businesses: true })
  })

  it('force travels only when the person confirmed «Send anyway», for any audience', () => {
    expect(buildOverrides(draftOf({ audience: 'fixed' }))).not.toHaveProperty('force')
    expect(buildOverrides(draftOf({ audience: 'fixed' }), { force: false })).not.toHaveProperty('force')
    expect(buildOverrides(draftOf({ audience: 'fixed' }), { force: true })).toMatchObject({ force: true, status: 'pending', enabled: true })
    expect(buildOverrides(draftOf({ audience: 'fixed', when: 'later', scheduledAt: '2026-12-24 09:30:00' }), { force: true })).toMatchObject({ force: true, status: 'scheduled' })
    expect(buildOverrides(draftOf({ audience: 'dynamic', endAt: '2027-01-01 18:00:00' }), { force: true })).toMatchObject({ force: true, end_at: '2027-01-01 18:00:00' })
    expect(buildOverrides(draftOf({ audience: '' }), { force: true })).toMatchObject({ force: true })
  })

  it('writes an undefined key (not a missing one), so the controller drops the stale value from the body', () => {
    const overrides = buildOverrides(draftOf({ audience: 'dynamic' }))
    expect('scheduled_at' in overrides).toBe(true)
    expect(overrides.scheduled_at).toBeUndefined()
    expect('end_at' in overrides).toBe(true)
  })
})

describe('actionOf · what the one button does', () => {
  it.each([
    [{ audience: 'fixed', when: 'asap' }, 'send'],
    [{ audience: 'fixed', when: 'later' }, 'schedule'],
    [{ audience: 'dynamic', when: 'asap' }, 'create'],
    [{ audience: 'dynamic', when: 'later' }, 'create'],
    [{ audience: '', when: 'asap' }, 'create']
  ])('%j → %s', (patch, action) => {
    expect(actionOf(draftOf(patch))).toBe(action)
  })
})

describe('isDirty · as soon as any field has a value', () => {
  it('is false for the empty draft and for a choice alone', () => {
    expect(isDirty(draftOf({ name: '', title: '', body: '', conditions: [], scheduledAt: null, endAt: null }))).toBe(false)
  })

  it.each([
    ['name', { name: 'a' }],
    ['title', { title: 'a' }],
    ['body', { body: 'a' }],
    ['a rule', { conditions: [{ type: 'orders_count', condition: '>', value: null }] }],
    ['a scheduled date', { scheduledAt: '2026-12-24 00:00:00' }],
    ['an end date', { endAt: '2027-01-01 00:00:00' }]
  ])('is true with %s', (_label, patch) => {
    expect(isDirty(draftOf({ name: '', title: '', body: '', conditions: [], scheduledAt: null, endAt: null, ...patch }))).toBe(true)
  })

  it('does not count the empty paragraph of the email editor as typing', () => {
    expect(isDirty(draftOf({ name: '', title: '', body: '<p><br></p>', conditions: [], scheduledAt: null, endAt: null }))).toBe(false)
  })

  it('does not count spaces as typing', () => {
    expect(isDirty(draftOf({ name: '  ', title: '', body: '', conditions: [], scheduledAt: null, endAt: null }))).toBe(false)
  })
})

describe('hasText', () => {
  it.each([
    ['', false],
    [null, false],
    [undefined, false],
    ['   ', false],
    ['<p><br></p>', false],
    ['<p>&nbsp;</p>', false],
    ['<div> </div>', false],
    ['Hello', true],
    ['<p>Hello</p>', true],
    ['<p><img src="a.png"></p>', true],
    [0, true]
  ])('%j → %s', (value, expected) => {
    expect(hasText(value)).toBe(expected)
  })
})

describe('conditionsKey · the identity of a list of rules', () => {
  it('ignores the order of the keys and the keys that are null (the controller deletes them in place before it counts)', () => {
    const a = [{ type: 'user_created_at', date_condition: '<', date: '2026-01-01 00:00:00', max_date: null }]
    const b = [{ date: '2026-01-01 00:00:00', date_condition: '<', type: 'user_created_at' }]
    expect(conditionsKey(a)).toBe(conditionsKey(b))
  })

  it('tells two different lists apart', () => {
    expect(conditionsKey([{ type: 'orders_count', condition: '>', value: 1 }])).not.toBe(conditionsKey([{ type: 'orders_count', condition: '>', value: 2 }]))
    expect(conditionsKey([])).not.toBe(conditionsKey([{ type: 'orders_count', condition: '>', value: 1 }]))
  })

  it('treats anything that is not a list as an empty one', () => {
    expect(conditionsKey(undefined)).toBe(conditionsKey([]))
    expect(conditionsKey(null)).toBe(conditionsKey([]))
  })
})

describe('time and date helpers', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 9, 9, 15, 45, 0)) // 9 October 2026, local
  })
  afterEach(() => vi.useRealTimers())

  it('offers the day in 30-minute steps, 48 slots from 00:00 to 23:30', () => {
    const slots = timeSlots()
    expect(slots).toHaveLength(48)
    expect(slots[0]).toBe('00:00')
    expect(slots[1]).toBe('00:30')
    expect(slots[47]).toBe('23:30')
  })

  it('writes a stamp as the API takes it, and reads it back', () => {
    expect(stampOf('2026-12-24', '09:30')).toBe('2026-12-24 09:30:00')
    expect(splitStamp('2026-12-24 09:30:00')).toEqual({ day: '2026-12-24', time: '09:30' })
    expect(splitStamp(null)).toEqual({ day: null, time: null })
    expect(splitStamp('')).toEqual({ day: null, time: null })
  })

  it('a stamp read back with a time that is not on the grid keeps it as it is', () => {
    expect(splitStamp('2026-12-24 09:17:00').time).toBe('09:17')
  })

  it('the first day to schedule is tomorrow (today\'s getMinDate), the first end day is today', () => {
    expect(minScheduleDay()).toBe('2026-10-10')
    expect(minEndDay()).toBe('2026-10-09')
  })
})

describe('errorTarget · the code says where a refusal belongs (compared by prefix, never whole)', () => {
  it.each([
    [AUDIENCE_TOO_LONG, { section: 'force' }],
    [AUDIENCE_EMPTY, { section: 'audience' }],
    ['conditions.0.condition.in', { section: 'rules', index: 0 }],
    ['conditions.12.max_value.gt', { section: 'rules', index: 12 }],
    ['conditions.2.condition.app\\rules\\marketingaudienceidoperator', { section: 'rules', index: 2 }],
    ['conditions.1.days.prohibits', { section: 'rules', index: 1 }],
    ['conditions.required', { section: 'rules' }],
    ['conditions.min', { section: 'rules' }],
    ['businesses.0.exists', { section: 'businesses' }],
    ['businesses.array', { section: 'businesses' }],
    ['exclude_businesses.boolean', { section: 'businesses' }],
    ['audience_type.in', { section: 'audience' }],
    ['name.required', { section: 'name' }],
    ['contact_type.in', { section: 'channel' }],
    ['marketing_campaign.email_settings_missing', { section: 'channel' }],
    ['marketing_campaign.sms_settings_missing', { section: 'channel' }],
    ['marketing_campaign.notification_settings_missing', { section: 'channel' }],
    ['end_at.required_if', { section: 'delivery' }],
    ['scheduled_at.date_format', { section: 'delivery' }],
    ['contact_data.required', { section: 'message' }],
    ['marketing_campaign.register_failed', { section: 'general' }],
    ['marketing_campaign.canceled', { section: 'general' }],
    ['marketing_campaign.contact_type_locked', { section: 'general' }],
    ['marketing_campaign.not_found', { section: 'general' }],
    ['something.unknown', { section: 'general' }],
    [null, { section: 'general' }],
    [undefined, { section: 'general' }]
  ])('%s → %j', (code, target) => {
    expect(errorTarget(code)).toEqual(target)
  })
})

describe('readFailure · a refusal sorted by where it belongs', () => {
  it('a large audience, alone, is the question «Send anyway», not an error', () => {
    expect(readFailure(['Too long'], [AUDIENCE_TOO_LONG])).toEqual({ force: true, general: [], sections: {}, rules: { general: [], byIndex: {} } })
    // whatever the text (or a mismatch of lengths): the code is the answer
    expect(readFailure(['a', 'b'], [AUDIENCE_TOO_LONG]).force).toBe(true)
    expect(readFailure('Too long', [AUDIENCE_TOO_LONG]).force).toBe(true)
  })

  it('a large audience with anything else is shown as the errors it comes with, not asked about', () => {
    const read = readFailure(['Too long', 'The name is required.'], [AUDIENCE_TOO_LONG, 'name.required'])
    expect(read.force).toBe(false)
    expect(read.sections).toEqual({ name: ['The name is required.'] })
  })

  it('puts each message with its code: fields, rules by their position in the list that was sent, the audience, businesses', () => {
    const read = readFailure(
      ['The name is required.', 'The selected condition is invalid.', 'The value must be an integer.', 'Pick a business.', 'No customers match.', 'Could not save.'],
      ['name.required', 'conditions.0.condition.in', 'conditions.2.value.integer', 'businesses.0.exists', AUDIENCE_EMPTY, 'marketing_campaign.register_failed']
    )
    expect(read).toEqual({
      force: false,
      general: ['Could not save.'],
      sections: { name: ['The name is required.'], businesses: ['Pick a business.'], audience: ['No customers match.'] },
      rules: { general: [], byIndex: { 0: ['The selected condition is invalid.'], 2: ['The value must be an integer.'] } }
    })
  })

  it('a refusal of the list of rules as a whole (no position) is kept apart from the ones of a rule', () => {
    expect(readFailure(['The conditions field is required.'], ['conditions.required']).rules).toEqual({ general: ['The conditions field is required.'], byIndex: {} })
  })

  it('two messages for one rule are both kept', () => {
    const read = readFailure(['one', 'two'], ['conditions.1.value.integer', 'conditions.1.value.min'])
    expect(read.rules.byIndex).toEqual({ 1: ['one', 'two'] })
  })

  it('without codes, or with codes that do not line up with the messages, everything is for the dialog', () => {
    expect(readFailure(['Invalid audience'], undefined).general).toEqual(['Invalid audience'])
    expect(readFailure(['Invalid audience'], []).general).toEqual(['Invalid audience'])
    expect(readFailure(['a', 'b'], ['name.required']).general).toEqual(['a', 'b'])
    expect(readFailure(['a', 'b'], ['name.required']).sections).toEqual({})
  })

  it('reads the text as the API may send it: a string, a list, a list of lists, or nothing', () => {
    expect(readFailure('Something failed', undefined).general).toEqual(['Something failed'])
    expect(readFailure([['a'], ['b']], undefined).general).toEqual(['a', 'b'])
    expect(readFailure(null, undefined).general).toEqual([])
    expect(readFailure(['', '  '], undefined).general).toEqual([])
  })
})
