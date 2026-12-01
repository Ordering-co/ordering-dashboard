import { useEffect, useRef } from 'react'

// The waits before each automatic attempt. Six in about a minute; after them the screen keeps its error with "Try again".
export const AUTO_RETRY_DELAYS_MS = [1000, 2000, 4000, 8000, 16000, 30000]

const canAsk = () => document.visibilityState !== 'hidden' && navigator.onLine !== false

/**
 * (the website's hook): a read that failed at the transport asks again by itself, so a screen
 * does not stay on its error, or on old data, after the computer wakes up. Only for reads: never pass a write (a status
 * change, a refund, a save) as `retry`, and never an API answer (`error: true`), only a request that did not get one.
 *
 * - After a failure it asks again with a growing wait (`AUTO_RETRY_DELAYS_MS`, a little random so screens do not ask at
 *   once), only while the tab is visible and the browser is online.
 * - When the network or the tab comes back with the screen failed, it asks at once and the waits start over.
 * - A load that ends well (`!failed && !loading`) gives the next failure the whole budget again.
 *
 * @param {{ failed: boolean, loading: boolean, retry: () => void }} state  `failed`: the last read failed at the
 *   transport and no request is in flight (a request still alive must end first: no overlapping requests)
 */
export const useAutoRetry = ({ failed, loading, retry }) => {
  const attempts = useRef(0)
  const latest = useRef({ failed, retry })
  latest.current = { failed, retry }

  useEffect(() => {
    if (!failed && !loading) attempts.current = 0
  }, [failed, loading])

  useEffect(() => {
    if (!failed || attempts.current >= AUTO_RETRY_DELAYS_MS.length) return undefined
    const wait = AUTO_RETRY_DELAYS_MS[attempts.current] * (0.8 + Math.random() * 0.4)
    const timer = setTimeout(() => {
      // hidden or offline: the event of its return asks instead
      if (!canAsk()) return
      attempts.current += 1
      latest.current.retry()
    }, wait)
    return () => clearTimeout(timer)
  }, [failed])

  useEffect(() => {
    const onReturn = () => {
      if (!latest.current.failed || !canAsk()) return
      attempts.current = 0
      latest.current.retry()
    }
    window.addEventListener('online', onReturn)
    document.addEventListener('visibilitychange', onReturn)
    return () => {
      window.removeEventListener('online', onReturn)
      document.removeEventListener('visibilitychange', onReturn)
    }
  }, [])
}
