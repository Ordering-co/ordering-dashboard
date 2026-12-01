/* eslint-disable import/first */
// WebsocketProvider decides when the screens catch up (`useResync`): once per socket reconnect, network
// return or long hidden tab, after the connection held RESYNC_SETTLE_MS plus a jitter of up to RESYNC_JITTER_MS.
import React from 'react'
import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  instances: [],
  events: null,
  session: [{ loading: false, auth: true, token: 'token', user: { id: 7 } }] // stable, like the real context
}))

vi.mock('socket.io-client', () => ({
  default: () => {
    const listeners = {}
    const instance = {
      connected: false,
      emit: vi.fn(),
      on: (event, fn) => { (listeners[event] = listeners[event] || new Set()).add(fn) },
      off: (event, fn) => { listeners[event]?.delete(fn) },
      connect: vi.fn(),
      close: vi.fn(),
      fire (event, ...args) { [...(listeners[event] || [])].forEach(fn => fn(...args)) }
    }
    state.instances.push(instance)
    return instance
  }
}))
vi.mock('../../SessionContext', () => ({
  useSession: () => state.session
}))
vi.mock('../../EventContext', async () => {
  const { Emitter } = await import('../../../components/Emitter')
  state.events = new Emitter()
  return { useEvent: () => [state.events] }
})

import { WebsocketProvider, RESYNC_SETTLE_MS, RESYNC_JITTER_MS, HIDDEN_RESYNC_MS } from '..'
import { useResync } from '../../../utils/useResync'

const setOnline = (value) => Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => value })
const setVisibility = (value) => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => value })
const WAIT = RESYNC_SETTLE_MS + RESYNC_JITTER_MS

const mount = () => {
  const handler = vi.fn()
  const Screen = () => { useResync(handler); return null }
  const view = render(
    <WebsocketProvider settings={{ project: 'demo', url: 'wss://socket.test' }}>
      <Screen />
    </WebsocketProvider>
  )
  const io = state.instances[state.instances.length - 1]
  const fire = (event, ...args) => act(() => { io.fire(event, ...args) })
  const wait = (ms) => act(() => { vi.advanceTimersByTime(ms) })
  return { ...view, handler, io, fire, wait }
}

describe('WebsocketProvider resync', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    state.instances.length = 0
    setOnline(true)
    setVisibility('visible')
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('the first connect is not a catch-up', () => {
    const { handler, fire, wait } = mount()
    fire('connect')
    wait(10 * WAIT)
    expect(handler).not.toHaveBeenCalled()
  })

  it('disconnect then connect asks once, after the connection held, with jitter', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    const { handler, fire, wait } = mount()
    fire('connect')
    fire('disconnect', 'transport close')
    fire('connect')
    wait(RESYNC_SETTLE_MS + RESYNC_JITTER_MS / 2 - 1)
    expect(handler).not.toHaveBeenCalled()
    wait(1)
    expect(handler).toHaveBeenCalledTimes(1)
    wait(10 * WAIT)
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('a connection that drops again before it settles asks once, for the connect that holds', () => {
    const { handler, fire, wait } = mount()
    fire('connect')
    fire('disconnect', 'transport close')
    fire('connect')
    wait(RESYNC_SETTLE_MS / 2)
    fire('disconnect', 'transport close')
    fire('connect')
    wait(WAIT)
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('a connect after a failed attempt is a catch-up, even the first one', () => {
    const { handler, fire, wait } = mount()
    fire('connect_error', new Error('server down'))
    fire('connect')
    wait(WAIT)
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('the network coming back with the socket asks once, not twice', () => {
    const { handler, fire, wait } = mount()
    fire('connect')
    fire('disconnect', 'transport close')
    act(() => { window.dispatchEvent(new Event('online')) })
    fire('connect')
    wait(WAIT)
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('the tab shown after 30 s hidden asks once; a short hide does not', () => {
    const { handler, wait } = mount()
    const hide = (ms) => {
      setVisibility('hidden')
      act(() => { document.dispatchEvent(new Event('visibilitychange')) })
      wait(ms)
      setVisibility('visible')
      act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    }
    hide(HIDDEN_RESYNC_MS - 1000)
    wait(WAIT)
    expect(handler).not.toHaveBeenCalled()
    hide(HIDDEN_RESYNC_MS)
    wait(WAIT)
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('offline when the wait ends: nobody is told until the network comes back', () => {
    const { handler, fire, wait } = mount()
    fire('connect')
    fire('disconnect', 'transport close')
    fire('connect')
    setOnline(false)
    wait(WAIT)
    expect(handler).not.toHaveBeenCalled()
    setOnline(true)
    act(() => { window.dispatchEvent(new Event('online')) })
    wait(WAIT)
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('leaves no timer or listener behind', () => {
    const { handler, fire, unmount } = mount()
    fire('connect')
    fire('disconnect', 'transport close')
    fire('connect')
    unmount()
    act(() => { vi.advanceTimersByTime(10 * WAIT) })
    act(() => { window.dispatchEvent(new Event('online')) })
    act(() => { vi.advanceTimersByTime(10 * WAIT) })
    expect(handler).not.toHaveBeenCalled()
  })
})
