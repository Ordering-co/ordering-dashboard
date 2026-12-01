/* eslint-disable import/first */
// `initialChanges` (opt-in) is the add form's saved draft. A new group starts from the defaults with the draft over them,
// and the selections the UI draws (stores, drivers, schedule, advanced logistics) follow it. Nothing is sent to the API.
import React from 'react'
import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ fetch: vi.fn() }))

vi.mock('../../../contexts/SessionContext', () => ({
  useSession: () => [{ token: 'test-token', user: { level: 0, id: 1 } }]
}))
vi.mock('../../../contexts/ApiContext', () => {
  const ordering = { root: 'https://api.test' }
  return { useApi: () => [ordering] }
})
vi.mock('../../../contexts/ToastContext', () => ({
  useToast: () => [{}, { showToast: vi.fn() }],
  ToastType: { Info: 'info', Success: 'success', Error: 'error' }
}))
vi.mock('../../../contexts/LanguageContext', () => ({
  useLanguage: () => [{}, (_key, text) => text]
}))

import { DriversGroupDetails } from '../index'

let ui
const draw = (props = {}) => {
  const UI = (p) => {
    ui = p
    return null
  }
  return render(<DriversGroupDetails UIComponent={UI} driversGroupsState={{ groups: [] }} setDriversGroupsState={vi.fn()} {...props} />)
}

afterEach(() => { ui = null })
globalThis.fetch = mocks.fetch

describe('DriversGroupDetails · initialChanges', () => {
  it('without a draft a new group starts from the defaults, as always', () => {
    draw()
    expect(ui.changesState).toMatchObject({ type: 0, enabled: true, autoassign_max_orders: 5 })
    expect(ui.selectedBusinessIds).toEqual([])
    expect(ui.isScheduleEnabled).toBe(false)
    expect(ui.useAdvanced).toBe(false)
    expect(ui.defaultChanges).toEqual(ui.changesState)
  })

  it('a draft goes over the defaults and the selections follow it, without a request', () => {
    draw({
      initialChanges: {
        name: 'Night shift',
        type: 1,
        business: '[2,5]',
        allowed_paymethods: '[7]',
        driver_companies: '[3]',
        timezone: 'America/Bogota',
        autoassign_amount_drivers: 2,
        orders_group_max_orders: 3
      }
    })
    expect(ui.changesState).toMatchObject({ name: 'Night shift', type: 1, enabled: true, autoassign_max_orders: 5 })
    expect(ui.selectedBusinessIds).toEqual([2, 5])
    expect(ui.selectedPaymethodIds).toEqual([7])
    expect(ui.selectedDriversCompanyIds).toEqual([3])
    expect(ui.isScheduleEnabled).toBe(true)
    expect(ui.useAdvanced).toBe(true)
    expect(mocks.fetch).not.toHaveBeenCalled()
    // the defaults stay apart from the draft: the page measures «unsaved» against them
    expect(ui.defaultChanges).toMatchObject({ type: 0, enabled: true })
    expect(ui.defaultChanges.name).toBeUndefined()
    expect(ui.defaultChanges.type).toBe(0)
  })

  it('an unreadable selection in the draft is an empty one, not a crash', () => {
    draw({ initialChanges: { name: 'x', business: 'not json', drivers: '{"a":1}' } })
    expect(ui.selectedBusinessIds).toEqual([])
    expect(ui.selectedDriverIds).toEqual([])
  })

  it('a restored selection keeps working with the handlers', () => {
    draw({ initialChanges: { business: '[2]' } })
    expect(ui.selectedBusinessIds).toEqual([2])
  })
})
