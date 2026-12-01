// The editable shape of a Full Website page (contract CONTRACT-1766) and what goes to the API.
//
// A draft is what the editor holds:
//   { slug, enabled, public, seo_title, seo_description, seo_image,
//     sections: [{ id, type, visible, settings }]            (the array's order is the page's order),
//     translations: { [language code]: { name, section_texts: { [section id]: { title, body, label, html, items } } } } }
// The default language's `name` is the page's `name`. `toPayload` and `toChanges` turn it into the API's body.

export const SECTION_TYPES = ['rich_text', 'gallery', 'form', 'faq', 'order_cta', 'app_cta', 'html', 'reviews', 'visit', 'locations']

export const FORM_TYPES = ['contact', 'catering', 'event']

/** What each type writes per language; its settings (image, images, form_type) are the same in every language. */
export const SECTION_TEXTS = {
  rich_text: ['title', 'body'],
  gallery: [],
  form: ['title'],
  faq: ['title', 'items'],
  order_cta: ['title', 'label'],
  app_cta: ['title', 'label'],
  html: ['html'],
  reviews: ['title'],
  visit: ['title'],
  locations: ['title']
}

export const isSlug = (value) => /^[a-z0-9-]+$/.test(String(value ?? ''))

/** Addresses the API keeps for itself (`slug.reserved`): `/page/app` is the app download. */
export const RESERVED_SLUGS = ['app']

export const isHttpUrl = (value) => /^https?:\/\/\S+$/i.test(String(value ?? '').trim())

/** The first `type-n` a page doesn't use yet: ids are the section's identity (its texts hang from it), so they never change. */
export const nextSectionId = (type, sections) => {
  const taken = new Set(sections.map(section => section.id))
  let n = 1
  while (taken.has(`${type}-${n}`)) n++
  return `${type}-${n}`
}

/** The draft without a section and the texts it had in every language, so a new section that takes its id starts empty. */
export const withoutSection = (draft, id) => ({
  ...draft,
  sections: draft.sections.filter(section => section.id !== id),
  translations: Object.fromEntries(Object.entries(draft.translations).map(([code, translation]) => [
    code,
    { ...translation, section_texts: Object.fromEntries(Object.entries(translation.section_texts || {}).filter(([key]) => key !== id)) }
  ]))
})

export const newSection = (type, sections) => ({
  id: nextSectionId(type, sections),
  type,
  visible: true,
  settings: type === 'form' ? { form_type: 'contact' } : {}
})

export const emptyDraft = (defaultCode) => ({
  slug: '',
  enabled: true,
  public: true,
  seo_title: '',
  seo_description: '',
  seo_image: '',
  sections: [],
  translations: { [defaultCode]: { name: '', section_texts: {} } }
})

const text = (value) => (typeof value === 'string' ? value : '')

/** A page as the API sends it (the Builder gets every section and translation) into a draft. */
export const draftFromPage = (page, defaultCode) => {
  const sections = [...(Array.isArray(page?.sections) ? page.sections : [])]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map(section => ({ id: section.id, type: section.type, visible: section.visible !== false, settings: { ...(section.settings || {}) } }))
  const translations = Object.fromEntries(Object.entries(page?.translations || {}).map(([code, translation]) => [
    code,
    { name: text(translation?.name), section_texts: { ...(translation?.section_texts || {}) } }
  ]))
  if (!translations[defaultCode]) translations[defaultCode] = { name: text(page?.name), section_texts: {} }
  return {
    slug: text(page?.slug),
    enabled: page?.enabled !== false,
    public: page?.public !== false,
    seo_title: text(page?.seo_title),
    seo_description: text(page?.seo_description),
    seo_image: text(page?.seo_image),
    sections,
    translations
  }
}

const trimmed = (value) => text(value).trim()

/** A section's texts without what is empty (it falls back to the default language) and a FAQ without its blank rows. */
const cleanTexts = (type, texts) => {
  const result = {}
  SECTION_TEXTS[type].forEach(field => {
    if (field === 'items') {
      const items = (Array.isArray(texts?.items) ? texts.items : [])
        .map(item => ({ question: trimmed(item?.question), answer: trimmed(item?.answer) }))
        .filter(item => item.question || item.answer)
      if (items.length) result.items = items
    } else if (field === 'html') {
      if (trimmed(texts?.html)) result.html = text(texts.html)
    } else if (trimmed(texts?.[field])) {
      result[field] = trimmed(texts[field])
    }
  })
  return result
}

