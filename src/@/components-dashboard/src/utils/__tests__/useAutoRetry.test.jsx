import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { AUTO_RETRY_DELAYS_MS, useAutoRetry } from '../useAutoRetry'

const setOnline = (value) => Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => value })
const setVisibility = (value) => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => value })

// A screen whose every attempt fails: `retry` puts it back to loading, and `fail()` ends that attempt with an error.
const failingScreen = () => {
  const retry = vi.fn()
  const view = renderHook((state) => useAutoRetry({ ...state, retry }), { initialProps: { failed: true, loading: false } })
  retry.mockImplementation(() => view.rerender({ failed: false, loading: true }))
  const fail = () => act(() => { view.rerender({ failed: true, loading: false }) })
  return { ...view, retry, fail }
}

// ,
describe('useAutoRetry', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0.5) // no jitter: each wait is the table's
    setOnline(true)
    setVisibility('visible')
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('asks again after each failure with a growing wait, and stops after the last one', () => {
    const { retry, fail } = failingScreen()
    AUTO_RETRY_DELAYS_MS.forEach((wait, index) => {
      act(() => { vi.advanceTimersByTime(wait - 1) })
      expect(retry).toHaveBeenCalledTimes(index)
      act(() => { vi.advanceTimersByTime(1) })
      expect(retry).toHaveBeenCalledTimes(index + 1)
      fail()
    })
    act(() => { vi.advanceTimersByTime(10 * 60 * 1000) })
    expect(retry).toHaveBeenCalledTimes(AUTO_RETRY_DELAYS_MS.length)
  })

  it('never asks while nothing failed', () => {
    const retry = vi.fn()
    renderHook(() => useAutoRetry({ failed: false, loading: false, retry }))
    act(() => { vi.advanceTimersByTime(10 * 60 * 1000) })
    window.dispatchEvent(new Event('online'))
    expect(retry).not.toHaveBeenCalled()
  })

  it('does not ask while offline, and asks at once when the network comes back', () => {
    setOnline(false)
    const { retry } = failingScreen()
    act(() => { vi.advanceTimersByTime(AUTO_RETRY_DELAYS_MS[0]) })
    expect(retry).not.toHaveBeenCalled()
    setOnline(true)
    act(() => { window.dispatchEvent(new Event('online')) })
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('does not ask while the tab is hidden, and asks at once when it is shown', () => {
    setVisibility('hidden')
    const { retry } = failingScreen()
    act(() => { vi.advanceTimersByTime(AUTO_RETRY_DELAYS_MS[0]) })
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(retry).not.toHaveBeenCalled()
    setVisibility('visible')
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('the network coming back gives the whole budget again, after it ran out', () => {
    const { retry, fail } = failingScreen()
    for (const wait of AUTO_RETRY_DELAYS_MS) {
      act(() => { vi.advanceTimersByTime(wait) })
      fail()
    }
    expect(retry).toHaveBeenCalledTimes(AUTO_RETRY_DELAYS_MS.length)
    act(() => { window.dispatchEvent(new Event('online')) })
    fail()
    act(() => { vi.advanceTimersByTime(AUTO_RETRY_DELAYS_MS[0]) })
    expect(retry).toHaveBeenCalledTimes(AUTO_RETRY_DELAYS_MS.length + 2)
  })

  it('a load that ends well starts the next failure from the first wait', () => {
    const { retry, rerender } = failingScreen()
    act(() => { vi.advanceTimersByTime(AUTO_RETRY_DELAYS_MS[0]) })
    act(() => { rerender({ failed: false, loading: false }) })
    act(() => { rerender({ failed: true, loading: false }) })
    act(() => { vi.advanceTimersByTime(AUTO_RETRY_DELAYS_MS[0]) })
    expect(retry).toHaveBeenCalledTimes(2)
  })

  it('leaves no timer or listener behind when the screen goes away', () => {
    const { retry, unmount } = failingScreen()
    unmount()
    expect(vi.getTimerCount()).toBe(0)
    act(() => { window.dispatchEvent(new Event('online')) })
    expect(retry).not.toHaveBeenCalled()
  })
})
