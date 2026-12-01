// what the review of an import shows and sends. The service's proposal (SITE_IMPORT_CONTRACT.md) comes as items of five
// kinds; nothing here reads the network.

/** The groups of the review, in the order they are listed; a group lists the items of its `kinds`. */
export const IMPORT_GROUPS = [
  // the logo is the most visible thing of a site, so it goes first
  { kind: 'theme_logo', kinds: ['theme_logo'], title: (t) => t('BUILDER_IMPORT_GROUP_LOGO', 'Logo') },
  // then the hero of the home page, whose style is one click
  { kind: 'theme_hero', kinds: ['theme_hero'], title: (t) => t('BUILDER_IMPORT_GROUP_HERO', 'Hero') },
  { kind: 'page', kinds: ['page'], title: (t) => t('BUILDER_TAB_PAGES', 'Pages') },
  { kind: 'navigation', kinds: ['navigation'], title: (t) => t('BUILDER_TAB_NAVIGATION', 'Navigation') },
  { kind: 'faq', kinds: ['faq'], title: (t) => t('BUILDER_IMPORT_GROUP_FAQ', 'FAQ') },
  { kind: 'site_setting', kinds: ['site_setting', 'form_recipients'], title: (t) => t('BUILDER_IMPORT_GROUP_SETTINGS', 'Website settings') },
  { kind: 'store_field', kinds: ['store_field'], title: (t) => t('BUILDER_IMPORT_GROUP_STORE', 'Store details') },
  { kind: 'hours', kinds: ['hours'], title: (t) => t('BUILDER_IMPORT_GROUP_HOURS', 'Hours') }
]

const PREVIEW_MAX = 140
const clip = (text) => (text.length > PREVIEW_MAX ? `${text.slice(0, PREVIEW_MAX).trimEnd()}…` : text)

const humanize = (value) => {
  const text = String(value || '').replace(/[_-]+/g, ' ').trim()
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : ''
}

/** Only http(s) addresses become links: what a site says about itself is not trusted as a URL. */
export const safeUrl = (value) => {
  try {
    const url = new URL(String(value))
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null
  } catch (err) {
    return null
  }
}

export const hostOf = (value) => {
  const url = safeUrl(value)
  return url ? new URL(url).host.replace(/^www\./, '') : String(value || '')
}

/** An address without the scheme and `www.`, as short as a link needs to be: `old.example/about`. */
export const shortUrl = (value) => {
  const url = safeUrl(value)
  if (!url) return String(value || '')
  const { host, pathname, search } = new URL(url)
  // The query stays: a YouTube video is `watch?v=…`, and two of them must not read the same
  const text = `${host.replace(/^www\./, '')}${pathname.replace(/\/$/, '')}${search}`
  return text.length > 48 ? `${text.slice(0, 47)}…` : text
}

/** The http(s) addresses of a list, once each, as `{ href, label }`; `label` is the text a link shows. */
export const linksOf = (list, label = shortUrl) => {
  const seen = new Set()
  return (Array.isArray(list) ? list : []).flatMap(entry => {
    const href = safeUrl(typeof entry === 'string' ? entry : entry?.url)
    if (!href || seen.has(href)) return []
    seen.add(href)
    return [{ href, label: (typeof entry === 'object' && entry?.label) || label(href) }]
  })
}

/** a page read from several pages of the old site lists them; one page is the source chip's. */
export const sourceLinksOf = (item) => {
  const links = linksOf(item.sourceUrls)
  return links.length > 1 ? links : []
}

const THUMBS_MAX = 6
const hasPictures = (item) => item.kind === 'page' || (item.kind === 'store_field' && (item.value?.field === 'logo' || item.value?.field === 'header'))

/** The pictures an item brings (`item.images`), for a page and the logo and cover image: the first few and how many more there are. */
export const thumbsOf = (item) => {
  const urls = hasPictures(item) ? linksOf(item.images).map(link => link.href) : []
  return { shown: urls.slice(0, THUMBS_MAX), more: Math.max(0, urls.length - THUMBS_MAX) }
}

/** What the website source read (`details`): the pages, the videos it found and the documents (PDFs). Empty when it says nothing. */
export const readOf = (source) => {
  if (source.id !== 'website' || !source.details) return null
  const pages = linksOf(source.details.pagesRead)
  const videos = linksOf(source.details.videos)
  const documents = linksOf(source.details.documents)
  return pages.length || videos.length || documents.length ? { pages, videos, documents } : null
}

