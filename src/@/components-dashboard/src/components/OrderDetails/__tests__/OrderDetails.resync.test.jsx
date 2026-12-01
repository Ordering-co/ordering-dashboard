/* eslint-disable import/first */
// the open order catches up once per resync and keeps itself on screen while it does; a refresh that got no
// answer keeps the order, carries the error (the panel says it may be out of date) and asks again by itself.
import React from 'react'
import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const runtime = vi.hoisted(() => {
  const map = new Map()
  const bus = {
    on: (name, fn) => { if (!map.has(name)) map.set(name, new Set()); map.get(name).add(fn) },
    off: (name, fn) => { map.get(name)?.delete(fn) },
    emit: (name) => { [...(map.get(name) || [])].forEach(fn => fn()) }
  }
  return { ui: null, get: null, events: [bus] }
})

vi.mock('../../../contexts/SessionContext', () => ({
  useSession: () => [{ token: 'test-token', loading: false }]
}))
vi.mock('../../../contexts/ApiContext', () => {
  const request = {
    get: (options) => {
      if (options?.cancelToken) options.cancelToken.cancel = () => {}
      return runtime.get(options)
    }
  }
  request.asDashboard = () => request
  request.select = () => request
  const api = { root: 'https://api.test/v400/en/demo', project: 'demo', orders: () => request }
  api.setAccessToken = () => api
  return { useApi: () => [api] }
})
vi.mock('../../../contexts/WebsocketContext', () => ({ useWebsocket: () => ({ on: vi.fn(), off: vi.fn() }) }))
vi.mock('../../../contexts/EventContext', () => ({ useEvent: () => runtime.events }))
vi.mock('../../../contexts/LanguageContext', () => ({ useLanguage: () => [null, (_key, fallback) => fallback] }))
vi.mock('../../../contexts/ToastContext', () => ({
  useToast: () => [null, { showToast: vi.fn() }],
  ToastType: { Info: 'info', Success: 'success', Error: 'error' }
}))
vi.mock('../../../contexts/UtilsContext', () => ({ useUtils: () => [{ parsePrice: value => String(value) }] }))
vi.mock('../../../contexts/ConfigContext', () => ({ useConfig: () => [{ configs: {} }] }))

import { OrderDetails } from '../index'

const UI = (props) => { runtime.ui = props; return null }
const ORDER = { content: { error: false, result: { id: 13861, status: 0 } } }
const mount = () => render(<OrderDetails UIComponent={UI} orderId={13861} asDashboard isDisableLoadMessages />)
const resync = () => act(async () => { runtime.events[0].emit('resync') })

beforeEach(() => {
  runtime.ui = null
  runtime.get = vi.fn().mockResolvedValue(ORDER)
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('OrderDetails controller · catch-up', () => {
  it('one resync, one request, and the order stays on screen meanwhile', async () => {
    await act(async () => { mount() })
    expect(runtime.get).toHaveBeenCalledTimes(1)
    let answer
    runtime.get.mockReturnValueOnce(new Promise(resolve => { answer = resolve }))
    await resync()
    expect(runtime.get).toHaveBeenCalledTimes(2)
    expect(runtime.ui.order).toMatchObject({ loading: false, order: { id: 13861 } })
    await act(async () => { answer({ content: { error: false, result: { id: 13861, status: 7 } } }) })
    expect(runtime.ui.order).toMatchObject({ loading: false, error: null, order: { status: 7 } })
  })

  it('a refresh with no answer keeps the order, carries the error, and asks again by itself', async () => {
    await act(async () => { mount() })
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    runtime.get.mockRejectedValueOnce(new Error('Request timed out'))
    await resync()
    expect(runtime.ui.order).toMatchObject({ loading: false, error: ['Request timed out'], order: { id: 13861 } })
    await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
    expect(runtime.get).toHaveBeenCalledTimes(3)
    expect(runtime.ui.order).toMatchObject({ loading: false, error: null, order: { id: 13861 } })
  })
})
