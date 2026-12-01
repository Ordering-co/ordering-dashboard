/* eslint-disable import/first */
// Delivery zone editor (data layer): a saved zone is read when it opens (`distance_pricing`, `circle_center`, `price_percentage_of` and
// this store's `link` only come with `params`), the body of the update and the create carries those fields as they are, and the zone of
// the editor takes what the answer of a save says (the API leaves the fields out of a zone while they are null).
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
  useLanguage: () => [{}, (key, text) => text]
}))

import { BusinessDeliveryZone } from '../index'

const DETAIL_URL = (businessId, zoneId) =>
  `https://api.test/business/${businessId}/deliveryzones/${zoneId}?params=business,businesses,distance_pricing,circle_center,price_percentage_of,link`
const PER_KM = { included_km: 3, rounding: 'proportional', tiers: [{ up_to_km: null, type: 'per_km', amount: 10 }] }
const NO_SURCHARGE = { included_km: 0, tiers: [] }
const CIRCLE = { center: { lat: 19.4, lng: -99.1 }, radio: 5 }
const EMPTY_LINK = {
  price: null, minimum: null, price_percentage: null, recipient: null, enabled: null, snooze_until: null, distance_pricing: null, price_percentage_of: null
}

let ui
let handleSuccessUpdate
let onClose
const UI = (props) => {
  ui = props
  return null
}
const element = (zone, business) => (
  <BusinessDeliveryZone UIComponent={UI} business={business} zone={zone} handleSuccessUpdate={handleSuccessUpdate} onClose={onClose} />
)
// renders the controller and lets the read of the zone finish
const mount = async (zone, business = { id: 7, zones: zone ? [zone] : [] }) => {
  let view
  await act(async () => { view = render(element(zone, business)) })
  return { ...view, business, rerenderWith: (nextZone, nextBusiness = business) => view.rerender(element(nextZone, nextBusiness)) }
}

// answers by method: an object is the content, a function gets (url, options)
const serve = (handlers) => {
  mocks.fetch.mockImplementation(async (url, options = {}) => {
    const handler = handlers[options.method || 'GET']
    const content = typeof handler === 'function' ? handler(url, options) : handler
    return { json: async () => content }
  })
}
const calls = (method) => mocks.fetch.mock.calls.filter(([, options]) => (options?.method || 'GET') === method)
const sentBody = (method) => JSON.parse(calls(method)[0][1].body)
const deferred = () => {
  let finish
  const promise = new Promise(resolve => { finish = resolve })
  return { promise, resolve: finish }
}