const pick = (texts, language) => {
  if (typeof texts === 'string') return texts
  if (!texts || typeof texts !== 'object') return ''
  return texts[language] || Object.values(texts).find(Boolean) || ''
}

const SOURCE_NAMES = { google: 'Google', yelp: 'Yelp', opentable: 'OpenTable' }
export const sourceName = (id, t) => SOURCE_NAMES[id] || (id === 'website' ? t('BUILDER_IMPORT_SOURCE_WEBSITE', 'Your website') : humanize(id))

const FIELD_NAMES = {
  description: (t) => t('BUILDER_IMPORT_FIELD_DESCRIPTION', 'Description'),
  slogan: (t) => t('BUILDER_IMPORT_FIELD_SLOGAN', 'Slogan'),
  phone: (t) => t('BUILDER_IMPORT_FIELD_PHONE', 'Phone'),
  cellphone: (t) => t('BUILDER_IMPORT_FIELD_MOBILE', 'Mobile phone'),
  email: (t) => t('BUILDER_IMPORT_FIELD_EMAIL', 'Email'),
  logo: (t) => t('BUILDER_IMPORT_FIELD_LOGO', 'Logo'),
  header: (t) => t('BUILDER_IMPORT_FIELD_HEADER', 'Cover image'),
  facebook_profile: () => 'Facebook',
  instagram_profile: () => 'Instagram',
  tiktok_profile: () => 'TikTok',
  whatsapp_number: () => 'WhatsApp'
}

// The names of Builder › Website settings where they exist there; «Description» alone would read like the store's
const SETTING_NAMES = {
  description: (t) => t('BUILDER_IMPORT_SETTING_DESCRIPTION', 'Site description'),
  home_title: (t) => t('BUILDER_IMPORT_SETTING_HOME_TITLE', 'Home page title'),
  'seo.title_template': (t) => t('BUILDER_IMPORT_SETTING_SEO_TITLE', 'Search title template'),
  'seo.description_template': (t) => t('BUILDER_IMPORT_SETTING_SEO_DESCRIPTION', 'Search description template'),
  'smart_banner.apple_id': (t) => t('BUILDER_THEME_SITE_APPLE_ID', 'App Store app ID'),
  'smart_banner.android_id': (t) => t('BUILDER_THEME_SITE_ANDROID_ID', 'Google Play app ID'),
  'tracking.ga4_id': (t) => t('BUILDER_THEME_SITE_TRACKING_GA4', 'GA4 measurement ID'),
  'tracking.gtm_id': (t) => t('BUILDER_THEME_SITE_TRACKING_GTM', 'Google Tag Manager container ID'),
  'tracking.meta_pixel_id': (t) => t('BUILDER_THEME_SITE_TRACKING_META', 'Meta Pixel ID'),
  footer_html: (t) => t('BUILDER_THEME_SITE_FOOTER_HTML', 'Footer content')
}

/** The setting a `site_setting` item sets: `value.path`, or what follows `site_setting:` in its id. */
export const settingPath = (item) => (item.kind === 'site_setting' ? String(item.value?.path || String(item.id).replace(/^site_setting:/, '')) : '')

export const itemTitle = (item, t) => {
  const value = item.value || {}
  switch (item.kind) {
    case 'page': return value.name || humanize(value.slug) || item.id
    case 'navigation': return t('BUILDER_IMPORT_ITEM_NAVIGATION', 'Header and footer links')
    case 'faq': return t('BUILDER_IMPORT_ITEM_FAQ', 'Frequently asked questions')
    case 'store_field': return (FIELD_NAMES[value.field]?.(t)) || humanize(value.field) || item.id
    case 'hours': return t('BUILDER_IMPORT_ITEM_HOURS', 'Opening hours')
    case 'site_setting': return (SETTING_NAMES[settingPath(item)]?.(t)) || humanize(settingPath(item).replace(/\./g, ' ')) || item.id
    case 'form_recipients': return t('BUILDER_FORM_RECIPIENTS', 'Form recipients')
    case 'theme_logo': return t('BUILDER_IMPORT_ITEM_LOGO', 'Logo for light and dark backgrounds')
    case 'theme_hero': return t('BUILDER_IMPORT_ITEM_HERO', 'Home page hero')
    default: return item.id
  }
}

const twoDigits = (number) => String(Number(number) || 0).padStart(2, '0')

