/* eslint-disable import/first */
// the list catches up once per resync, with the filters on screen now, and a read that failed without an
// answer asks again by itself, keeping the orders it had. The real SDK runs; only the XHR, the socket and the bus are faked.
import React from 'react'
import { act, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const stable = vi.hoisted(() => {
  const listeners = () => {
    const map = new Map()
    return {
      map,
      on: (name, fn) => { if (!map.has(name)) map.set(name, new Set()); map.get(name).add(fn) },
      off: (name, fn) => { map.get(name)?.delete(fn) },
      emit: (name, payload) => { [...(map.get(name) || [])].forEach(fn => fn(payload)) }
    }
  }
  const socket = listeners()
  const bus = listeners()
  return {
    session: [{ token: 'test-token', loading: false, user: { level: 0 } }],
    socket: { on: socket.on, off: socket.off, join: () => {}, leave: () => {} },
    emitSocket: socket.emit,
    events: [{ on: bus.on, off: bus.off, emit: bus.emit }],
    config: [{ loading: false, configs: {} }]
  }
})

vi.mock('../../../contexts/SessionContext', () => ({ useSession: () => stable.session }))
vi.mock('../../../contexts/WebsocketContext', () => ({ useWebsocket: () => stable.socket }))
vi.mock('../../../contexts/EventContext', () => ({ useEvent: () => stable.events }))
vi.mock('../../../contexts/ConfigContext', () => ({ useConfig: () => stable.config }))
vi.mock('../../../contexts/ApiContext', async () => {
  const { Ordering } = await import('../../../sdk/lib/index')
  const apiState = [new Ordering({ url: 'https://api.test', version: 'v400', language: 'en', project: 'demo' })]
  return { useApi: () => apiState }
})

import { DashboardOrdersList } from '../index'

const RealXhr = window.XMLHttpRequest
const HOLD = Symbol('hold')
const requests = []
// What the fake API answers: a function (xhr) => { result, pagination? } | HOLD | 'fail'
let behaviour

const paginationFor = (xhr, total = 5) => {
  const query = new URL(xhr.url).searchParams
  const pageSize = Number(query.get('page_size'))
  return {
    current_page: Number(query.get('page')),
    page_size: pageSize,
    total_pages: Math.ceil(total / pageSize),
    total,
    from: 1,
    to: pageSize
  }
}

class FakeXhr {
  open (method, url) { this.method = method; this.url = url; this.headers = {} }
  setRequestHeader (name, value) { this.headers[name] = value }
  abort () {}
  answer (payload) {
    this.status = 200
    this.response = JSON.stringify({ error: false, pagination: paginationFor(this), ...payload })
    this.onload()
  }

  send () {
    requests.push(this)
    this.released = false
    const outcome = behaviour(this)
    if (outcome === HOLD) {
      this.release = (payload) => { this.released = true; this.answer(payload) }
      return
    }
    Promise.resolve().then(() => {
      this.released = true
      if (outcome === 'fail') {
        this.onerror(new Error('network down'))
        return
      }
      this.answer(outcome)
    })
  }
}

const filters = {
  orderId: null,
  externalId: null,
  groupTypes: [],
  groupTypesUnassigned: [],
  dateType: null,
  deliveryFromDatetime: null,
  deliveryEndDatetime: null,
  businessIds: [],
  driverIds: [],
  driverGroupIds: [],
  cityIds: [],
  statuses: [],
  deliveryTypes: [],
  paymethodIds: [],
  countryCode: [],
  currency: [],
  metafield: [],
  logisticStatus: null,
  assigned: null,
  driverGroupBusinessIds: [],
  customerName: null,
  customerEmail: null,
  customerCellphone: null,
  customerLastname: null,
  coupon: null,
  offerId: null,
  administratorIds: [],
  timeStatus: null
}

let ui
const UI = (props) => { ui = props; return null }

const element = (props = {}) => (
  <DashboardOrdersList
    UIComponent={UI}
    useDefualtSessionManager
    orderStatus={[1, 11]}
    orderBy='id'
    filterValues={filters}
    searchValue={null}
    paginationSettings={{ initialPage: 1, pageSize: 2, controlType: 'pages' }}
    {...props}
  />
)

const whereOf = (xhr) => JSON.parse(new URL(xhr.url).searchParams.get('where'))
const settle = () => new Promise(resolve => setTimeout(resolve, 30))
const FIRST_PAGE = [{ id: 11, status: 1 }, { id: 12, status: 1 }]

beforeEach(() => {
  requests.length = 0
  ui = null
  behaviour = () => ({ result: FIRST_PAGE })
  window.XMLHttpRequest = FakeXhr
})
afterEach(() => {
  window.XMLHttpRequest = RealXhr
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('DashboardOrdersList catch-up', () => {
  it('one resync, one request', async () => {
    render(element())
    await waitFor(() => expect(requests).toHaveLength(1))
    await settle()
    await act(async () => { stable.events[0].emit('resync') })
    await settle()
    expect(requests).toHaveLength(2)
  })

  it('asks with the filters on screen now, not the ones of the first load', async () => {
    const view = render(element())
    await waitFor(() => expect(requests).toHaveLength(1))
    await settle()
    view.rerender(element({ filterValues: { ...filters, driverIds: [7] } }))
    await settle()
    const before = requests.length
    await act(async () => { stable.events[0].emit('resync') })
    await waitFor(() => expect(requests.length).toBe(before + 1))
    const last = requests[requests.length - 1]
    expect(JSON.stringify(whereOf(last))).toContain('"driver_id"')
  })

  it('a refresh that got no answer keeps the orders, says so, and asks again by itself', async () => {
    render(element())
    await waitFor(() => expect(ui?.orderList?.orders).toHaveLength(2))
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    behaviour = () => 'fail'
    await act(async () => { stable.events[0].emit('resync'); await Promise.resolve(); await Promise.resolve() })
    expect(ui.orderList).toMatchObject({ loading: false, transportError: true })
    expect(ui.orderList.orders).toHaveLength(2)
    const failedAt = requests.length
    behaviour = () => ({ result: [{ id: 13, status: 1 }] })
    await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
    expect(requests.length).toBe(failedAt + 1)
    expect(ui.orderList.orders.map(o => o.id)).toEqual([13])
    expect(ui.orderList.transportError).toBeFalsy()
  })

  it('an API error is not retried by itself', async () => {
    render(element())
    await waitFor(() => expect(ui?.orderList?.orders).toHaveLength(2))
    vi.useFakeTimers()
    behaviour = () => ({ error: true, result: ['Not allowed'] })
    await act(async () => { stable.events[0].emit('resync'); await Promise.resolve(); await Promise.resolve() })
    const after = requests.length
    await act(async () => { await vi.advanceTimersByTimeAsync(120000) })
    expect(requests.length).toBe(after)
    expect(ui.orderList.error).toBeTruthy()
    expect(ui.orderList.transportError).toBeFalsy()
  })
})
