import {
  BUILDER_PAGE_SIZE_MAX,
  BUILDER_PRODUCT_TYPES,
  getBuilderThemeSchema,
  listBuilderProducts
} from '../../components/Builder/builderApi'
import { readSettingsDeclaration } from '../../utils/settingsSupport'

// (point 3): the products of the project and what each says about the project's settings. Only GET requests.
//
// - Builder products: every page of `GET {builder}/products`, grouped by `product_type`. Every product of a type follows the
//   same schema, so `GET {builder}/products/{id}/theme/schema` is asked once per type, for its first product.
// - Legacy sites (`GET {root}/sites`, those with no `product_type`): they publish no schema, so they are always «not declared».
//
// A failure never becomes a claim: a type whose schema cannot be read is «not declared», and a list that cannot be read adds
// nothing. When nothing is read the result is an empty list and the Dashboard shows nothing.

// The Dashboard (the admin app) does not take the project's order settings: it is not a product that «applies» them.
const EXCLUDED_PRODUCT_TYPES = ['dashboard']
const EXCLUDED_LEGACY_CODES = ['web_dashboard_x']
const LISTED_PRODUCT_TYPES = BUILDER_PRODUCT_TYPES.filter(type => !EXCLUDED_PRODUCT_TYPES.includes(type))
// Archived products are not live anywhere: they do not apply the settings
const LISTED_PRODUCT_STATUSES = ['draft', 'active']
const MAX_PRODUCT_PAGES = 20

const listProducts = async (ordering, token) => {
  const products = []
  let page = 1
  let totalPages = 1
  while (page <= totalPages && page <= MAX_PRODUCT_PAGES) {
    const response = await listBuilderProducts(ordering, token, {
      page,
      pageSize: BUILDER_PAGE_SIZE_MAX,
      productTypes: LISTED_PRODUCT_TYPES,
      productStatuses: LISTED_PRODUCT_STATUSES
    })
    if (response.error || !Array.isArray(response.result)) return products
    products.push(...response.result)
    totalPages = Number(response.pagination?.total_pages) || 1
    page += 1
  }
  return products
}

const listLegacySites = async (ordering, token) => {
  try {
    const response = await fetch(`${ordering.root}/sites`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    })
    const body = await response.json()
    if (!response.ok || body?.error || !Array.isArray(body?.result)) return []
    return body.result.filter(site => (
      site &&
      (site.product_type === null || site.product_type === undefined || site.product_type === '') &&
      !EXCLUDED_LEGACY_CODES.includes(site.code)
    ))
  } catch (err) {
    return []
  }
}

const readTypeDeclaration = async (ordering, token, productId) => {
  try {
    const response = await getBuilderThemeSchema(ordering, token, productId)
    if (response.error) return null
    return readSettingsDeclaration(response.result?.schema)
  } catch (err) {
    return null
  }
}

/**
 * `[{ id, kind: 'builder' | 'legacy', productType?, code?, name?, declaration }]`, one entry per product type and one per
 * legacy site code. `declaration` is `Map | null` (`readSettingsDeclaration`). Never rejects.
 */
export const loadSettingsSupport = async (ordering, token) => {
  if (!ordering?.root || !token) return []
  const [products, sites] = await Promise.all([
    listProducts(ordering, token).catch(() => []),
    listLegacySites(ordering, token)
  ])

  const firstByType = new Map()
  products.forEach((product) => {
    if (product?.id == null || !product.product_type || EXCLUDED_PRODUCT_TYPES.includes(product.product_type)) return
    if (!firstByType.has(product.product_type)) firstByType.set(product.product_type, product)
  })
  const builderEntries = await Promise.all(Array.from(firstByType, async ([productType, product]) => ({
    id: `builder:${productType}`,
    kind: 'builder',
    productType,
    declaration: await readTypeDeclaration(ordering, token, product.id)
  })))

  const legacyByCode = new Map()
  sites.forEach((site) => {
    const code = site.code || site.type || site.name
    if (!code || legacyByCode.has(code)) return
    legacyByCode.set(code, {
      id: `legacy:${code}`,
      kind: 'legacy',
      code: site.code || null,
      name: site.name || String(code),
      declaration: null
    })
  })

  return [...builderEntries, ...legacyByCode.values()]
}