beforeEach(() => {
  mocks.showToast.mockReset()
  mocks.fetch.mockReset()
  handleSuccessUpdate = vi.fn()
  onClose = vi.fn()
  ui = null
  vi.stubGlobal('fetch', mocks.fetch)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('BusinessDeliveryZone controller · the detail of a saved zone', () => {
  it('reads the zone with the params of the editor and the bearer token when it opens', async () => {
    serve({ GET: { error: false, result: { id: 3 } } })
    await mount({ id: 3, name: 'Zone A' })
    expect(mocks.fetch).toHaveBeenCalledTimes(1)
    const [url, options] = mocks.fetch.mock.calls[0]
    expect(url).toBe(DETAIL_URL(7, 3))
    expect(options.method).toBe('GET')
    expect(options.headers.Authorization).toBe('Bearer test-token')
  })

  it('is loading until the answer arrives, then merges it into the zone and keeps its pivot', async () => {
    const answer = deferred()
    mocks.fetch.mockReturnValue(answer.promise)
    const zone = { id: 3, name: 'Zone A', price: 5, pivot: { business_id: 7, delivery_zone_id: 3 } }
    await mount(zone)
    expect(ui.zoneState.loading).toBe(true)
    expect(ui.zoneState.zone).toBe(zone)
    expect(ui.zoneState.detailError).toBeNull()

    const link = { ...EMPTY_LINK, price: 4 }
    await act(async () => {
      answer.resolve({
        json: async () => ({
          error: false,
          result: { id: 3, name: 'Zone A', price: 6, distance_pricing: PER_KM, circle_center: 'business', price_percentage_of: 'total', business: { id: 7, name: 'Store' }, businesses: [{ id: 7, name: 'Store' }], link }
        })
      })
    })
    expect(ui.zoneState.loading).toBe(false)
    expect(ui.zoneState.detailError).toBeNull()
    expect(ui.zoneState.zone).toEqual({
      id: 3,
      name: 'Zone A',
      price: 6,
      pivot: { business_id: 7, delivery_zone_id: 3 },
      distance_pricing: PER_KM,
      circle_center: 'business',
      price_percentage_of: 'total',
      business: { id: 7, name: 'Store' },
      businesses: [{ id: 7, name: 'Store' }],
      link
    })
    // the zone of the list is not changed by a read
    expect(zone).toEqual({ id: 3, name: 'Zone A', price: 5, pivot: { business_id: 7, delivery_zone_id: 3 } })
  })

  it('has null for the fields the API leaves out while they are null, and for a link that does not exist', async () => {
    serve({ GET: { error: false, result: { id: 3, name: 'Zone A' } } })
    await mount({ id: 3, name: 'Zone A' })
    expect(ui.zoneState.zone).toMatchObject({ id: 3, distance_pricing: null, circle_center: null, price_percentage_of: null, link: null })
    expect(ui.zoneState.loading).toBe(false)
  })

  it('does not read a zone that is not saved yet', async () => {
    serve({})
    await mount(null, { id: 7, zones: [] })
    expect(mocks.fetch).not.toHaveBeenCalled()
    expect(ui.zoneState).toEqual({ zone: null, loading: false, detailError: null })
  })

  it('reads the new zone when `zone.id` changes and ignores the answer of the zone that was left', async () => {
    const first = deferred()
    const second = deferred()
    mocks.fetch.mockImplementation((url) => (url.includes('/deliveryzones/3?') ? first.promise : second.promise))
    const view = await mount({ id: 3, name: 'Zone A' })
    await act(async () => { view.rerenderWith({ id: 4, name: 'Zone B' }) })
    expect(mocks.fetch).toHaveBeenCalledTimes(2)
    expect(mocks.fetch.mock.calls[1][0]).toBe(DETAIL_URL(7, 4))
    expect(ui.zoneState.zone).toEqual({ id: 4, name: 'Zone B' })
    expect(ui.zoneState.loading).toBe(true)

    await act(async () => {
      second.resolve({ json: async () => ({ error: false, result: { id: 4, name: 'Zone B', circle_center: 'business' } }) })
    })
    expect(ui.zoneState.zone).toMatchObject({ id: 4, circle_center: 'business' })
    expect(ui.zoneState.loading).toBe(false)

    // the answer of the first zone comes late: it changes nothing
    await act(async () => {
      first.resolve({ json: async () => ({ error: false, result: { id: 3, name: 'Zone A', distance_pricing: PER_KM } }) })
    })
    expect(ui.zoneState.zone).toMatchObject({ id: 4, name: 'Zone B', circle_center: 'business' })
    expect(ui.zoneState.zone.distance_pricing).toBeNull()
    expect(ui.zoneState.loading).toBe(false)
  })

  it('ignores an answer that arrives after the zone left while the new one is still loading', async () => {
    const first = deferred()
    mocks.fetch.mockImplementation((url) => (url.includes('/deliveryzones/3?') ? first.promise : new Promise(() => {})))
    const view = await mount({ id: 3, name: 'Zone A' })
    await act(async () => { view.rerenderWith({ id: 4, name: 'Zone B' }) })
    await act(async () => {
      first.resolve({ json: async () => ({ error: false, result: { id: 3, name: 'Zone A', distance_pricing: PER_KM } }) })
    })
    expect(ui.zoneState.zone).toEqual({ id: 4, name: 'Zone B' })
    expect(ui.zoneState.loading).toBe(true)
  })

  it('keeps what it read when the same zone arrives again, without reading it again', async () => {
    serve({ GET: { error: false, result: { id: 3, name: 'Zone A', distance_pricing: PER_KM } } })
    const view = await mount({ id: 3, name: 'Zone A' })
    await act(async () => { view.rerenderWith({ id: 3, name: 'Zone A' }) })
    expect(mocks.fetch).toHaveBeenCalledTimes(1)
    expect(ui.zoneState.zone).toMatchObject({ id: 3, name: 'Zone A', distance_pricing: PER_KM })
    expect(ui.zoneState.loading).toBe(false)
  })

  it('falls back to the zone as given when the API answers an error', async () => {
    serve({ GET: { error: true, result: ['Not found'] } })
    const zone = { id: 3, name: 'Zone A' }
    await mount(zone)
    expect(ui.zoneState.zone).toBe(zone)
    expect(ui.zoneState.loading).toBe(false)
    expect(ui.zoneState.detailError).toEqual(['Not found'])
    expect(ui.formState).toEqual({ loading: false, changes: {}, error: null })
  })

  it('falls back to the zone as given when the request throws, and the form still saves', async () => {
    mocks.fetch.mockRejectedValueOnce(new Error('Network down'))
    const zone = { id: 3, name: 'Zone A' }
    await mount(zone)
    expect(ui.zoneState.zone).toBe(zone)
    expect(ui.zoneState.loading).toBe(false)
    expect(ui.zoneState.detailError).toBe('Network down')

    serve({ PUT: { error: false, result: { id: 3, name: 'Renamed' } } })
    await act(async () => { ui.handleChangeInput({ target: { name: 'name', value: 'Renamed' } }) })
    let result
    await act(async () => { result = await ui.handleUpdateBusinessDeliveryZone() })
    expect(result).toEqual({ ok: true })
    expect(sentBody('PUT')).toEqual({ name: 'Renamed' })
  })

  it('falls back to the zone as given when the answer has no zone', async () => {
    serve({ GET: { error: false, result: null } })
    const zone = { id: 3 }
    await mount(zone)
    expect(ui.zoneState.zone).toBe(zone)
    expect(ui.zoneState.loading).toBe(false)
    expect(ui.zoneState.detailError).toEqual(['Unknown error'])
  })
})

describe('BusinessDeliveryZone controller · handleChangeLinkValue', () => {
  it('puts { [key]: value } in the changes, null (inherit) included, and takes back the error', async () => {
    serve({ GET: { error: false, result: { id: 3 } }, PUT: { error: true, result: ['Nope'] } })
    await mount({ id: 3 })
    await act(async () => { ui.handleChangeLinkValue('price', '4.5') })
    await act(async () => { await ui.handleUpdateBusinessDeliveryZone() })
    expect(ui.formState.error).toEqual(['Nope'])
    await act(async () => { ui.handleChangeLinkValue('minimum', null) })
    expect(ui.formState.error).toBeNull()
    expect(ui.formState.changes).toEqual({ price: '4.5', minimum: null })
    await act(async () => { ui.handleChangeLinkValue('distance_pricing', NO_SURCHARGE) })
    expect(ui.formState.changes).toEqual({ price: '4.5', minimum: null, distance_pricing: NO_SURCHARGE })
  })

  it('does not replace handleChangeFormState', async () => {
    serve({ GET: { error: false, result: { id: 3 } } })
    await mount({ id: 3 })
    await act(async () => { ui.handleChangeFormState({ circle_center: 'business' }) })
    expect(ui.formState.changes).toEqual({ circle_center: 'business' })
  })
})

describe('BusinessDeliveryZone controller · update of a zone of this store', () => {
  const ownZone = () => ({ id: 3, business_id: 7, type: 1, name: 'Zone A', data: CIRCLE })

  it('sends distance_pricing as an object, circle_center and price_percentage_of as given, and data as text', async () => {
    serve({ GET: { error: false, result: { id: 3 } }, PUT: { error: false, result: { id: 3 } } })
    await mount(ownZone())
    await act(async () => {
      ui.handleChangeFormState({ distance_pricing: PER_KM, circle_center: 'business', price_percentage_of: 'total', data: CIRCLE })
    })
    await act(async () => { await ui.handleUpdateBusinessDeliveryZone() })
    expect(calls('PUT')[0][0]).toBe('https://api.test/business/7/deliveryzones/3')
    const raw = JSON.parse(calls('PUT')[0][1].body)
    expect(raw).toEqual({ distance_pricing: PER_KM, circle_center: 'business', price_percentage_of: 'total', data: JSON.stringify(CIRCLE) })
    expect(typeof raw.distance_pricing).toBe('object')
  })

  it('sends null as null (removes the distance pricing, the center and the base)', async () => {
    serve({ GET: { error: false, result: { id: 3 } }, PUT: { error: false, result: { id: 3 } } })
    await mount(ownZone())
    await act(async () => { ui.handleChangeFormState({ distance_pricing: null, circle_center: null, price_percentage_of: null }) })
    await act(async () => { await ui.handleUpdateBusinessDeliveryZone() })
    const body = sentBody('PUT')
    expect(body).toEqual({ distance_pricing: null, circle_center: null, price_percentage_of: null })
    expect(Object.keys(body)).toEqual(['distance_pricing', 'circle_center', 'price_percentage_of'])
  })

  it('sends only the given keys with keepPendingChanges', async () => {
    serve({ GET: { error: false, result: { id: 3 } }, PUT: { error: false, result: { id: 3 } } })
    await mount(ownZone())
    await act(async () => { ui.handleChangeInput({ target: { name: 'name', value: 'Draft' } }) })
    await act(async () => { await ui.handleUpdateBusinessDeliveryZone({ distance_pricing: null }, { keepPendingChanges: true }) })
    expect(sentBody('PUT')).toEqual({ distance_pricing: null })
    expect(ui.formState.changes).toEqual({ name: 'Draft' })
  })

  it('puts what the answer says in the list zone and in the zone of the editor', async () => {
    serve({
      GET: { error: false, result: { id: 3, circle_center: null, link: EMPTY_LINK } },
      PUT: { error: false, result: { id: 3, name: 'Zone A', distance_pricing: PER_KM, circle_center: 'business', price_percentage_of: 'total' } }
    })
    const zone = ownZone()
    await mount(zone)
    await act(async () => {
      ui.handleChangeFormState({ distance_pricing: PER_KM, circle_center: 'business', price_percentage_of: 'total' })
    })
    await act(async () => { await ui.handleUpdateBusinessDeliveryZone() })
    expect(zone).toMatchObject({ distance_pricing: PER_KM, circle_center: 'business', price_percentage_of: 'total' })
    expect(ui.zoneState.zone).toMatchObject({ distance_pricing: PER_KM, circle_center: 'business', price_percentage_of: 'total', link: EMPTY_LINK })
    expect(handleSuccessUpdate).toHaveBeenCalledWith({ id: 7, zones: [zone] })
  })

  it('has null for the fields it cleared, which the answer leaves out', async () => {
    serve({
      GET: { error: false, result: { id: 3, distance_pricing: PER_KM, price_percentage_of: 'total' } },
      PUT: { error: false, result: { id: 3, name: 'Zone A' } }
    })
    const zone = { ...ownZone(), distance_pricing: PER_KM, price_percentage_of: 'total' }
    await mount(zone)
    expect(ui.zoneState.zone.distance_pricing).toEqual(PER_KM)
    await act(async () => { ui.handleChangeFormState({ distance_pricing: null, price_percentage_of: null }) })
    await act(async () => { await ui.handleUpdateBusinessDeliveryZone() })
    expect(zone.distance_pricing).toBeNull()
    expect(zone.price_percentage_of).toBeNull()
    expect(ui.zoneState.zone.distance_pricing).toBeNull()
    expect(ui.zoneState.zone.price_percentage_of).toBeNull()
    // not sent, not in the answer: left as it was
    expect('circle_center' in zone).toBe(false)
  })

  it('has null for the distance pricing and the center a change of type resets', async () => {
    serve({
      GET: { error: false, result: { id: 3, distance_pricing: PER_KM, circle_center: 'business' } },
      PUT: { error: false, result: { id: 3, type: 3 } }
    })
    const zone = ownZone()
    await mount(zone)
    await act(async () => { ui.handleChangeFormState({ type: 3 }) })
    await act(async () => { await ui.handleUpdateBusinessDeliveryZone() })
    expect(ui.zoneState.zone).toMatchObject({ type: 3, distance_pricing: null, circle_center: null })
    expect(zone).toMatchObject({ type: 3, distance_pricing: null, circle_center: null })
  })

  it('keeps what the editor read when the list zone arrives again after a save', async () => {
    serve({
      GET: { error: false, result: { id: 3, circle_center: 'business' } },
      PUT: { error: false, result: { id: 3, distance_pricing: PER_KM } }
    })
    const view = await mount(ownZone())
    await act(async () => { ui.handleChangeFormState({ distance_pricing: PER_KM }) })
    await act(async () => { await ui.handleUpdateBusinessDeliveryZone() })
    await act(async () => { view.rerenderWith({ ...ownZone(), name: 'Zone A' }) })
    expect(ui.zoneState.zone).toMatchObject({ circle_center: 'business', distance_pricing: PER_KM })
    expect(mocks.fetch.mock.calls.filter(([url]) => url.includes('params='))).toHaveLength(1)
  })
})

describe('BusinessDeliveryZone controller · update of a zone shared by another store', () => {
  // owned by store 99, shared with this store (7): this store's changes go to its link
  const sharedZone = () => ({
    id: 5,
    business_id: 99,
    type: 1,
    name: 'Shared',
    price: 3,
    minimum: 10,
    businesses: [{ id: 99 }, { id: 7 }],
    pivot: { business_id: 7, delivery_zone_id: 5, recipient: 'platform' }
  })
  const detail = () => ({
    id: 5,
    business_id: 99,
    type: 1,
    name: 'Shared',
    price: 3,
    minimum: 10,
    data: CIRCLE,
    distance_pricing: PER_KM,
    circle_center: 'business',
    link: { ...EMPTY_LINK, recipient: 'platform' },
    businesses: [{ id: 99, name: 'Owner' }, { id: 7, name: 'This store' }]
  })

  it('sends the link values as they are, null (inherit) and the "no surcharge" object included', async () => {
    serve({ GET: { error: false, result: detail() }, PUT: { error: false, result: { id: 5 } } })
    await mount(sharedZone())
    await act(async () => {
      ui.handleChangeLinkValue('price', 4.5)
      ui.handleChangeLinkValue('minimum', null)
      ui.handleChangeLinkValue('distance_pricing', NO_SURCHARGE)
      ui.handleChangeLinkValue('price_percentage_of', null)
    })
    await act(async () => { await ui.handleUpdateBusinessDeliveryZone() })
    expect(calls('PUT')[0][0]).toBe('https://api.test/business/7/deliveryzones/5')
    expect(sentBody('PUT')).toEqual({ price: 4.5, minimum: null, distance_pricing: NO_SURCHARGE, price_percentage_of: null })
  })

  it('merges the link in the editor zone and leaves the values of the zone itself; the list zone takes the effective ones', async () => {
    serve({
      GET: { error: false, result: detail() },
      PUT: { error: false, result: { id: 5, price: 4.5, minimum: 10, distance_pricing: NO_SURCHARGE } }
    })
    const zone = sharedZone()
    await mount(zone)
    await act(async () => {
      ui.handleChangeLinkValue('price', '4.5')
      ui.handleChangeLinkValue('distance_pricing', NO_SURCHARGE)
    })
    await act(async () => { await ui.handleUpdateBusinessDeliveryZone() })

    expect(ui.zoneState.zone.price).toBe(3)
    expect(ui.zoneState.zone.distance_pricing).toEqual(PER_KM)
    expect(ui.zoneState.zone.circle_center).toBe('business')
    expect(ui.zoneState.zone.link).toEqual({ ...EMPTY_LINK, recipient: 'platform', price: 4.5, distance_pricing: NO_SURCHARGE })
    expect(ui.zoneState.zone.pivot).toEqual(zone.pivot)

    // the list shows what this store pays
    expect(zone.price).toBe(4.5)
    expect(zone.distance_pricing).toEqual(NO_SURCHARGE)
    // a link never changes the center of the zone, and the answer has none
    expect('circle_center' in zone).toBe(false)
  })

  it('a link value set back to null inherits: the link has null and the list zone the zone\'s own object', async () => {
    serve({
      GET: { error: false, result: { ...detail(), link: { ...EMPTY_LINK, distance_pricing: NO_SURCHARGE, price: 4 } } },
      // the zone's own pricing is what the store inherits
      PUT: { error: false, result: { id: 5, price: 3, distance_pricing: PER_KM } }
    })
    const zone = sharedZone()
    await mount(zone)
    await act(async () => {
      ui.handleChangeLinkValue('distance_pricing', null)
      ui.handleChangeLinkValue('price', '')
    })
    await act(async () => { await ui.handleUpdateBusinessDeliveryZone() })
    expect(ui.zoneState.zone.link).toMatchObject({ distance_pricing: null, price: null })
    expect(zone.distance_pricing).toEqual(PER_KM)
  })

  it('has a link when the read failed and the store sets a value', async () => {
    mocks.fetch.mockRejectedValueOnce(new Error('Network down'))
    const zone = sharedZone()
    await mount(zone)
    serve({ PUT: { error: false, result: { id: 5, price: 4 } } })
    await act(async () => { ui.handleChangeLinkValue('price', 4) })
    await act(async () => { await ui.handleUpdateBusinessDeliveryZone() })
    expect(ui.zoneState.zone.link).toEqual({ price: 4 })
    expect(ui.zoneState.zone.price).toBe(3)
  })
})

describe('BusinessDeliveryZone controller · create of a zone', () => {
  it('posts the distance pricing, the center and the base of the percentage with the other changes', async () => {
    serve({ POST: { error: false, result: { id: 9, name: 'New', distance_pricing: PER_KM, circle_center: 'business', price_percentage_of: 'total' } } })
    await mount(null, { id: 7, zones: [] })
    await act(async () => {
      ui.handleChangeInput({ target: { name: 'name', value: 'New' } })
      ui.handleChangeFormState({ type: 1, data: CIRCLE, distance_pricing: PER_KM, circle_center: 'business', price_percentage_of: 'total' })
    })
    let result
    await act(async () => { result = await ui.handleAddBusinessDeliveryZone() })
    expect(result).toEqual({ ok: true })
    expect(calls('POST')[0][0]).toBe('https://api.test/business/7/deliveryzones')
    const body = sentBody('POST')
    expect(body).toMatchObject({
      name: 'New',
      type: 1,
      data: JSON.stringify(CIRCLE),
      distance_pricing: PER_KM,
      circle_center: 'business',
      price_percentage_of: 'total',
      enabled: true
    })
    expect(typeof body.distance_pricing).toBe('object')
    expect(handleSuccessUpdate).toHaveBeenCalledWith({
      id: 7,
      zones: [{ id: 9, name: 'New', distance_pricing: PER_KM, circle_center: 'business', price_percentage_of: 'total' }]
    })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('sends nulls as nulls and nothing for what is not in the changes', async () => {
    serve({ POST: { error: false, result: { id: 9, name: 'New' } } })
    await mount(null, { id: 7, zones: [] })
    await act(async () => {
      ui.handleChangeInput({ target: { name: 'name', value: 'New' } })
      ui.handleChangeFormState({ circle_center: null, price_percentage_of: null })
    })
    await act(async () => { await ui.handleAddBusinessDeliveryZone() })
    const body = sentBody('POST')
    expect(body.circle_center).toBeNull()
    expect(body.price_percentage_of).toBeNull()
    expect('distance_pricing' in body).toBe(false)
  })
})