const cleanSettings = (section) => {
  const { image, images, form_type: formType } = section.settings || {}
  if (section.type === 'rich_text') return trimmed(image) ? { image: trimmed(image) } : {}
  if (section.type === 'gallery') {
    const list = (Array.isArray(images) ? images : []).map(trimmed).filter(Boolean)
    return list.length ? { images: list } : {}
  }
  if (section.type === 'form') return { form_type: formType || 'contact' }
  return {}
}

/** The draft as the API takes it, everything that is empty left out: two drafts that say the same serialize the same. */
export const serialize = (draft, defaultCode) => {
  const sections = draft.sections.map((section, order) => ({ id: section.id, type: section.type, order, visible: section.visible !== false, settings: cleanSettings(section) }))
  const translations = {}
  Object.entries(draft.translations).forEach(([code, translation]) => {
    const sectionTexts = {}
    // By id, not by position: moving a section must not read as a change of its texts
    ;[...draft.sections].sort((a, b) => (a.id < b.id ? -1 : 1)).forEach(section => {
      const texts = cleanTexts(section.type, translation?.section_texts?.[section.id])
      if (Object.keys(texts).length) sectionTexts[section.id] = texts
    })
    const name = trimmed(translation?.name)
    if (code === defaultCode || name || Object.keys(sectionTexts).length) translations[code] = { ...(name ? { name } : {}), section_texts: sectionTexts }
  })
  return {
    slug: trimmed(draft.slug),
    name: translations[defaultCode]?.name || '',
    enabled: draft.enabled !== false,
    public: draft.public !== false,
    seo_title: trimmed(draft.seo_title),
    seo_description: trimmed(draft.seo_description),
    seo_image: trimmed(draft.seo_image),
    sections,
    translations
  }
}

/** The body of a new page: `enabled` and `public` are true unless said, and what is empty isn't sent. */
export const toPayload = (draft, defaultCode) => {
  const page = serialize(draft, defaultCode)
  return {
    slug: page.slug,
    name: page.name,
    ...(page.enabled ? {} : { enabled: false }),
    ...(page.public ? {} : { public: false }),
    ...(page.seo_title ? { seo_title: page.seo_title } : {}),
    ...(page.seo_description ? { seo_description: page.seo_description } : {}),
    ...(page.seo_image ? { seo_image: page.seo_image } : {}),
    sections: page.sections,
    translations: page.translations
  }
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/**
 * The body of an edit: only the fields that changed. `sections` is sent whole when its list, order, switches or settings
 * changed; each language that changed goes whole too, an emptied one as no texts. Nothing changed gives `{}`.
 */
export const toChanges = (original, draft, defaultCode) => {
  const before = serialize(original, defaultCode)
  const after = serialize(draft, defaultCode)
  const changes = {}
  ;['slug', 'name', 'enabled', 'public'].forEach(key => { if (before[key] !== after[key]) changes[key] = after[key] })
  ;['seo_title', 'seo_description', 'seo_image'].forEach(key => { if (before[key] !== after[key]) changes[key] = after[key] || null })
  if (!same(before.sections, after.sections)) changes.sections = after.sections
  const translations = {}
  new Set([...Object.keys(before.translations), ...Object.keys(after.translations)]).forEach(code => {
    if (!same(before.translations[code], after.translations[code])) translations[code] = after.translations[code] || { section_texts: {} }
  })
  if (Object.keys(translations).length) changes.translations = translations
  return changes
}

/**
 * What the editor can say is wrong before it asks the API: `slug` (`required`, `format`, `reserved`), `name` (`required`), `seo_image`
 * and each section's `image`, `images` (`url`), keyed `section.<id>.<field>`.
 */
export const validate = (draft, defaultCode) => {
  const errors = {}
  const slug = trimmed(draft.slug)
  if (!slug) errors.slug = 'required'
  else if (!isSlug(slug)) errors.slug = 'format'
  else if (RESERVED_SLUGS.includes(slug)) errors.slug = 'reserved'
  if (!trimmed(draft.translations[defaultCode]?.name)) errors.name = 'required'
  if (trimmed(draft.seo_image) && !isHttpUrl(draft.seo_image)) errors.seo_image = 'url'
  draft.sections.forEach(section => {
    const { image, images } = section.settings || {}
    if (section.type === 'rich_text' && trimmed(image) && !isHttpUrl(image)) errors[`section.${section.id}.image`] = 'url'
    if (section.type === 'gallery' && (Array.isArray(images) ? images : []).some(url => trimmed(url) && !isHttpUrl(url))) errors[`section.${section.id}.images`] = 'url'
  })
  return errors
}
