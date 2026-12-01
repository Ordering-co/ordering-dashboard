import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'

import { useApi } from '../../../contexts/ApiContext'
import { useSession } from '../../../contexts/SessionContext'
import { canAccessBuilder } from '../../../utils/dashboardFeatureAccess'
import { useStorePreview } from '../hooks/useStorePreview'
import { getDashboardRoleFlags } from '../../../utils/dashboardNavigation'
import { getConfiguredBuilderDomain, readBuilderApps, readBuilderSites } from '../../../utils/builderSites'
import { deepEqual } from '../../../utils'

const unavailable = { status: 'unavailable', sites: [] }
const loading = { status: 'loading', sites: [] }
const appsUnavailable = { status: 'unavailable', apps: [] }
const appsLoading = { status: 'loading', apps: [] }
const BuilderSitesContext = createContext(unavailable)

const DOMAIN_REFRESH_MS = 30_000
const MAX_DOMAIN_REFRESHES = 10
const shouldRefreshDomains = catalog => catalog.sites.some(site =>
  site.domain_status === 'pending' && getConfiguredBuilderDomain(site))

const useCatalogRead = ({ read, enabled, root, appInternalName, token, inBuilder, pending, unavailable, shouldRefresh }) => {
  const [snapshot, setSnapshot] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => setAttempt(value => value + 1), [])

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    const { signal } = controller
    let timer
    let lastData
    let refreshes = 0
    const refresh = () => {
      if (document.hidden) {
        timer = setTimeout(refresh, DOMAIN_REFRESH_MS)
        return
      }
      refreshes += 1
      load(true)
    }
    const load = async (refreshing = false) => {
      const data = await read({ root, appInternalName }, token, signal)
      if (signal.aborted) return
      const failedRefresh = refreshing && data.status !== 'ready'
      if (!failedRefresh && (!lastData || !deepEqual(lastData, data))) {
        lastData = data
        setSnapshot({ root, appInternalName, token, attempt, data })
      }
      if (refreshes < MAX_DOMAIN_REFRESHES && (failedRefresh || shouldRefresh?.(data))) {
        timer = setTimeout(refresh, DOMAIN_REFRESH_MS)
      }
    }
    // Builder can change the catalog. Reload when entering or returning from it, and while a known custom domain is being verified.
    load()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [read, enabled, root, appInternalName, token, inBuilder, attempt, shouldRefresh])

  const current = snapshot?.root === root && snapshot?.appInternalName === appInternalName && snapshot?.token === token && snapshot?.attempt === attempt
  const catalog = current ? snapshot.data : pending
  return useMemo(() => enabled ? { ...catalog, retry } : unavailable, [enabled, catalog, retry, unavailable])
}

export const BuilderSitesProvider = ({ enabled, children }) => {
  const [ordering] = useApi()
  const [{ user, token }] = useSession()
  const { pathname } = useLocation()
  const { root, appInternalName } = ordering
  const canRead = enabled && Boolean(root && token) && canAccessBuilder(user?.level)
  const { isReadOnly } = getDashboardRoleFlags(user)
  const { privacy: previewPrivacy } = useStorePreview(canRead)
  const inBuilder = /^\/builder(?:\/|$)/.test(pathname)
  const params = { root, appInternalName, token, inBuilder }
  const sites = useCatalogRead({ ...params, read: readBuilderSites, enabled: canRead, pending: loading, unavailable, shouldRefresh: shouldRefreshDomains })
  const apps = useCatalogRead({ ...params, read: readBuilderApps, enabled: canRead && !isReadOnly, pending: appsLoading, unavailable: appsUnavailable })
  const value = useMemo(() => canRead
    ? { ...sites, appCatalog: apps, previewPrivacy, previewLoading: previewPrivacy === null }
    : unavailable, [canRead, sites, apps, previewPrivacy])
  return <BuilderSitesContext.Provider value={value}>{children}</BuilderSitesContext.Provider>
}

export const useBuilderSites = () => useContext(BuilderSitesContext)
