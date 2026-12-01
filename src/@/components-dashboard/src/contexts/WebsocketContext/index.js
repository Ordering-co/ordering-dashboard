import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import { useSession } from '../SessionContext'
import { useEvent } from '../EventContext'
import { Socket } from './socket'
import { RESYNC_EVENT } from '../../utils/useResync'

/** How long a restored connection must hold before the screens are told, so a flapping one asks once. */
export const RESYNC_SETTLE_MS = 1000
/** Up to this much more, at random, so every open dashboard does not reload at the same instant. */
export const RESYNC_JITTER_MS = 3000
/** The shortest time hidden that makes the screens load again when the tab is shown (timers and sockets may have slept). */
export const HIDDEN_RESYNC_MS = 30000

/**
 * Create SessionContext
 * This context will manage the socket conection and provide an easy interface
 */
export const WebsocketContext = createContext()

// let socket = null

/**
 * Custom provider to session manager
 * This provider has a reducer for manage session state
 * @param {props} props
 */
export const WebsocketProvider = ({ settings, children }) => {
  const [session] = useSession()
  const [events] = useEvent()
  const [socket, setSocket] = useState()

  useEffect(() => {
    if (session.loading) return
    if (session.auth && settings.project && settings.url) {
      const _socket = new Socket({ ...settings, accessToken: session.token, url: settings.url })
      setSocket(_socket)
    }
    if (!session.auth) {
      socket && socket.close()
    }
  }, [session])

  useEffect(() => {
    if (socket && session?.user?.id) {
      socket.connect()
    }
    return () => {
      socket && socket.close()
    }
  }, [socket, session?.user?.id])

  const ioSocket = useSocketInstance(socket)
  const eventsRef = useRef(events)
  eventsRef.current = events
  const resyncTimer = useRef(null)

  // the one place that decides "the screens have to catch up" (`useResync`). Trailing: asking again inside
  // the wait is the same ask, so a socket reconnect and the network's return that come together load once.
  const cancelResync = () => {
    clearTimeout(resyncTimer.current)
    resyncTimer.current = null
  }
  const askResync = () => {
    cancelResync()
    resyncTimer.current = setTimeout(() => {
      resyncTimer.current = null
      // offline: the `online` event asks again
      if (navigator.onLine === false) return
      eventsRef.current.emit(RESYNC_EVENT)
    }, RESYNC_SETTLE_MS + Math.random() * RESYNC_JITTER_MS)
  }

  // The first connect of a socket is not a catch-up (the screens load themselves); a connect after a drop or a failed
  // attempt is. A connection that drops again before it settles is not told (the next connect is).
  useEffect(() => {
    if (!ioSocket) return
    let dropped = false
    const onConnect = () => {
      window.localStorage.setItem('websocket-connected-date', new Date())
      if (!dropped) return
      dropped = false
      askResync()
    }
    const onDisconnect = () => {
      dropped = true
      cancelResync()
    }
    const onConnectError = () => { dropped = true }
    ioSocket.on('connect', onConnect)
    ioSocket.on('disconnect', onDisconnect)
    ioSocket.on('connect_error', onConnectError)
    return () => {
      ioSocket.off('connect', onConnect)
      ioSocket.off('disconnect', onDisconnect)
      ioSocket.off('connect_error', onConnectError)
    }
  }, [ioSocket])

  useEffect(() => {
    let hiddenAt = null
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now()
        return
      }
      if (hiddenAt !== null && Date.now() - hiddenAt >= HIDDEN_RESYNC_MS) askResync()
      hiddenAt = null
    }
    window.addEventListener('online', askResync)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('online', askResync)
      document.removeEventListener('visibilitychange', onVisibility)
      cancelResync()
    }
  }, [])

  return (
    <WebsocketContext.Provider value={socket}>
      {children}
    </WebsocketContext.Provider>
  )
}

/**
 * Hook to get and update websocket state
 */
export const useWebsocket = () => {
  const sockerManager = useContext(WebsocketContext)
  return sockerManager || new Socket({})
}

export const useSocketInstance = (socket) => {
  const [ioSocket, setIoSocket] = useState(() => socket?.socket)

  useEffect(() => {
    setIoSocket(socket?.socket)
    return socket?.onSocketChange?.(setIoSocket)
  }, [socket])

  return ioSocket
}
