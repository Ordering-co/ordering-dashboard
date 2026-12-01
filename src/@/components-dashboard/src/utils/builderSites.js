import { BUILDER_APP_TYPES, BUILDER_PAGE_SIZE_MAX, getBuilderErrorKind, listBuilderProducts } from '../components/Builder/builderApi'
import { STOREFRONT_PRODUCT_TYPES } from './storefrontWebsite'

const statuses = ['active', 'draft']

export const builderSiteUrl = (address) => {
  if (typeof address !== 'string' || !address.trim()) return null
  const value = address.trim()
  try {
    const url = new URL(value.includes('://') ? value : `https://${value}`)
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null
  } catch {
    return null
  }
}

export const getConfiguredBuilderDomain = (product) => {
  const domain = product?.domain
  const name = typeof domain === 'string' ? domain : domain?.name
  return typeof name === 'string' && name.trim() ? name.trim() : null
}

export const getReadyBuilderDomain = product => {
  const status = product?.domain_status
  // Products from older API deployments don't report domain readiness.
  return status === undefined || status === 'active' ? getConfiguredBuilderDomain(product) : null
}

export const builderPreviewUnavailableLabel = t => t('BUILDER_SITE_PREVIEW_ADDRESS_UNAVAILABLE', 'This site has no available preview address.')

const toSite = product => {
  const published = product.product_status === 'active'
  const ownDomain = published && builderSiteUrl(getReadyBuilderDomain(product))
  const url = ownDomain || builderSiteUrl(product.temporal_domain)
  return { ...product, published, url, previewUnavailable: url === null && product.domain_status !== undefined }
}

const readBuilderCatalog = async (ordering, token, signal, productTypes) => {
  const products = new Map()
  for (let page = 1; !signal?.aborted; page++) {
    const response = await listBuilderProducts(ordering, token, {
      page,
      pageSize: BUILDER_PAGE_SIZE_MAX,
      productTypes,
      productStatuses: statuses,
      signal
    })
    const failure = getBuilderErrorKind(response)
    if (page === 1 && (['disabled', 'not_found', 'no_access'].includes(failure) || [401, 403].includes(response.status))) return { status: 'unavailable', products: [] }
    if (failure || !Array.isArray(response.result)) break
    let advanced = false
    for (const product of response.result) {
      if (product?.id == null || !productTypes.includes(product.product_type) || !statuses.includes(product.product_status)) continue
      const key = String(product.id)
      if (!products.has(key)) advanced = true
      products.set(key, product)
    }
    const pages = Number(response.pagination?.total_pages)
    if (pages ? page >= pages : response.result.length < BUILDER_PAGE_SIZE_MAX) return { status: 'ready', products: [...products.values()] }
    // A server ignoring the page parameter must not keep the dashboard loading indefinitely.
    if (!pages && !advanced) break
  }
  return { status: 'error', products: [] }
}

/** Read the whole storefront catalog, including drafts, for an administrator. */
export const readBuilderSites = async (ordering, token, signal) => {
  const { status, products } = await readBuilderCatalog(ordering, token, signal, STOREFRONT_PRODUCT_TYPES)
  return { status, sites: products.map(toSite) }
}

/** Read apps separately so a failed list never hides the websites. */
export const readBuilderApps = async (ordering, token, signal) => {
  const { status, products } = await readBuilderCatalog(ordering, token, signal, BUILDER_APP_TYPES)
  return { status, apps: products }
}

export const builderSiteStatusLabel = (site, t) => site.published
  ? t('PUBLISHED', 'Published')
  : t('BUILDER_STATUS_DRAFT', 'Draft')

export const builderSiteScopeLabel = (site, t) => {
  if (site.business_id || site.scope === 'single_store') return t('BUILDER_SCOPE_ONE_STORE', 'One store')
  if (site.franchise_id || site.scope === 'franchise') return t('FRANCHISE', 'Franchise')
  return t('MARKETPLACE', 'Marketplace')
}

/** Observe the owner endpoint's availability without treating an empty catalog as a missing endpoint. */
export const readOwnerBuilderSites = async (request, businessId) => {
  try {
    const result = await request(`/business/${encodeURIComponent(businessId)}/builder_sites`)
    if (!Array.isArray(result) || !result.length) return { status: 'unavailable', sites: [] }
    return {
      status: 'ready',
      sites: result.filter(site => site?.id != null && site.published === true &&
        STOREFRONT_PRODUCT_TYPES.includes(site.product_type) && ['marketplace', 'single_store', 'franchise'].includes(site.scope))
        .map(site => {
          const url = builderSiteUrl(site.url)
          return { ...site, url, previewUnavailable: url === null }
        })
    }
  } catch {
    return { status: 'unavailable', sites: [] }
  }
}

const scopeForBusiness = (site, business) => {
  // The owner endpoint already checked the business and returned its matching scopes only.
  if (site.scope) return site.scope
  if (site.business_id != null) return String(site.business_id) === String(business.id) ? 'single_store' : null
  if (site.franchise_id != null) return String(site.franchise_id) === String(business.franchise_id) ? 'franchise' : null
  return site.product_type === 'marketplace_website' ? 'marketplace' : null
}

export const getStoreBuilderDestinations = (sites, business, siteMetadata = []) => {
  if (!business?.id || !business.slug) return []
  const slug = encodeURIComponent(business.slug)
  // Builder's product listing omits the store template. The shell already reads /sites, whose rows
  // carry it for the same site IDs. The Builder catalog still owns membership and the destination host.
  const templates = new Map((siteMetadata ?? []).map(site => [String(site.id), site.business_url_template]))
  return sites.flatMap(site => {
    if (site.settings?.tracking_only === true) return []
    const scope = scopeForBusiness(site, business)
    if (!scope) return []
    if (!site.url) return site.previewUnavailable ? [{ ...site, scope }] : []
    if (scope === 'single_store') return [{ ...site, scope }]

    const url = new URL(site.url)
    const template = site.business_url_template || templates.get(String(site.id)) || site.settings?.business_url_template
    const fallback = `/store/${slug}`
    // A site template is relative to its own host, and must identify the store.
    const path = typeof template === 'string' && template.includes(':business_slug') && !/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(template.trim())
      ? `/${template.trim().replace(/^\/+/, '').replaceAll(':business_slug', slug)}`
      : fallback
    const destination = new URL(path, url)
    const ownsStorePath = destination.origin === url.origin && !['/home', '/order'].includes(destination.pathname)
    return [{ ...site, scope, url: ownsStorePath ? destination.href : new URL(fallback, url).href }]
  })
}