// 2024-01-07 was a Sunday: the schedule starts on Sunday
const weekday = (index, language) => {
  try {
    return new Intl.DateTimeFormat(language, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 7 + index)))
  } catch (err) {
    return String(index)
  }
}

const hoursText = (value, language, t) => {
  const schedule = Array.isArray(value) ? value : value?.schedule
  if (!Array.isArray(schedule)) return ''
  return schedule.map((day, index) => {
    const lapses = day?.enabled ? (day.lapses || []).map(lapse => `${twoDigits(lapse.open?.hour)}:${twoDigits(lapse.open?.minute)}–${twoDigits(lapse.close?.hour)}:${twoDigits(lapse.close?.minute)}`) : []
    return `${weekday(index, language)} ${lapses.length ? lapses.join(', ') : t('BUILDER_IMPORT_CLOSED', 'closed')}`
  }).join(' · ')
}

const linksText = (links, language) => (Array.isArray(links) ? links : [])
  .map(link => pick(link.labels, language) || link.target)
  .filter(Boolean)
  .join(', ')

const navigationText = (value, language, t) => {
  const parts = [['header', t('BUILDER_IMPORT_NAV_HEADER', 'Header')], ['footer', t('BUILDER_IMPORT_NAV_FOOTER', 'Footer')]]
    .map(([list, label]) => (value?.[list]?.length ? `${label}: ${linksText(value[list], language)}` : ''))
    .filter(Boolean)
  return parts.join(' · ')
}

const faqText = (value, language, t) => {
  const rows = Array.isArray(value) ? value : []
  if (!rows.length) return ''
  const first = pick(rows[0].question, language)
  const count = rows.length === 1 ? t('BUILDER_IMPORT_FAQ_ONE', '1 question') : t('BUILDER_IMPORT_FAQ_OTHER', '_count_ questions').replace('_count_', rows.length)
  return first ? `${count} · ${first}` : count
}

const pageText = (value, t) => {
  const sections = Array.isArray(value?.sections) ? value.sections : []
  if (!sections.length) return t('BUILDER_IMPORT_PAGE_NO_SECTIONS', 'No sections')
  const count = sections.length === 1 ? t('BUILDER_IMPORT_SECTION_ONE', '1 section') : t('BUILDER_IMPORT_SECTION_OTHER', '_count_ sections').replace('_count_', sections.length)
  return `${count}: ${sections.map(section => humanize(section.type)).join(', ')}`
}

/** «Carousel · 4 images» / «Image»: the hero the theme has now (`{ style, slides }`). */
const heroText = (raw, t) => {
  if (raw.style !== 'carousel') return t('BUILDER_IMPORT_HERO_IMAGE', 'Image')
  const count = Array.isArray(raw.slides) ? raw.slides.filter(Boolean).length : 0
  const slides = count === 1 ? t('BUILDER_IMPORT_HERO_IMAGES_ONE', '1 image') : t('BUILDER_IMPORT_HERO_IMAGES_OTHER', '_count_ images').replace('_count_', count)
  return [t('BUILDER_IMPORT_HERO_CAROUSEL', 'Carousel'), count && slides].filter(Boolean).join(' · ')
}

