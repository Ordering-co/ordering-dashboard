export const STOREFRONT_PRODUCT_TYPES = ['marketplace_website', 'franchise_website']

export const STOREFRONT_LEGACY_TYPES = ['orderingweb', 'franchiseweb', 'web_marketplace_26']

export const isStorefrontWebsite = (site) => {
  if (!site) return false
  const productType = site.product_type
  if (productType !== null && productType !== undefined && productType !== '') {
    return STOREFRONT_PRODUCT_TYPES.includes(productType)
  }
  return STOREFRONT_LEGACY_TYPES.includes(site.type)
}

export const getWebsiteDomain = (site) => {
  const domain = site?.domain
  const own = typeof domain === 'string' ? domain : domain?.name
  const raw = typeof own === 'string' && own.trim() ? own : site?.url
  if (typeof raw !== 'string') return ''
  return raw.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '')
}

export const getWebsiteOptionLabel = (site) => {
  const domain = getWebsiteDomain(site)
  const name = site?.name || (site?.id !== undefined ? `#${site.id}` : '')
  return domain ? `${name} (${domain})` : name
}

export const getLinkableWebsites = (sites, selfId) =>
  (Array.isArray(sites) ? sites : []).filter(site => isStorefrontWebsite(site) && String(site.id) !== String(selfId))

export const toWebsiteOptions = (sites, selfId, noneLabel) => [
  { value: '', label: noneLabel },
  ...getLinkableWebsites(sites, selfId).map(site => ({ value: site.id, label: getWebsiteOptionLabel(site) }))
]

export const parseWebsiteValue = (value) => (value === '' || value === null || value === undefined ? null : Number(value))
