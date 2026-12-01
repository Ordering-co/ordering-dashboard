import { BUILDER_FRANCHISE_PUBLIC_PAGE_SIZE, getBuilderTheme, listBuilderFranchisePublicBusinesses, listBuilderThemes } from '../components/Builder/builderApi'

const PLACEHOLDERS = new Set(['/default-logo.png', '/default-favicon.png', '/og-default.png'])
const FRANCHISE_MAX_PAGES = 3
const FEATURED_LIMIT = 8

const publicRead = async (ordering, code, path, signal) => {
  if (!ordering.root || signal?.aborted) return null
  try {
    const response = await fetch(`${ordering.root}/${path}`, {
      headers: code ? { 'X-App-X': code } : {},
      signal
    })
    if (!response.ok) return null
    const body = await response.json()
    return body?.error ? null : body?.result
  } catch {
    return null
  }
}

export const readBuilderThumbnailTheme = async (ordering, token, site, signal) => {
  // The Builder editor's resolved theme includes unpublished edits. The storefront read
  // returns the published theme and the site images used by the Worker.
  if (site.published && site.code) {
    const query = new URLSearchParams({
      params: 'site(id,social_share,header,logo),theme',
      theme_version: '2',
      product_type: site.product_type ?? 'marketplace_website'
    })
    const result = await publicRead(ordering, site.code, `frontends/first_load?${query}`, signal)
    if (result?.site?.id != null && String(result.site.id) === String(site.id)) {
      return { values: result.theme?.values, metadata: result.site }
    }
  }

  if (!ordering.root || !token || signal?.aborted) return {}
  const themes = await listBuilderThemes(ordering, token, site.id)
  if (themes.error || !Array.isArray(themes.result) || signal?.aborted) return {}
  const themeId = themes.result.find(theme => theme.active)?.id
  if (themeId == null) return {}
  const theme = await getBuilderTheme(ordering, token, site.id, themeId)
  const detail = theme.result
  if (theme.error || !detail) return {}
  const values = site.published
    ? (detail.has_draft ? detail.values : detail.resolved ?? detail.values)
    : detail.draft_values ?? detail.values ?? detail.resolved
  return { values }
}

const imageUrl = (value, base) => {
  if (typeof value !== 'string' || !value.trim() || /^(null|undefined)$/i.test(value.trim())) return null
  try {
    const url = new URL(value.trim(), base || undefined)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || PLACEHOLDERS.has(url.pathname)) return null
    return url.href
  } catch {
    return null
  }
}

/** The Worker takes the first pictured featured dish at or above the median price. */
const leadDish = (products, resolveImage) => {
  if (!Array.isArray(products)) return null
  const pictured = products.filter(product => product?.id != null && product.featured)
    .slice(0, FEATURED_LIMIT)
    .map(product => ({ image: resolveImage(product.image ?? product.images), price: Number(product.price) }))
    .filter(dish => dish.image)
  const prices = pictured.map(dish => dish.price).filter(Number.isFinite).sort((a, b) => a - b)
  if (!prices.length) return pictured[0]?.image
  const middle = Math.floor(prices.length / 2)
  const median = prices.length % 2 ? prices[middle] : (prices[middle - 1] + prices[middle]) / 2
  return pictured.find(dish => dish.price >= median)?.image
}

const franchiseHeader = async (ordering, franchiseId, mainStore, signal) => {
  if (franchiseId == null) return null
  for (let page = 1; page <= FRANCHISE_MAX_PAGES && !signal?.aborted; page++) {
    const { result, error, pagination } = await listBuilderFranchisePublicBusinesses(ordering, franchiseId, page, { fields: 'id,header', signal })
    if (error || !Array.isArray(result) || !result.length) return null
    const main = mainStore == null || mainStore === '' ? result[0] : result.find(store => String(store?.id) === String(mainStore))
    if (main) return main.header
    const pages = Number(pagination?.total_pages)
    if (pages ? page >= pages : result.length < BUILDER_FRANCHISE_PUBLIC_PAGE_SIZE) return null
  }
  return null
}

export const readBuilderSiteShareImage = async (ordering, site, { values, metadata }, signal) => {
  const settings = { ...site.settings, ...values?.site }
  const images = values?.images
  const resolveImage = value => imageUrl(value, site.url)
  const socialShare = resolveImage(settings.social_share) || resolveImage(metadata?.social_share)
  if (socialShare) return socialShare

  const siteImage = () => resolveImage(settings.header) || resolveImage(metadata?.header) ||
    resolveImage(settings.logo) || resolveImage(metadata?.logo) || resolveImage(images?.placeholder?.business_header)
  if (settings.experience !== 'full_website' || settings.tracking_only) return siteImage()

  const mode = settings.mode || (site.business_id ? 'single_store' : site.franchise_id ? 'franchise' : 'marketplace')
  if (mode === 'single_store') {
    const businessRef = settings.business_slug || site.business_id
    if (!businessRef) return siteImage()
    const business = await publicRead(ordering, site.code, `business/${encodeURIComponent(businessRef)}?params=id,header,logo,open`, signal)
    const header = resolveImage(business?.header)
    if (header) return header
    // Keep this to one menu read. The Worker can additionally try other order types,
    // future opening times and category-based automatic picks.
    if (business?.id != null && business.open !== false) {
      const products = await publicRead(ordering, site.code, `business/${encodeURIComponent(business.id)}/products?type=1&version=v2&params=id,price,featured,images`, signal)
      const dish = leadDish(products, resolveImage)
      if (dish) return dish
    }
    return resolveImage(business?.logo) || siteImage()
  }
  if (mode === 'franchise') {
    const header = await franchiseHeader(ordering, settings.franchise_id ?? site.franchise_id, settings.main_store, signal)
    return resolveImage(header) || siteImage()
  }
  return resolveImage(images?.home_hero) || siteImage()
}
