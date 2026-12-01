// the onboarding creates a Builder website of type "One store" for the restaurant and the arrival links to it.
// `request` is createOnboardingApi().request. Everything here is idempotent: a crash or a lost response resumes instead of duplicating.
const BASE = '/dashboard/builder/products'
const TYPE = 'marketplace_website'
const PAGE_SIZE = 50
const MAX_PAGES = 10

const siteUrl = host => {
  if (!host || typeof host !== 'string' || (/^[a-z]+:/i.test(host) && !/^https?:\/\//i.test(host))) return null
  try {
    const url = new URL(/^https?:\/\//i.test(host) ? host : `https://${host}`)
    return url.protocol === 'https:' && !url.username && !url.password ? url.origin : null
  } catch { return null }
}

// The server cannot filter by business, so the owner's sites are matched here.
const listSites = async request => {
  const where = JSON.stringify([{ attribute: 'product_type', value: [TYPE] }])
  const sites = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { result, pagination } = await request(`${BASE}?${new URLSearchParams({ page, page_size: PAGE_SIZE, where })}`, { withPagination: true })
    if (!Array.isArray(result)) throw new Error('invalid_response')
    sites.push(...result.filter(site => site?.product_type === TYPE))
    const pages = Number(pagination?.total_pages)
    if (pages ? page >= pages : result.length < PAGE_SIZE) return sites
  }
  // Never create from a partial list: the site may be on a page not read.
  throw new Error('incomplete_builder_catalog')
}

// The address of an active site: its own domain once that is active, else the temporal one.
const websiteLink = async (request, site) => {
  if (site.product_status !== 'active') return null
  let domain
  try { domain = (await request(`${BASE}/${site.id}/domain`)).domain } catch {}
  const own = domain?.own?.status === 'active' ? siteUrl(domain.own.name) : null
  return own || siteUrl(domain?.temporal_domain) || siteUrl(site.temporal_domain)
}

export const ensureOnboardingWebsite = async ({ request, business, color, logo, description, journal, save = () => {} }) => {
  const businessId = Number(business.id)
  const name = String(business.name ?? '').trim()
  if (!name || !Number.isInteger(businessId) || businessId <= 0) return null
  const sites = (await listSites(request)).sort((a, b) => a.id - b.id)
  const mine = Number(journal?.businessId) === businessId ? journal : null
  const unfinished = mine && !mine.done

  let site = sites.find(candidate => Number(candidate.business_id) === businessId)
  let writing = false
  if (site) writing = Boolean(unfinished) && Number(mine.productId) === Number(site.id)
  // Done before and the site is gone: the owner removed it, so it is not created again.
  else if (mine?.done) return null
  else {
    if (unfinished && mine.productId) {
      try { site = await request(`${BASE}/${mine.productId}`) } catch (error) { if (!error.rejected) throw error }
      if (site && site.business_id != null && Number(site.business_id) !== businessId) site = null
    }
    // Only after a POST may have been sent (the marker) is a same-name draft ours; otherwise it is the owner's own and is left alone.
    if (mine?.creating) site ||= sites.find(candidate => candidate.business_id == null && candidate.name === name.slice(0, 100) && candidate.product_status === 'draft')
    if (!site) await save({ businessId, productId: null, creating: true, done: false })
    site ||= await request(BASE, { method: 'POST', body: { product_type: TYPE, name: name.slice(0, 100) } })
    writing = true
    await save({ businessId, productId: site.id, done: false })
  }

  // A site the owner already has is never rewritten: they may have edited it in the Builder.
  if (writing) {
    const text = String(description ?? '').trim().slice(0, 160)
    await request(`${BASE}/${site.id}`, { method: 'PUT', body: { name: name.slice(0, 100), business_id: businessId, settings: { name: name.slice(0, 50), ...(text && { description: text }) } } })
    const logotype = typeof logo === 'string' && logo.length <= 2048 && /^https:\/\/[^\s]+$/i.test(logo) ? logo : null
    const primary = /^#[0-9a-f]{6}$/i.test(color ?? '') ? color : null
    if (primary || logotype) {
      // Color and logo are optional and independent: each PUT merges over the draft, and a rejection of one never discards the other.
      // The site goes live with its defaults when nothing could be saved.
      let theme
      try { theme = (await request(`${BASE}/${site.id}/themes`)).find(row => row.active) } catch {}
      let saved = false
      const put = async values => {
        try { await request(`${BASE}/${site.id}/themes/${theme.id}/draft`, { method: 'PUT', body: { values } }); saved = true } catch {}
      }
      if (theme) {
        if (primary) await put({ tokens: { color: { primary } } })
        if (logotype) await put({ images: { logotype } })
        if (saved) { try { await request(`${BASE}/${site.id}/themes/${theme.id}/publish`, { method: 'POST' }) } catch {} }
      }
    }
    site = { ...site, ...await request(`${BASE}/${site.id}/status`, { method: 'PUT', body: { product_status: 'active' } }) }
    await save({ businessId, productId: site.id, done: true })
  }

  return websiteLink(request, site)
}

/**
 * Read-only: the link of the website the onboarding made for this store, or null (no such site, not active, no domain yet). It never
 * creates or changes anything, so Settings can use it for any project.
 */
export const findOnboardingWebsiteUrl = async ({ request, businessId }) => {
  const site = (await listSites(request)).sort((a, b) => a.id - b.id).find(candidate => Number(candidate.business_id) === Number(businessId))
  return site ? websiteLink(request, site) : null
}
