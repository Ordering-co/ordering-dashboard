import React, { useEffect, useId, useState } from 'react'

import { ArrowDown, ArrowUp, ChevronDown, ChevronLeft, Info, Trash2 } from '../../Shared/Icon'
import { Button, ConfirmDialog, IconButton, InlineNotice, Menu, SelectField, Switch, TextArea, TextField } from '../../Shared/Product'
import '../BuilderWebSite/builder-site.css'
import '../ThemeSchemaEditor/theme-editor.css'
import { ImageUrlField, SectionFields } from './SectionFields'
import { SECTION_TYPES, draftFromPage, emptyDraft, newSection, toChanges, toPayload, validate, withoutSection } from './pageModel'
import './builder-pages.css'

/** The type's name, as the Builder says it. */
export const sectionTypeName = (t, type) => ({
  rich_text: t('BUILDER_PAGES_SECTION_RICH_TEXT', 'Text and image'),
  gallery: t('BUILDER_PAGES_SECTION_GALLERY', 'Gallery'),
  form: t('BUILDER_PAGES_SECTION_FORM', 'Form'),
  faq: t('BUILDER_PAGES_SECTION_FAQ', 'Questions and answers'),
  order_cta: t('BUILDER_PAGES_SECTION_ORDER_CTA', 'Order button'),
  app_cta: t('BUILDER_PAGES_SECTION_APP_CTA', 'App button'),
  html: t('BUILDER_PAGES_SECTION_HTML', 'Custom HTML'),
  reviews: t('BUILDER_PAGES_SECTION_REVIEWS', 'Reviews'),
  visit: t('BUILDER_PAGES_SECTION_VISIT', 'Visit us'),
  locations: t('BUILDER_PAGES_SECTION_LOCATIONS', 'Our locations')
}[type] || type)

const slugify = (value) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

const API_ERRORS = {
  'page.invalid': (t) => t('BUILDER_PAGES_ERROR_PAGE_INVALID', 'Some details of this page aren’t valid. Check the ones marked and try again.'),
  'sections.invalid': (t) => t('BUILDER_PAGES_ERROR_SECTIONS_INVALID', 'A section isn’t valid. Check that each form has a type and each image is a link.'),
  'translations.invalid': (t) => t('BUILDER_PAGES_ERROR_TRANSLATIONS_INVALID', 'A translation isn’t valid. Check the texts of each language.'),
  'page.not_found': (t) => t('BUILDER_PAGES_ERROR_NOT_FOUND', 'This page doesn’t exist anymore. Go back to the list.'),
  'site.not_found': (t) => t('BUILDER_PAGES_ERROR_SITE_NOT_FOUND', 'This website doesn’t exist anymore.')
}

/**
 * A page of the website: its address and switches, its search and sharing details, and its content (a name and a list of
 * sections, with their texts in each language). `page` is the API's page, or null for a new one. `onSave(pageId, body)` sends
 * `body` (the whole page when `pageId` is null, only what changed otherwise) and answers `{ ok, errorCodes, page }`.
 * `isLinked(slug)` says whether the navigation links to that address: changing it asks first.
 */
