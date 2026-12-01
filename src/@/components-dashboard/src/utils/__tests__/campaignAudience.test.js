import { describe, expect, it } from 'vitest'

import { businessIdsOf, businessesBody, businessesKey, cleanCondition, cleanConditions } from '../campaignAudience'

describe('cleanCondition · one condition as it travels', () => {
  it('drops every null, undefined and empty key (the API validates a key that is present, only max_date takes null)', () => {
    expect(cleanCondition({
      type: 'orders_count', condition: '>=', value: 3, max_value: null, date_condition: undefined, date: '', max_date: null, days: null, max_days: null
    })).toEqual({ type: 'orders_count', condition: '>=', value: 3 })
  })

  it('keeps a zero and a false-looking value that is a value', () => {
    expect(cleanCondition({ type: 'orders_count', condition: '=', value: 0 })).toEqual({ type: 'orders_count', condition: '=', value: 0 })
    expect(cleanCondition({ type: 'user_last_order_at', date_condition: '><', days: 60, max_days: 0 })).toEqual({
      type: 'user_last_order_at', date_condition: '><', days: 60, max_days: 0
    })
  })

  it('keeps only the keys the API stores: the id and the timestamps of a saved condition do not travel', () => {
    expect(cleanCondition({ id: 4, marketing_campaign_id: 7, created_at: 'x', type: 'loyalty_level', condition: '=', value: 2, extra: true }))
      .toEqual({ type: 'loyalty_level', condition: '=', value: 2 })
  })

  it('a bound is a date or days, never both: days (and max_days) win', () => {
    expect(cleanCondition({ type: 'user_created_at', date_condition: '><', days: 60, date: '2026-01-01 00:00:00', max_days: 30, max_date: '2026-02-01 00:00:00' }))
      .toEqual({ type: 'user_created_at', date_condition: '><', days: 60, max_days: 30 })
    expect(cleanCondition({ type: 'user_created_at', date_condition: '><', date: '2026-01-01 00:00:00', max_date: '2026-02-01 23:59:59' }))
      .toEqual({ type: 'user_created_at', date_condition: '><', date: '2026-01-01 00:00:00', max_date: '2026-02-01 23:59:59' })
  })

  it('is a copy: the row is not touched', () => {
    const row = { type: 'orders_count', condition: '>=', value: 3, date: null }
    const clean = cleanCondition(row)
    expect(clean).not.toBe(row)
    expect(row).toEqual({ type: 'orders_count', condition: '>=', value: 3, date: null })
  })

  it.each([[null], [undefined], ['text'], [7], [[1, 2]]])('%j is an empty condition', (value) => {
    expect(cleanCondition(value)).toEqual({})
  })
})

describe('cleanConditions', () => {
  it('cleans each one and keeps the order', () => {
    expect(cleanConditions([
      { type: 'orders_count', condition: '>=', value: 3, max_value: null },
      { type: 'loyalty_level', condition: '<>', value: 2, id: 1 }
    ])).toEqual([
      { type: 'orders_count', condition: '>=', value: 3 },
      { type: 'loyalty_level', condition: '<>', value: 2 }
    ])
  })

  it('anything that is not a list is an empty one, and what is not an object in it is left out', () => {
    ;[null, undefined, 'x', {}, 7].forEach(value => expect(cleanConditions(value)).toEqual([]))
    expect(cleanConditions([null, { type: 'orders_count' }, 'x'])).toEqual([{ type: 'orders_count' }])
  })
})

describe('the limit to businesses', () => {
  it('businessIdsOf takes ids or the objects the API sends, whole numbers only, without repeats', () => {
    expect(businessIdsOf([12, '15', { id: 18, name: 'Harbor' }, 12, 0, -3, 2.5, 'x', null, undefined, {}])).toEqual([12, 15, 18])
    expect(businessIdsOf(undefined)).toEqual([])
    expect(businessIdsOf('12')).toEqual([])
  })

  it('businessesBody is empty for «all businesses» and an array plus the flag otherwise', () => {
    expect(businessesBody([], true)).toEqual({})
    expect(businessesBody(undefined, undefined)).toEqual({})
    expect(businessesBody([12, 15], false)).toEqual({ businesses: [12, 15], exclude_businesses: false })
    expect(businessesBody([{ id: 12 }], true)).toEqual({ businesses: [12], exclude_businesses: true })
    expect(businessesBody([12], 'true')).toEqual({ businesses: [12], exclude_businesses: false })
  })

  it('businessesKey is empty for «all businesses», whatever the flag, and differs with the ids and the flag', () => {
    expect(businessesKey([], true)).toBe('')
    expect(businessesKey(undefined, false)).toBe('')
    expect(businessesKey([12], false)).not.toBe('')
    expect(businessesKey([12], false)).not.toBe(businessesKey([12], true))
    expect(businessesKey([12], false)).not.toBe(businessesKey([12, 15], false))
    expect(businessesKey([{ id: 12 }], false)).toBe(businessesKey([12], false))
  })
})
