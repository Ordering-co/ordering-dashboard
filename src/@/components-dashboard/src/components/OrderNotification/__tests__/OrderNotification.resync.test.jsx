/* eslint-disable import/first */
// orders placed while the socket was down never reach `orders_register`. On a resync the controller asks for
// the orders created since the last catch-up and tells each new one once, whether the socket or the catch-up saw it first.
import React from 'react'
import { act, render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const runtime = vi.hoisted(() => {
  const bus = () => {
    const map = new Map()
    return {
      on: (name, fn) => { if (!map.has(name)) map.set(name, new Set()); map.get(name).add(fn) },
      off: (name, fn) => { map.get(name)?.delete(fn) },
      emit: (name, payload) => { [...(map.get(name) || [])].forEach(fn => fn(payload)) }
    }
  }
  return { socket: bus(), events: bus(), session: [{ user: { id: 1 }, token: 'token', loading: false }], get: null, where: null }
})

vi.mock('../../../contexts/SessionContext', () => ({ useSession: () => runtime.session }))
vi.mock('../../../contexts/WebsocketContext', () => ({ useWebsocket: () => runtime.socket }))
vi.mock('../../../contexts/EventContext', () => ({ useEvent: () => [runtime.events] }))
vi.mock('../../../contexts/ApiContext', () => {
  const request = { asDashboard: () => request, where: (where) => { runtime.where = where; return request }, get: (options) => runtime.get(options) }
  const api = { orders: () => request }
  api.setAccessToken = () => api
  return { useApi: () => [api] }
})

import { OrderNotification } from '../index'

const told = []
beforeEach(() => {
  told.length = 0
  runtime.events.on('order_added', order => told.push(order.id))
  runtime.get = vi.fn()
})

describe('OrderNotification catch-up', () => {
  it('tells the missed orders once, and never one the socket already told', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-30T12:00:00Z'))
    const view = render(<OrderNotification />)
    act(() => { runtime.socket.emit('orders_register', { id: 1 }) })
    runtime.get.mockResolvedValue({ content: { error: false, result: [{ id: 1 }, { id: 2 }, { id: 3 }] } })
    await act(async () => { runtime.events.emit('resync') })
    expect(runtime.where[0]).toEqual({
      attribute: 'created_at',
      value: { condition: '>=', value: encodeURI('2026-11-30 11:59:00') }
    })
    act(() => { runtime.socket.emit('orders_register', { id: 3 }) })
    await act(async () => { runtime.events.emit('resync') })
    expect(told).toEqual([1, 2, 3])
    expect(runtime.get).toHaveBeenCalledTimes(2)
    view.unmount()
    vi.restoreAllMocks()
  })

  it('a failed catch-up tells nothing and throws nothing', async () => {
    render(<OrderNotification />)
    runtime.get.mockRejectedValue(new Error('Request timed out'))
    await act(async () => { runtime.events.emit('resync') })
    expect(told).toEqual([])
  })
})