export const PageEditor = ({ t, page, languages, defaultCode, isLinked, onSave, onBack }) => {
  const [original, setOriginal] = useState(() => (page ? draftFromPage(page, defaultCode) : emptyDraft(defaultCode)))
  const [draft, setDraft] = useState(original)
  const [pageId, setPageId] = useState(page?.id ?? null)
  const [code, setCode] = useState(defaultCode)
  const [open, setOpen] = useState({})
  const [slugTouched, setSlugTouched] = useState(!!page)
  const [attempted, setAttempted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [apiCodes, setApiCodes] = useState([])
  const [leaving, setLeaving] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const idBase = useId()

  const changes = toChanges(original, draft, defaultCode)
  const dirty = Object.keys(changes).length > 0
  const problems = validate(draft, defaultCode)
  const isDefault = code === defaultCode
  const languageName = (language) => language.isDefault ? t('BUILDER_PAGES_LANGUAGE_DEFAULT', '_name_ (default)').replace('_name_', language.name) : language.name
  const defaultName = languages.find(language => language.isDefault)?.name || defaultCode

  useEffect(() => {
    if (!dirty) return
    const warn = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const patch = (fields) => setDraft(prev => ({ ...prev, ...fields }))
  const patchTranslation = (language, fn) => setDraft(prev => ({
    ...prev,
    translations: { ...prev.translations, [language]: fn(prev.translations[language] || { name: '', section_texts: {} }) }
  }))
  const patchSection = (id, fn) => setDraft(prev => ({ ...prev, sections: prev.sections.map(section => section.id === id ? fn(section) : section) }))
  const textsOf = (id) => draft.translations[code]?.section_texts?.[id] || {}
  const setText = (id, field, value) => patchTranslation(code, translation => ({
    ...translation,
    section_texts: { ...translation.section_texts, [id]: { ...translation.section_texts?.[id], [field]: value } }
  }))

  const setName = (value) => {
    patchTranslation(code, translation => ({ ...translation, name: value }))
    if (isDefault && !slugTouched) patch({ slug: slugify(value) })
  }
  const setSlug = (value) => {
    setSlugTouched(true)
    setApiCodes(prev => prev.filter(item => item !== 'slug.unique' && item !== 'slug.reserved'))
    patch({ slug: value })
  }

  const move = (index, step) => setDraft(prev => {
    const sections = [...prev.sections]
    ;[sections[index], sections[index + step]] = [sections[index + step], sections[index]]
    return { ...prev, sections }
  })
  const add = (type) => {
    const section = newSection(type, draft.sections)
    patch({ sections: [...draft.sections, section] })
    setOpen(prev => ({ ...prev, [section.id]: true }))
  }

  const discard = () => {
    setDraft(original)
    setApiCodes([])
    setAttempted(false)
  }

  const save = async ({ confirmed = false } = {}) => {
    setAttempted(true)
    if (Object.keys(problems).length) return
    if (!confirmed && pageId && changes.slug && isLinked?.(original.slug)) {
      setRenaming(true)
      return
    }
    setSaving(true)
    const answer = await onSave(pageId, pageId ? changes : toPayload(draft, defaultCode))
    setSaving(false)
    if (!answer.ok) {
      setApiCodes(answer.errorCodes)
      return
    }
    setApiCodes([])
    setAttempted(false)
    const saved = answer.page ? draftFromPage(answer.page, defaultCode) : draft
    setOriginal(saved)
    setDraft(saved)
    if (answer.page?.id !== undefined) setPageId(answer.page.id)
    setSlugTouched(true)
  }

  const slugError = apiCodes.includes('slug.unique')
    ? t('BUILDER_PAGES_ERROR_SLUG_UNIQUE', 'Another page already uses this address. Choose a different one.')
    : apiCodes.includes('slug.reserved') || problems.slug === 'reserved'
      ? t('BUILDER_PAGES_ERROR_SLUG_RESERVED', 'The address “app” is kept for the app download. Choose a different one.')
      : problems.slug === 'format' && draft.slug
        ? t('BUILDER_PAGES_ERROR_SLUG_FORMAT', 'Use lowercase letters, numbers and hyphens.')
        : attempted && problems.slug
          ? t('BUILDER_PAGES_ERROR_SLUG_REQUIRED', 'Enter the address of the page.')
          : undefined
  const nameError = attempted && problems.name ? t('BUILDER_PAGES_ERROR_NAME_REQUIRED', 'Enter the name of the page in the default language.') : undefined
  const messages = [...new Set(apiCodes.filter(item => API_ERRORS[item]).map(item => API_ERRORS[item](t)))]
  if (apiCodes.length && !messages.length && !apiCodes.every(item => item === 'slug.unique' || item === 'slug.reserved')) messages.push(t('BUILDER_PAGES_ERROR_SAVE', 'We couldn’t save the page. Try again.'))

  const back = () => (dirty ? setLeaving(true) : onBack())
  const title = draft.translations[defaultCode]?.name?.trim() || t('BUILDER_PAGES_NEW_PAGE', 'New page')

  return (
    <div className='odc-bp-page'>
      <div className='odc-bp-head'>
        <div>
          <Button variant='ghost' size='sm' icon={ChevronLeft} onClick={back}>{t('BUILDER_PAGES_BACK', 'All pages')}</Button>
          <h2>{title}</h2>
        </div>
      </div>

      <InlineNotice
        tone='info'
        icon={Info}
        live={false}
        className='odc-bs-savebar'
        action={
          <span className='odc-bs-actions'>
            <Button disabled={!dirty || saving} onClick={discard}>{t('DISCARD', 'Discard')}</Button>
            <Button variant='primary' busy={saving} disabled={!dirty || saving} onClick={() => save()}>
              {pageId ? t('SAVE', 'Save') : t('BUILDER_PAGES_CREATE', 'Create page')}
            </Button>
          </span>
        }
      >
        {t('BUILDER_PAGES_SAVE_NOTICE', 'Changes reach the website when you save.')}
      </InlineNotice>
      {messages.map(message => <p key={message} role='alert' className='odc-bs-line' data-tone='danger'>{message}</p>)}

      <section className='odc-te-card' aria-labelledby={`${idBase}-page`}>
        <header className='odc-te-card-head'><h3 id={`${idBase}-page`}>{t('BUILDER_PAGES_CARD_PAGE', 'Page')}</h3></header>
        <div className='odc-bp-fields'>
          <TextField
            label={t('BUILDER_PAGES_FIELD_SLUG', 'Address')}
            hint={t('BUILDER_PAGES_FIELD_SLUG_HINT', 'The page opens at /page/_slug_. Lowercase letters, numbers and hyphens.').replace('_slug_', draft.slug || '…')}
            required
            requiredLabel={t('REQUIRED', 'Required')}
            value={draft.slug}
            error={slugError}
            autoComplete='off'
            spellCheck={false}
            onChange={setSlug}
          />
          <div className='odc-bp-switches'>
            <div className='odc-bp-switch'>
              <Switch checked={draft.enabled} onCheckedChange={(next) => patch({ enabled: next })}>{t('BUILDER_PAGES_FIELD_ENABLED', 'Enabled')}</Switch>
              <p className='odc-bp-help'>{t('BUILDER_PAGES_FIELD_ENABLED_HINT', 'Turn it off to take the page offline.')}</p>
            </div>
            <div className='odc-bp-switch'>
              <Switch checked={draft.public} onCheckedChange={(next) => patch({ public: next })}>{t('BUILDER_PAGES_FIELD_PUBLIC', 'Public')}</Switch>
              <p className='odc-bp-help'>{t('BUILDER_PAGES_FIELD_PUBLIC_HINT', 'Shown to every visitor of the website.')}</p>
            </div>
          </div>
        </div>
      </section>

      <section className='odc-te-card' aria-labelledby={`${idBase}-seo`}>
        <header className='odc-te-card-head'><h3 id={`${idBase}-seo`}>{t('BUILDER_PAGES_CARD_SEO', 'Search and sharing')}</h3></header>
        <div className='odc-bp-fields'>
          <TextField label={t('BUILDER_PAGES_FIELD_SEO_TITLE', 'Search title')} value={draft.seo_title} onChange={(value) => patch({ seo_title: value })} />
          <TextArea label={t('BUILDER_PAGES_FIELD_SEO_DESCRIPTION', 'Search description')} rows={2} value={draft.seo_description} onChange={(value) => patch({ seo_description: value })} />
          <ImageUrlField t={t} label={t('BUILDER_PAGES_FIELD_SEO_IMAGE', 'Sharing image link')} value={draft.seo_image} error={!!problems.seo_image} onChange={(value) => patch({ seo_image: value })} />
        </div>
      </section>

      <section className='odc-te-card' aria-labelledby={`${idBase}-content`}>
        <header className='odc-te-card-head'><h3 id={`${idBase}-content`}>{t('BUILDER_PAGES_CARD_CONTENT', 'Content')}</h3></header>
        <div className='odc-bp-fields'>
          {languages.length > 1 && (
            <>
              <div className='odc-bp-language'>
                <SelectField
                  label={t('BUILDER_PAGES_LANGUAGE', 'Language of the texts')}
                  value={code}
                  options={languages.map(language => ({ value: language.code, label: languageName(language) }))}
                  onValueChange={setCode}
                />
              </div>
              <InlineNotice tone='info' icon={Info} live={false}>
                {isDefault
                  ? t('BUILDER_PAGES_FALLBACK_DEFAULT', 'This is the default language. The other languages show these texts wherever they have none of their own.')
                  : t('BUILDER_PAGES_FALLBACK_OTHER', 'Anything you leave empty shows in _language_, the default language.').replace('_language_', defaultName)}
              </InlineNotice>
            </>
          )}
          <TextField
            label={t('BUILDER_PAGES_FIELD_NAME', 'Page name')}
            required={isDefault}
            requiredLabel={t('REQUIRED', 'Required')}
            value={draft.translations[code]?.name || ''}
            placeholder={isDefault ? undefined : draft.translations[defaultCode]?.name || undefined}
            error={isDefault ? nameError : undefined}
            onChange={setName}
          />
        </div>
        {draft.sections.length === 0 && <p className='odc-bp-empty'>{t('BUILDER_PAGES_NO_SECTIONS', 'This page has no sections yet. Add the first one below.')}</p>}
        <ul className='odc-bp-sections' aria-label={t('BUILDER_PAGES_SECTIONS', 'Sections')}>
          {draft.sections.map((section, index) => {
            const name = sectionTypeName(t, section.type)
            const title = textsOf(section.id).title || draft.translations[defaultCode]?.section_texts?.[section.id]?.title
            const expanded = !!open[section.id]
            const bodyId = `${idBase}-${section.id}`
            const sectionErrors = { image: problems[`section.${section.id}.image`], images: problems[`section.${section.id}.images`] }
            return (
              <li key={section.id} className='odc-te-section' data-hidden={!section.visible ? 'true' : undefined}>
                <button type='button' className='odc-bp-toggle' aria-expanded={expanded ? 'true' : 'false'} aria-controls={bodyId} onClick={() => setOpen(prev => ({ ...prev, [section.id]: !prev[section.id] }))}>
                  <ChevronDown className='odc-icon' aria-hidden='true' />
                  <span className='odc-bp-toggle-text'>
                    {name}
                    {title && <span className='odc-bp-toggle-hint'>{title}</span>}
                  </span>
                </button>
                <div className='odc-te-section-actions'>
                  <span className='odc-te-section-moves'>
                    <IconButton icon={ArrowUp} size='sm' disabled={index === 0} label={t('BUILDER_THEME_MOVE_UP', 'Move _name_ up').replace('_name_', name)} onClick={() => move(index, -1)} />
                    <IconButton icon={ArrowDown} size='sm' disabled={index === draft.sections.length - 1} label={t('BUILDER_THEME_MOVE_DOWN', 'Move _name_ down').replace('_name_', name)} onClick={() => move(index, 1)} />
                  </span>
                  <span className='odc-te-section-show'>
                    <Switch label={t('BUILDER_THEME_SHOW_SECTION', 'Show _name_').replace('_name_', name)} checked={section.visible} onCheckedChange={(next) => patchSection(section.id, item => ({ ...item, visible: next }))} />
                  </span>
                  <IconButton icon={Trash2} size='sm' label={t('BUILDER_PAGES_REMOVE_SECTION', 'Remove _name_').replace('_name_', name)} onClick={() => setDraft(prev => withoutSection(prev, section.id))} />
                </div>
                {expanded && (
                  <div id={bodyId} role='group' aria-label={name} className='odc-bp-section-body'>
                    <SectionFields
                      t={t}
                      section={section}
                      texts={textsOf(section.id)}
                      fallback={draft.translations[defaultCode]?.section_texts?.[section.id]}
                      isDefault={isDefault}
                      errors={sectionErrors}
                      setText={(field, value) => setText(section.id, field, value)}
                      setSettings={(settings) => patchSection(section.id, item => ({ ...item, settings: { ...item.settings, ...settings } }))}
                    />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
        <div className='odc-bp-add'>
          <Menu
            label={t('BUILDER_PAGES_ADD_SECTION', 'Add section')}
            align='start'
            triggerVariant='secondary'
            items={SECTION_TYPES.map(type => ({ key: type, label: sectionTypeName(t, type), onSelect: () => add(type) }))}
          />
        </div>
      </section>

      <ConfirmDialog
        open={renaming}
        tone='primary'
        title={t('BUILDER_PAGES_RENAME_TITLE', 'Change the address of this page?')}
        confirmLabel={t('BUILDER_PAGES_RENAME_CONFIRM', 'Change address')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={() => { setRenaming(false); save({ confirmed: true }) }}
        onCancel={() => setRenaming(false)}
      >
        <p>{t('BUILDER_PAGES_RENAME_HELP', 'Links in your navigation point to this page by its address. They’ll stop working until you choose the page again in Navigation.')}</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={leaving}
        title={t('BUILDER_THEME_LEAVE_TITLE', 'Leave without saving?')}
        confirmLabel={t('BUILDER_THEME_LEAVE', 'Leave')}
        cancelLabel={t('BUILDER_THEME_STAY', 'Stay')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={() => { setLeaving(false); onBack() }}
        onCancel={() => setLeaving(false)}
      >
        <p>{t('BUILDER_THEME_LEAVE_HELP', 'You have changes you haven’t saved. They’ll be lost.')}</p>
      </ConfirmDialog>
    </div>
  )
}
