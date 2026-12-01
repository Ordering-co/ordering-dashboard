import { useEffect, useRef } from 'react'
import { useEvent } from '../contexts/EventContext'

/** Emitted by WebsocketProvider, once per catch-up: see `useResyncSignal` there. */
export const RESYNC_EVENT = 'resync'

/**
 * runs `handler` when the dashboard has to catch up (the socket came back after a drop, the network came
 * back, or the tab was hidden for a while): socket events of the gap are lost, so a screen loads again what it shows.
 * The latest handler is the one called, so a screen passes its reload as it is. Reads only: never a write.
 */
export const useResync = (handler) => {
  const [events] = useEvent()
  const latest = useRef(handler)
  latest.current = handler

  useEffect(() => {
    const run = () => latest.current()
    events?.on?.(RESYNC_EVENT, run)
    return () => events?.off?.(RESYNC_EVENT, run)
  }, [events])
}
