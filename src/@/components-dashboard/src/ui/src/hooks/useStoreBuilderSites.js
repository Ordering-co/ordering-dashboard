import { useEffect, useState } from 'react'

import { useApi, useSession } from '~components'
import { useSite } from '../../../contexts/SiteContext'
import { getStoreBuilderDestinations, readOwnerBuilderSites } from '../../../utils/builderSites'
import { createOnboardingApi } from '../../../utils/storeOnboardingApi'
import { useBuilderSites } from '../contexts/BuilderSitesContext'

export const useStoreBuilderSites = (business, enabled) => {
  const [ordering] = useApi()
  const [{ token, user }] = useSession()
  const { root } = ordering
  const adminCatalog = useBuilderSites()
  const [{ sites: siteMetadata }] = useSite()
  const [ownerSnapshot, setOwnerSnapshot] = useState(null)
  const businessId = business?.id
  const canReadOwner = enabled && user?.level === 2 && businessId != null && Boolean(root && token)

  useEffect(() => {
    if (!canReadOwner) return
    const controller = new AbortController()
    const { request } = createOnboardingApi({ root, token, signal: controller.signal })
    readOwnerBuilderSites(request, businessId).then(catalog => {
      if (!controller.signal.aborted) setOwnerSnapshot({ root, token, businessId, catalog })
    })
    return () => controller.abort()
  }, [canReadOwner, root, token, businessId])

  const ownerCatalog = ownerSnapshot && ownerSnapshot.root === root && ownerSnapshot.token === token && ownerSnapshot.businessId === businessId
    ? ownerSnapshot.catalog
    : { status: 'loading', sites: [] }
  const catalog = user?.level === 0 ? adminCatalog : canReadOwner ? ownerCatalog : { status: 'unavailable', sites: [] }

  return { ...catalog, destinations: getStoreBuilderDestinations(catalog.sites, business, siteMetadata) }
}