/** A stored `<p>…</p>` as the text it says. The parsed document is inert (no script runs, nothing loads) and only its text is kept: it is never put in the page as HTML. */
export const plainText = (html) => (new DOMParser().parseFromString(String(html), 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim()

/** «Your store’s email + a@b.com, c@d.com»: the form recipients, in the shape the service sends them. */
const recipientsText = (raw, t) => [
  raw?.include_store && t('BUILDER_IMPORT_RECIPIENTS_STORE', 'Your store’s email'),
  (Array.isArray(raw?.emails) ? raw.emails : []).filter(Boolean).join(', ')
].filter(Boolean).join(' + ')

/**
 * A short text for what an item brings (`item.value`) or what is there now (`item.current`, in any of the shapes the service
 * sends it: the stored page, the saved lists, the field's text). Empty when there is nothing to say.
 */
export const describeValue = (kind, raw, ctx) => {
  const { language, t, path } = ctx
  if (raw == null || raw === '') return ''
  let text = ''
  if (typeof raw === 'string' || typeof raw === 'number') text = path === 'footer_html' ? plainText(raw) : String(raw)
  else if (kind === 'page') text = raw.sections ? pageText(raw, t) : raw.name || ''
  else if (kind === 'navigation') text = navigationText(raw, language, t)
  else if (kind === 'faq') text = faqText(raw, language, t)
  else if (kind === 'hours') text = hoursText(raw, language, t)
  else if (kind === 'store_field' || kind === 'site_setting') text = describeValue(kind, raw.value, ctx)
  else if (kind === 'form_recipients') text = recipientsText(raw, t)
  else if (kind === 'theme_hero') text = heroText(raw, t)
  return clip(text)
}

const hasInnerValue = (item) => item.kind === 'store_field' || item.kind === 'site_setting'

export const previewOf = (item, ctx) => describeValue(item.kind, hasInnerValue(item) ? item.value?.value : item.value, { ...ctx, path: settingPath(item) })

/** What the owner has now (`item.current`). */
export const currentOf = (item, ctx) => describeValue(item.kind, item.current, { ...ctx, path: settingPath(item) })

/** The other IDs the old site had (`candidates`), once each and without the one proposed; text only, there is nothing to choose. */
export const candidatesOf = (item) => {
  const proposed = item.value?.value
  return [...new Set((Array.isArray(item.candidates) ? item.candidates : []).filter(id => typeof id === 'string' && id.trim()).map(id => id.trim()))].filter(id => id !== proposed)
}

const SEO_TEMPLATES = ['seo.title_template', 'seo.description_template']

/**
 * The text of a search template as it will read (`Preview: …`): `{name}` becomes the store's name when the record brings it, and
 * `{cuisine}` and `{city}` keep their markers (the website fills them in). Empty for any other item.
 */
export const seoPreview = (item, record) => {
  if (!SEO_TEMPLATES.includes(settingPath(item)) || typeof item.value?.value !== 'string') return ''
  const name = record?.storeName || record?.businessName
  // Without the name the preview would only repeat the template
  if (typeof name !== 'string' || !name.trim() || !item.value.value.includes('{name}')) return ''
  return clip(item.value.value.split('{name}').join(name.trim()))
}

/** Items with a `current` replace something the owner has. */
export const hasCurrent = (item) => item.current != null && item.current !== '' && item.current !== false

const LOGO_SIDES = [
  { side: 'light', slot: 'logotype' },
  { side: 'dark', slot: 'logotype_inverse' }
]

/**
 * the two logos of the theme (`theme_logo`), one per background, from what the import brings (`item.value`) or what the
 * theme has now (`item.current`). `url` is null when that side has none (or is not an http(s) address); `generated` marks the side the
 * AI recolored from the logo of the site.
 */
export const logoSides = (item, source = 'value') => LOGO_SIDES.map(({ side, slot }) => ({
  side,
  url: source === 'value' && item.value?.generated === slot && /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(item.value[slot])
    ? item.value[slot]
    : safeUrl(item[source]?.[slot]),
  generated: source === 'value' && item.value?.generated === slot
}))

const HERO_MAX = 6

/**
 * the hero of the home page (`theme_hero`) as the review shows it. `options` are the styles the owner can pick: a
 * carousel needs two slides or more, an image needs its picture; `style` is the one chosen from the start (the service's, unless
 * it has no picture to show). A video is never an option (the import does not host it): it comes as `video` to open and upload in Theme.
 */
export const heroOf = (item) => {
  const value = item.value || {}
  const slides = linksOf(value.slides).map(link => link.href).slice(0, HERO_MAX)
  const image = safeUrl(value.image)
  const options = [slides.length > 1 && 'carousel', image && 'image'].filter(Boolean)
  const video = safeUrl(value.video?.url)
  return {
    slides,
    image,
    options,
    style: options.includes(value.style) ? value.style : options[0] || null,
    detected: value.detected,
    video: video ? { href: video, poster: safeUrl(value.video?.poster) } : null
  }
}

/**
 * How an item compares with an earlier import (`item.diff`): `changed` is the site's news over what the owner never
 * touched, so it starts selected and replacing; `edited` and `removed` are the owner's own doing and wait for a choice.
 */
const DIFF_BADGES = {
  new: { family: 'progress', label: (t) => t('BUILDER_IMPORT_DIFF_NEW', 'New') },
  changed: { family: 'review', label: (t) => t('BUILDER_IMPORT_DIFF_CHANGED', 'Updated on your site') },
  edited: { family: 'pending', label: (t) => t('BUILDER_IMPORT_DIFF_EDITED', 'You edited this') },
  removed: { family: 'pending', label: (t) => t('BUILDER_IMPORT_DIFF_REMOVED', 'You removed this') }
}

export const diffBadge = (diff, t) => (DIFF_BADGES[diff] ? { family: DIFF_BADGES[diff].family, label: DIFF_BADGES[diff].label(t) } : null)

/** tracking IDs and form recipients come from the old site, not from the owner: they are never checked for them. */
export const isFromOldSite = (item) => item.review === 'old_site'

const ownerDecides = (item) => item.diff === 'edited' || item.diff === 'removed' || isFromOldSite(item)

export const oldSiteBadge = (item, t) => (isFromOldSite(item) ? { family: 'review', label: t('BUILDER_IMPORT_OLD_SITE', 'From your old site') } : null)

/** The line under an item from the old site: what to check before bringing it over. */
export const oldSiteHelp = (item, t) => {
  if (!isFromOldSite(item)) return ''
  if (item.kind === 'form_recipients') {
    const confirm = t('BUILDER_IMPORT_OLD_SITE_RECIPIENTS', 'We’ll email each address to confirm before it gets messages.')
    return item.warning === 'missing_store_email' ? [t('BUILDER_FORM_STORE_EMAIL_MISSING', 'No store email is available for this website.'), confirm].join(' ') : confirm
  }
  if (settingPath(item).startsWith('smart_banner.')) return t('BUILDER_IMPORT_OLD_SITE_APP', 'Check it’s your own app before your website promotes it.')
  return settingPath(item).startsWith('tracking.') ? t('BUILDER_IMPORT_OLD_SITE_TRACKING', 'Check it’s yours: your old provider may have added its own.') : ''
}

/** An app the old ordering provider built (`warning: provider_app`): the website would promote a competitor's app. */
export const providerAppWarning = (item, t) => (item.warning === 'provider_app'
  ? t('BUILDER_IMPORT_PROVIDER_APP', 'This looks like your old provider’s app. Promoting it would send your customers to them.')
  : '')

/** A page that changed is written whole and could overwrite what its fingerprint does not see: the owner turns «Replace what I have» on. */
const startsReplacing = (item) => item.diff === 'changed' && hasCurrent(item) && item.kind !== 'page'

/** What is selected when the review opens: the service's `checked`, never an item that would replace something the owner touched. */
export const initialSelection = (items) => new Set(items
  .filter(item => item.checked && !ownerDecides(item) && (!hasCurrent(item) || startsReplacing(item)))
  .map(item => item.id))

/** «Replace what I have» starts on only for what changed on the site and the owner never touched (not a page). */
export const initialReplacing = (items) => new Set(items.filter(item => startsReplacing(item) && item.checked && !isFromOldSite(item)).map(item => item.id))

/** Importer versions are `major.minor.patch`; a record without one is the first importer's. */
const versionParts = (version) => String(version || '1.0.0').split('.').map(part => parseInt(part, 10) || 0)

export const isOlderVersion = (version, latest) => {
  if (!latest) return false
  const a = versionParts(version)
  const b = versionParts(latest)
  for (let i = 0; i < 3; i++) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) < (b[i] || 0)
  }
  return false
}

