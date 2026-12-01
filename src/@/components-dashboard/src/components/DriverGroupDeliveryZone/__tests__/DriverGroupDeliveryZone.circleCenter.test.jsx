/* eslint-disable import/first */
// The driver group zone controller and the circle that follows each store (`circle_center: 'business'`): what the requests send, what the
// zone of the list holds after a save (the answer of a PUT or POST leaves `circle_center` out).
import React from 'react'
import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  showToast: vi.fn(),
  fetch: vi.fn()
}))

vi.mock('../../../contexts/SessionContext', () => ({
  useSession: () => [{ token: 'test-token' }]
}))
vi.mock('../../../contexts/ApiContext', () => ({
  useApi: () => [{ root: 'https://api.test' }]
}))
vi.mock('../../../contexts/ToastContext', () => ({
  useToast: () => [{}, { showToast: mocks.showToast }],
  ToastType: { Info: 'info', Success: 'success', Error: 'error' }
}))
vi.mock('../../../contexts/LanguageContext', () => ({
  useLanguage: () => [{}, (_key, text) => text]
}))

import { DriverGroupDeliveryZone } from '../index'

const CENTER = { lat: 10, lng: 20 }

let ui
let zone
let zones
let setZoneList
const draw = (savedZone) => {
  ui = null
  zone = savedZone === undefined ? { id: 3, name: 'Zone A', type: 1, data: { center: CENTER, radio: 2 }, circle_center: null } : savedZone
  zones = zone ? [zone] : []
  setZoneList = vi.fn()
  const UI = (props) => {
    ui = props
    return null
  }
  return render(
    <DriverGroupDeliveryZone
      UIComponent={UI}
      drivergroup={{ id: 4 }}
      zone={zone || undefined}
      driverGroupsZones={{ zones }}
      setZoneList={setZoneList}
    />
  )
}

const answer = (result) => mocks.fetch.mockResolvedValue({ json: async () => ({ error: false, result }) })
const change = async (changes) => { await act(async () => { ui.handleChangeFormState(changes) }) }
const sentBody = () => JSON.parse(mocks.fetch.mock.calls[0][1].body)
const savedZones = () => setZoneList.mock.calls[0][0].zones

beforeEach(() => {
  mocks.showToast.mockReset()
  mocks.fetch.mockReset()
  vi.stubGlobal('fetch', mocks.fetch)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('DriverGroupDeliveryZone controller · circle centered on each store', () => {
  it('creates a circle centered on each store with type 1, circle_center business and the radius in km', async () => {
    draw(null)
    await change({ name: 'Near', minimum: '5', price: '2', type: 1, circle_center: 'business', data: { center: CENTER, radio: 3.5 } })
    answer({ id: 9, name: 'Near', type: 1, data: { center: CENTER, radio: 3.5 } })
    await act(async () => { await ui.handleAddDriverGroupDeliveryZone() })
    expect(mocks.fetch.mock.calls[0][0]).toBe('https://api.test/drivergroups/4/deliveryzones')
    expect(mocks.fetch.mock.calls[0][1].method).toBe('POST')
    const body = sentBody()
    expect(body).toMatchObject({ name: 'Near', minimum: '5', price: '2', type: 1, circle_center: 'business', enabled: true })
    expect(JSON.parse(body.data)).toEqual({ center: CENTER, radio: 3.5 })
    // the answer has no circle_center: the zone of the list takes the one that was sent
    expect(savedZones()).toEqual([expect.objectContaining({ id: 9, circle_center: 'business' })])
  })

  it('a new polygon sends no circle_center and is listed without one', async () => {
    draw(null)
    await change({ name: 'Ring', type: 2, data: [{ lat: 1, lng: 1 }] })
    answer({ id: 9, name: 'Ring', type: 2 })
    await act(async () => { await ui.handleAddDriverGroupDeliveryZone() })
    expect(sentBody()).not.toHaveProperty('circle_center')
    expect(savedZones()[0].circle_center).toBeNull()
  })

  it('updating a circle to follow each store sends circle_center business and the zone of the list keeps it', async () => {
    draw()
    await change({ circle_center: 'business', data: { center: CENTER, radio: 6 } })
    answer({ id: 3, name: 'Zone A', type: 1, data: { center: CENTER, radio: 6 } })
    await act(async () => { await ui.handleUpdateDriverGroupDeliveryZone() })
    expect(mocks.fetch.mock.calls[0][0]).toBe('https://api.test/drivergroups/4/deliveryzones/3')
    expect(mocks.fetch.mock.calls[0][1].method).toBe('PUT')
    expect(sentBody()).toEqual({ circle_center: 'business', data: JSON.stringify({ center: CENTER, radio: 6 }) })
    expect(zone.circle_center).toBe('business')
  })

  it('giving the circle back its own center sends fixed', async () => {
    draw({ id: 3, name: 'Zone A', type: 1, data: { center: CENTER, radio: 2 }, circle_center: 'business' })
    await change({ circle_center: 'fixed', data: { center: CENTER, radio: 2 } })
    answer({ id: 3, name: 'Zone A', type: 1 })
    await act(async () => { await ui.handleUpdateDriverGroupDeliveryZone() })
    expect(sentBody().circle_center).toBe('fixed')
    expect(zone.circle_center).toBe('fixed')
  })

  it('leaving the circle for another type resets circle_center in the zone of the list', async () => {
    draw({ id: 3, name: 'Zone A', type: 1, data: { center: CENTER, radio: 2 }, circle_center: 'business' })
    await change({ type: 2, circle_center: null, data: [{ lat: 1, lng: 1 }] })
    answer({ id: 3, name: 'Zone A', type: 2 })
    await act(async () => { await ui.handleUpdateDriverGroupDeliveryZone() })
    expect(sentBody().circle_center).toBeNull()
    expect(zone.circle_center).toBeNull()
  })

  it('what the answer says about circle_center wins', async () => {
    draw()
    await change({ circle_center: 'business', data: { center: CENTER, radio: 6 } })
    answer({ id: 3, circle_center: 'business', type: 1 })
    await act(async () => { await ui.handleUpdateDriverGroupDeliveryZone() })
    expect(zone.circle_center).toBe('business')
  })

  it('a change that does not touch the circle leaves circle_center as it is', async () => {
    draw({ id: 3, name: 'Zone A', type: 1, data: { center: CENTER, radio: 2 }, circle_center: 'business' })
    await change({ price: '4' })
    answer({ id: 3, price: 4 })
    await act(async () => { await ui.handleUpdateDriverGroupDeliveryZone() })
    expect(sentBody()).toEqual({ price: '4' })
    expect(zone.circle_center).toBe('business')
  })
})
