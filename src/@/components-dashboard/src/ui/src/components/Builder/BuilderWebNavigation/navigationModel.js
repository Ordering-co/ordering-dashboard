// The editable shape of a Full Website's navigation (contract CONTRACT-1766): `settings.navigation`,
// `{ header: [link], footer: [link] }`, a link being `{ type, target, order, labels: { [language code]: text } }`.
// The editor holds the lists as `{ header: [link], footer: [link] }` with a client `uid` per link (React's key) and no `order`
// (the array's order is it); `toNavigation` gives the API's shape back.

export const LINK_TYPES = ['page', 'section', 'order', 'system', 'external']

/** What a `system` link can point to; the footer also lists what the website fills with its social profiles and app badges. */
export const SYSTEM_TARGETS = { header: ['/gift-cards', '/signin'], footer: ['/gift-cards', '/signin', 'social', 'app_badges'] }

/** The system links the website fills itself: no address, and only in the footer. */
export const FILLED_TARGETS = ['social', 'app_badges']

export const isHttpUrl = (value) => /^https?:\/\/\S+$/i.test(String(value ?? '').trim())

let counter = 0
const uid = () => `link-${++counter}`

export const newLink = (type = 'page') => ({ uid: uid(), type, target: defaultTarget(type), labels: {} })

const defaultTarget = (type) => (type === 'order' ? '/order' : type === 'system' ? SYSTEM_TARGETS.header[0] : '')

/** The same link as another type: its target starts over (a page's slug means nothing to a section). */
export const withType = (link, type) => ({ ...link, type, target: defaultTarget(type) })

/** The same link in the other list, as a copy of its own. */
export const copyLink = (link) => ({ ...link, uid: uid(), labels: { ...link.labels } })

const fromApi = (links) => [...(Array.isArray(links) ? links : [])]
  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  .map(link => ({ uid: uid(), type: link.type, target: String(link.target ?? ''), labels: { ...(link.labels || {}) } }))

/** The navigation as the API sends it (or the default) into lists to edit. */
export const draftFromNavigation = (navigation) => ({ header: fromApi(navigation?.header), footer: fromApi(navigation?.footer) })

const cleanLabels = (labels) => Object.fromEntries(Object.entries(labels || {}).map(([code, label]) => [code, String(label ?? '').trim()]).filter(([, label]) => label))

/** The lists as the API takes them: ordered by position, labels without the empty ones. */
export const toNavigation = (draft) => Object.fromEntries(['header', 'footer'].map(list => [
  list,
  draft[list].map((link, order) => ({
    type: link.type,
    target: link.type === 'external' ? link.target.trim() : link.target,
    order,
    labels: cleanLabels(link.labels)
  }))
]))

/**
 * What the website's navigation is while nothing is saved: the contract's default, its labels in English, without the links to
 * a page the site doesn't have (`slugs`: the slugs of its own pages; the legal ones are links to pages like any other).
 */
export const defaultNavigation = (defaultCode, codes = [], slugs) => {
  // The contract wants the default language in every label map, so it gets the English text too, until the owner translates it
  const only = (text) => Object.fromEntries([defaultCode, ...(codes.includes('en') ? ['en'] : [])].map(code => [code, text]))
  const link = (type, target, text) => ({ type, target, labels: only(text) })
  const exists = (item) => item.type !== 'page' || !slugs || slugs.includes(item.target)
  const head = [
    link('order', '/order', 'Menu'),
    link('page', 'our-story', 'Our Story'),
    link('page', 'contact-us', 'Contact Us'),
    link('order', '/order', 'Order now')
  ]
  const footer = [
    ...head,
    link('page', 'privacy', 'Privacy'),
    link('page', 'terms', 'Terms'),
    link('page', 'accessibility', 'Accessibility'),
    link('system', 'social', 'Social'),
    link('system', 'app_badges', 'Get the app')
  ]
  const ordered = (links) => links.filter(exists).map((item, order) => ({ ...item, order }))
  return { header: ordered(head), footer: ordered(footer) }
}

/** Whether the link lacks its text in the default language. */
export const labelMissing = (link, defaultCode) => !String(link.labels?.[defaultCode] ?? '').trim()

/** `target` (nothing chosen) or `url` (an external address that isn't http(s)); else null. */
export const targetProblem = (link) => {
  if (link.type === 'external') return !link.target.trim() ? 'target' : isHttpUrl(link.target) ? null : 'url'
  if (link.type === 'page' || link.type === 'section') return link.target ? null : 'target'
  return null
}

export const linkProblem = (link, defaultCode) => (labelMissing(link, defaultCode) ? 'label' : targetProblem(link))

export const hasProblems = (draft, defaultCode) => ['header', 'footer'].some(list => draft[list].some(link => linkProblem(link, defaultCode)))