/**
 * The body of the apply: the selected items in the proposal's order; `confirmOverwrite` only where «Replace what I have» is on, and
 * the hero always carries its `option` (the style picked in `styles`, by item id; the one it started with otherwise).
 */
export const buildApprovals = (items, selected, replacing, styles = {}) => items
  .filter(item => selected.has(item.id))
  .map(item => {
    const option = item.kind === 'theme_hero' ? styles[item.id] || heroOf(item).style : null
    return { itemId: item.id, expectedCurrent: item.current ?? null, ...(option && { option }), ...(hasCurrent(item) && replacing.has(item.id) && { confirmOverwrite: true }) }
  })

/** Why a source was not used, in words: `reason` is the service's code. */
export const sourceReason = (source, t) => {
  switch (source.reason) {
    case 'name_mismatch': return t('BUILDER_IMPORT_REASON_NAME', 'Looks like a different restaurant: the name doesn’t match yours.')
    case 'no_phone_or_address_match': return t('BUILDER_IMPORT_REASON_PHONE_ADDRESS', 'Looks like a different restaurant: the phone and address don’t match yours.')
    case 'disabled': return t('BUILDER_IMPORT_REASON_DISABLED', 'This source is turned off.')
    case 'not_found': return t('BUILDER_IMPORT_REASON_NOT_FOUND', 'We couldn’t find your restaurant here.')
    case 'fetch_failed': return t('BUILDER_IMPORT_REASON_FETCH_FAILED', 'We couldn’t read it this time.')
    default: return source.status === 'discarded' ? t('BUILDER_IMPORT_REASON_DISCARDED', 'It doesn’t look like your restaurant, so nothing from it is used.') : ''
  }
}

