import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { useApi } from '../ApiContext'
import { useSession } from '../SessionContext'
import { loadSettingsSupport } from './loadSettingsSupport'

// (point 3): the products of the project and what each declares about the project's settings, loaded once when the
// Settings hub mounts. Outside the provider `useSettingsSupport()` is `null`: nothing is shown and nothing is requested.
export const SettingsSupportContext = createContext(null)

export const SettingsSupportProvider = ({ children }) => {
  const [ordering] = useApi()
  const [{ token }] = useSession()
  const [products, setProducts] = useState([])
  const root = ordering?.root
  const appInternalName = ordering?.appInternalName

  useEffect(() => {
    if (!root || !token) return undefined
    let cancelled = false
    loadSettingsSupport(ordering, token).then((entries) => {
      if (!cancelled) setProducts(entries)
    })
    return () => { cancelled = true }
    // `ordering` is read through its address and its app name (what the Builder URL is made of)
  }, [root, appInternalName, token])

  const value = useMemo(() => ({ products }), [products])
  return <SettingsSupportContext.Provider value={value}>{children}</SettingsSupportContext.Provider>
}

/** `{ products }` (see `loadSettingsSupport`), or `null` outside a `SettingsSupportProvider`. */
export const useSettingsSupport = () => useContext(SettingsSupportContext)
