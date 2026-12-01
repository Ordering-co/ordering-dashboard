const SOURCES = new Map([
  ['img.cdn4dd.com', 'doordash'],
  ['tb-static.uber.com', 'ubereats']
])
const marketplaceSource = source => ['doordash', 'ubereats'].includes(source)
export const projectImagesEnabled = () => import.meta.env.VITE_MENU_IMPORT_PROJECT_IMAGES_ENABLED === 'true'

const sourceName = value => typeof value === 'string' ? value.toLowerCase() : null
const sourceUrl = value => {
  if (typeof value !== 'string' || value.length > 2048 || /[\s\p{Cc}]/u.test(value)) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url : null
  } catch { return null }
}
const sourceFor = url => url && !url.username && !url.password && !url.port ? SOURCES.get(url.hostname) : null

// Match the raw string so the URL parser cannot normalize an explicit default port or a different path into an accepted asset.
const PROJECT_ASSET = /^https:\/\/cloud-assets\.orderingplus\.com\/image\/upload\/([A-Za-z0-9_.-]{1,128})\/[a-f0-9]{64}\/1\.(?:jpg|png|webp|avif)$/
const assetProject = url => typeof url === 'string' && url === url.trim() ? PROJECT_ASSET.exec(url)?.[1] : undefined
const isProjectAsset = (url, project) => Boolean(project) && project !== '.' && project !== '..' && assetProject(url) === project

export const readImageJournal = (images, project) => Object.fromEntries(
  Object.entries(images ?? {}).filter(([source, url]) => sourceFor(sourceUrl(source)) && isProjectAsset(url, project))
)

export const onboardingBuilderLogo = (logo, business, project) => {
  if (!projectImagesEnabled() || isProjectAsset(logo, project)) return logo
  const isKnownOriginal = SOURCES.has(sourceUrl(logo)?.hostname) || (logo === business?.logoUrl && marketplaceSource(sourceName(business?.logoSource)))
  return isKnownOriginal || assetProject(logo) ? null : logo
}

const brandFields = ['logo', 'header']

// Keep original URLs in the draft. The request payloads alone use the stored URLs, so a later edit is never replaced by an old checkpoint.
export const prepareOnboardingImages = async ({
  form, imageOrigins, menuProvider, journal, checkpoint, existingBusiness,
  root, project, token, serviceUrl, fetcher, signal
}) => {
  const candidates = new Map()
  const collect = (url, origin) => {
    const source = sourceName(origin)
    if ((source && !marketplaceSource(source)) || typeof url !== 'string' || !/^https:\/\//i.test(url)) return false
    const parsed = sourceUrl(url)
    if (!source && !SOURCES.has(parsed?.hostname)) return false
    const hostSource = sourceFor(parsed)
    // One incompatible provenance claim blocks the URL even if another occurrence matches.
    const provider = (!source || source === hostSource ? hostSource : null) || null
    candidates.set(url, candidates.get(url) === null ? null : provider)
    return true
  }
  const branding = brandFields.filter(field => {
    const origin = imageOrigins?.[field]
    if (origin && origin.url !== form[field]) return false
    if (existingBusiness && existingBusiness[field] !== form[field]) return false
    return collect(form[field], origin?.source)
  })
  for (const category of form.categories) {
    collect(category.image, menuProvider)
    collect(category.header, menuProvider)
    for (const product of category.products) collect(product.images, menuProvider)
  }
  if (!candidates.size) return { form, branding }

  journal.images = readImageJournal(journal.images, project)
  const confirmed = ([url, source]) => source && journal.images[url]
  const remaining = [...candidates].filter(([url, source]) => source && !journal.images[url])
  const pending = () => {
    const stored = [...candidates].filter(confirmed).length
    return Object.assign(new Error('menu_import_images_pending'), {
      imageProgress: { total: candidates.size, stored, pending: candidates.size - stored }
    })
  }
  for (let offset = 0; offset < remaining.length; offset += 10) {
    if (signal?.aborted) throw new Error('cancelled')
    if (!serviceUrl || !project || !token) throw pending()
    const images = remaining.slice(offset, offset + 10).map(([url, source], index) => ({ id: String(offset + index + 1), url, source }))
    const timeout = AbortSignal.timeout(60000)
    let results
    try {
      const response = await fetcher(`${serviceUrl}/api/import/onboarding/images`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ project, orderingApiBaseUrl: root, images }),
        redirect: 'error',
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout
      })
      if (response.status !== 200) throw pending()
      results = (await response.json())?.images
    } catch {
      if (signal?.aborted) throw new Error('cancelled')
      throw pending()
    }
    if (!Array.isArray(results) || results.length > images.length) throw pending()
    let changed = false
    for (const { id, url } of images) {
      const items = results.filter(item => item?.id === id)
      if (items.length === 1 && items[0].status === 'stored' && isProjectAsset(items[0].url, project)) {
        journal.images[url] = items[0].url
        changed = true
      }
    }
    if (changed) await checkpoint?.(journal)
  }
  if (![...candidates].every(confirmed)) throw pending()

  const replace = value => candidates.has(value) ? journal.images[value] : value
  const declaredMenuSource = sourceName(menuProvider)
  const menuImage = declaredMenuSource && !marketplaceSource(declaredMenuSource) ? value => value : replace
  return {
    branding,
    form: {
      ...form,
      ...Object.fromEntries(branding.map(field => [field, replace(form[field])])),
      categories: form.categories.map(category => ({
        ...category,
        image: menuImage(category.image),
        header: menuImage(category.header),
        products: category.products.map(product => ({ ...product, images: menuImage(product.images) }))
      }))
    }
  }
}