const SOURCE_STATUS = {
  used: { family: 'done', label: (t) => t('BUILDER_IMPORT_SOURCE_USED', 'Used') },
  discarded: { family: 'review', label: (t) => t('BUILDER_IMPORT_SOURCE_DISCARDED', 'Not used') },
  disabled: { family: 'pending', label: (t) => t('BUILDER_IMPORT_SOURCE_OFF', 'Turned off') },
  not_found: { family: 'pending', label: (t) => t('BUILDER_IMPORT_SOURCE_NOT_FOUND', 'Not found') },
  failed: { family: 'cancel', label: (t) => t('BUILDER_IMPORT_SOURCE_FAILED', 'Failed') }
}

const HISTORY_STATUS = {
  applied: { family: 'done', label: (t) => t('BUILDER_IMPORT_RESULT_APPLIED', 'Applied') },
  ready: { family: 'review', label: (t) => t('BUILDER_IMPORT_STATUS_READY', 'Ready') },
  running: { family: 'progress', label: (t) => t('BUILDER_IMPORT_STATUS_RUNNING', 'Reading') },
  failed: { family: 'cancel', label: (t) => t('BUILDER_IMPORT_RESULT_FAILED', 'Failed') }
}

/** The state of a past import in the history. */
export const historyStatus = (status, t) => {
  const known = HISTORY_STATUS[status] || HISTORY_STATUS.failed
  return { family: known.family, label: known.label(t) }
}

export const sourceStatus = (status, t) => {
  const known = SOURCE_STATUS[status] || SOURCE_STATUS.failed
  return { family: known.family, label: known.label(t) }
}

const RESULT_STATUS = {
  conflict: { family: 'review', label: (t) => t('BUILDER_THEME_CHANGED', 'Changed') },
  applied: { family: 'done', label: (t) => t('BUILDER_IMPORT_RESULT_APPLIED', 'Applied') },
  skipped: { family: 'pending', label: (t) => t('BUILDER_IMPORT_RESULT_SKIPPED', 'Skipped') },
  failed: { family: 'cancel', label: (t) => t('BUILDER_IMPORT_RESULT_FAILED', 'Failed') }
}

export const resultStatus = (status, t) => {
  const known = RESULT_STATUS[status] || RESULT_STATUS.failed
  return { family: known.family, label: known.label(t) }
}

/** What a skipped or failed result says, from the service's `code` (`ok` is a plain success). */
export const resultReason = (result, t) => {
  // The logo went to a theme with changes that are not published yet
  if (result.status === 'applied') return result.code === 'saved_to_draft' ? t('BUILDER_IMPORT_CODE_SAVED_TO_DRAFT', 'Saved to your theme draft. Publish it in Theme.') : ''
  switch (result.code) {
    case 'current_changed': return t('BUILDER_IMPORT_DIFF_EDITED', 'You edited this')
    case 'no_theme': return t('BUILDER_IMPORT_CODE_NO_THEME', 'This website has no theme yet.')
    case 'not_empty': return t('BUILDER_IMPORT_CODE_NOT_EMPTY', 'You already had a value here, so it stays.')
    case 'already_applied': return t('BUILDER_IMPORT_CODE_ALREADY_APPLIED', 'This was already applied.')
    case 'unsupported_field': return t('BUILDER_IMPORT_CODE_UNSUPPORTED', 'This detail can’t be imported yet.')
    case 'empty_value': return t('BUILDER_IMPORT_CODE_EMPTY', 'There was nothing to bring over.')
    case 'slug.unique': return t('BUILDER_IMPORT_CODE_SLUG', 'Another page uses this address.')
    default: return result.status === 'failed'
      ? t('BUILDER_IMPORT_CODE_FAILED', 'We couldn’t save it. Apply it again later.')
      : t('BUILDER_IMPORT_CODE_SKIPPED', 'It was skipped.')
  }
}

/** Items the service already wrote (or had written): they show as applied and can't be marked again. */
export const appliedIds = (results) => (results || [])
  .filter(result => result.status === 'applied' || result.code === 'already_applied')
  .map(result => result.itemId)
