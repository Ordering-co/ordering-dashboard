import React, { useEffect, useId, useState } from 'react'

import { BuilderSiteNavigation as BuilderSiteNavigationController, ToastType, useLanguage, useToast } from '../../../../../index'
import { ArrowDown, ArrowUp, ChevronDown, Copy, Info, Plus, Trash2, TriangleAlert } from '../../Shared/Icon'
import { Button, ConfirmDialog, IconButton, InlineNotice, SelectField, Skeleton, TextField } from '../../Shared/Product'
import '../BuilderWebSite/builder-site.css'
import '../ThemeSchemaEditor/theme-editor.css'
import { getAt, optionsOf, formatText } from '../ThemeSchemaEditor/schemaNodes'
import { Busy } from '../BuilderWebPages/Busy'
import { useSiteLanguages } from '../BuilderWebPages/useSiteLanguages'
import '../BuilderWebPages/builder-pages.css'
import {
  FILLED_TARGETS,
  LINK_TYPES,
  SYSTEM_TARGETS,
  copyLink,
  defaultNavigation,
  draftFromNavigation,
  hasProblems,
  labelMissing,
  linkProblem,
  targetProblem,
  newLink,
  toNavigation,
  withType
} from './navigationModel'

// the Navigation tab of a Full Website: the links of its header and its footer. Nothing is saved until the owner
// changes something; until then the tab shows the default navigation of the contract to start from.

const SECTIONS_PATH = 'pages.landing.sections'

const typeName = (t, type) => ({
  page: t('BUILDER_NAV_TYPE_PAGE', 'Page'),
  section: t('BUILDER_NAV_TYPE_SECTION', 'Home page section'),
  order: t('BUILDER_NAV_TYPE_ORDER', 'Online ordering'),
  system: t('BUILDER_NAV_TYPE_SYSTEM', 'Built-in page'),
  external: t('BUILDER_NAV_TYPE_EXTERNAL', 'External link')
}[type] || type)

const systemName = (t, target) => ({
  '/gift-cards': t('BUILDER_NAV_SYSTEM_GIFT_CARDS', 'Gift cards'),
  '/signin': t('BUILDER_NAV_SYSTEM_SIGNIN', 'Sign in'),
  social: t('BUILDER_NAV_SYSTEM_SOCIAL', 'Social profiles'),
  app_badges: t('BUILDER_NAV_SYSTEM_APP_BADGES', 'App store badges')
}[target] || target)

/** The options of a select, with the saved target kept in them when it is no longer offered, so it never reads as empty. */
const withCurrent = (options, current, label) => (!current || options.some(option => option.value === current) ? options : [...options, { value: current, label }])

const LinkRow = ({ t, list, link, index, count, languages, defaultCode, targets, attempted, open, onToggle, onChange, onMove, onRemove, onCopy }) => {
  const bodyId = useId()
  const targetError = attempted ? targetProblem(link) : null
  const labelError = attempted && labelMissing(link, defaultCode)
  const label = link.labels[defaultCode]?.trim()
  const name = label || t('BUILDER_NAV_NO_LABEL', 'Link without a label')
  const targetText = link.type === 'order' ? '/order' : link.type === 'system' ? systemName(t, link.target) : link.target
  const other = list === 'header' ? 'footer' : 'header'
  const canCopy = !(list === 'footer' && FILLED_TARGETS.includes(link.target))
  const targetOptions = {
    page: withCurrent(targets.pages, link.target, link.target),
    section: withCurrent(targets.sections, link.target, link.target),
    system: withCurrent(SYSTEM_TARGETS[list].map(value => ({ value, label: systemName(t, value) })), link.target, systemName(t, link.target))
  }
  const targetLabel = { page: t('BUILDER_NAV_FIELD_PAGE', 'Page'), section: t('BUILDER_NAV_FIELD_SECTION', 'Section'), system: t('BUILDER_NAV_FIELD_SYSTEM', 'Opens') }[link.type]

  return (
    <li className='odc-te-section'>
      <button type='button' className='odc-bp-toggle' aria-expanded={open ? 'true' : 'false'} aria-controls={bodyId} onClick={onToggle}>
        <ChevronDown className='odc-icon' aria-hidden='true' />
        <span className='odc-bp-toggle-text'>
          {name}
          <span className='odc-bp-toggle-hint'>{[typeName(t, link.type), targetText].filter(Boolean).join(' · ')}</span>
        </span>
      </button>
      <div className='odc-te-section-actions'>
        <span className='odc-te-section-moves'>
          <IconButton icon={ArrowUp} size='sm' disabled={index === 0} label={t('BUILDER_THEME_MOVE_UP', 'Move _name_ up').replace('_name_', name)} onClick={() => onMove(-1)} />
          <IconButton icon={ArrowDown} size='sm' disabled={index === count - 1} label={t('BUILDER_THEME_MOVE_DOWN', 'Move _name_ down').replace('_name_', name)} onClick={() => onMove(1)} />
        </span>
        <IconButton
          icon={Copy}
          size='sm'
          disabled={!canCopy}
          label={(other === 'footer' ? t('BUILDER_NAV_COPY_TO_FOOTER', 'Also add _name_ to the footer') : t('BUILDER_NAV_COPY_TO_HEADER', 'Also add _name_ to the header')).replace('_name_', name)}
          onClick={onCopy}
        />
        <IconButton icon={Trash2} size='sm' label={t('BUILDER_NAV_REMOVE', 'Remove _name_').replace('_name_', name)} onClick={onRemove} />
      </div>
      {open && (
        <div id={bodyId} role='group' aria-label={name} className='odc-bp-section-body'>
          <div className='odc-bp-link-grid'>
            <SelectField
              label={t('BUILDER_NAV_FIELD_TYPE', 'Goes to')}
              value={link.type}
              options={LINK_TYPES.map(type => ({ value: type, label: typeName(t, type) }))}
              onValueChange={(type) => onChange(withType(link, type))}
            />
            {targetOptions[link.type] && (
              <SelectField
                label={targetLabel}
                value={link.target || null}
                placeholder={t('BUILDER_NAV_CHOOSE', 'Choose one')}
                options={targetOptions[link.type]}
                error={targetError === 'target' ? t('BUILDER_NAV_ERROR_TARGET', 'Choose where this link goes.') : undefined}
                onValueChange={(target) => onChange({ ...link, target })}
              />
            )}
            {link.type === 'external' && (
              <TextField
                type='url'
                label={t('BUILDER_NAV_FIELD_URL', 'Address')}
                placeholder='https://'
                value={link.target}
                autoComplete='off'
                error={targetError ? t('BUILDER_THEME_IMAGE_LINK_INVALID', 'Enter a link that starts with https://') : undefined}
                onChange={(target) => onChange({ ...link, target })}
              />
            )}
          </div>
          {link.type === 'order' && <p className='odc-bp-help'>{t('BUILDER_NAV_ORDER_HELP', 'Opens the menu, at /order.')}</p>}
          <fieldset className='odc-bp-group'>
            <legend>{t('BUILDER_NAV_LABELS', 'Text of the link')}</legend>
            {languages.map(language => (
              <TextField
                key={language.code}
                label={t('BUILDER_NAV_LABEL_IN', 'Text in _language_').replace('_language_', language.name)}
                required={language.isDefault}
                requiredLabel={t('REQUIRED', 'Required')}
                value={link.labels[language.code] || ''}
                error={language.isDefault && labelError ? t('BUILDER_NAV_ERROR_LABEL', 'Write the text of the link in the default language.') : undefined}
                onChange={(value) => onChange({ ...link, labels: { ...link.labels, [language.code]: value } })}
              />
            ))}
          </fieldset>
        </div>
      )}
    </li>
  )
}

const NavigationEditor = (props) => {
  const { product, pagesState, schemaState, reloadTargets, saving, saveNavigation } = props
  const [, t] = useLanguage()
  const [, { showToast }] = useToast()
  const { languages, defaultCode } = useSiteLanguages()
  const saved = product?.settings?.navigation
  const hasSaved = !!saved && typeof saved === 'object'
  const baseline = toNavigation(draftFromNavigation(hasSaved ? saved : defaultNavigation(defaultCode, languages.map(language => language.code), (pagesState?.pages || []).map(page => page.slug))))
  const [draft, setDraft] = useState(() => draftFromNavigation(baseline))
  const [open, setOpen] = useState({})
  const [attempted, setAttempted] = useState(false)
  const [failure, setFailure] = useState(null)
  const [confirmDefault, setConfirmDefault] = useState(false)
  const dirty = JSON.stringify(toNavigation(draft)) !== JSON.stringify(baseline)
  const idBase = useId()

  useEffect(() => {
    if (!dirty) return
    const warn = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const schema = schemaState?.schema
  const landingKeys = (getAt(schema, SECTIONS_PATH)?.$value || []).map(item => item?.key).filter(Boolean)
  const sectionLabels = Object.fromEntries(optionsOf(schema, SECTIONS_PATH).map(option => [option.value, option.label]))
  const targets = {
    pages: (pagesState?.pages || []).map(page => ({ value: page.slug, label: page.name || page.slug })),
    sections: landingKeys.map(key => ({ value: key, label: formatText(t, sectionLabels[key], { fallback: key }) }))
  }

  const update = (list, fn) => setDraft(prev => ({ ...prev, [list]: fn(prev[list]) }))
  const add = (list) => {
    const link = newLink(targets.pages.length ? 'page' : 'section')
    update(list, links => [...links, link])
    setOpen(prev => ({ ...prev, [link.uid]: true }))
  }
  const move = (list, index, step) => update(list, links => {
    const next = [...links]
    ;[next[index], next[index + step]] = [next[index + step], next[index]]
    return next
  })
  const copy = (from, link) => {
    const other = from === 'header' ? 'footer' : 'header'
    update(other, links => [...links, copyLink(link)])
  }

  const discard = () => {
    setDraft(draftFromNavigation(baseline))
    setAttempted(false)
    setFailure(null)
  }

  const save = async () => {
    if (hasProblems(draft, defaultCode)) {
      setAttempted(true)
      setOpen(Object.fromEntries(['header', 'footer'].flatMap(list => draft[list].filter(link => linkProblem(link, defaultCode)).map(link => [link.uid, true]))))
      return
    }
    const answer = await saveNavigation(toNavigation(draft))
    if (answer.ok) {
      showToast(ToastType.Success, t('BUILDER_NAV_SAVED', 'Navigation saved'))
      return
    }
    setFailure(answer)
  }

  const useDefault = async () => {
    setConfirmDefault(false)
    const answer = await saveNavigation(null)
    if (answer.ok) showToast(ToastType.Success, t('BUILDER_NAV_DEFAULT_RESTORED', 'The website uses the default navigation'))
    else setFailure(answer)
  }

  const invalid = failure && (failure.errorCodes.includes('settings.invalid') || failure.errors.some(item => item.path === 'site.navigation'))
  const message = failure
    ? invalid
      ? t('BUILDER_NAV_ERROR_INVALID', 'The navigation isn’t valid. Check that every link has a target and text in the default language.')
      : t('BUILDER_NAV_ERROR_SAVE', 'We couldn’t save the navigation. Try again.')
    : null

  const lists = [
    ['header', t('BUILDER_NAV_HEADER', 'Header'), t('BUILDER_NAV_HEADER_HELP', 'The links at the top of every page, and in the phone menu.')],
    ['footer', t('BUILDER_NAV_FOOTER', 'Footer'), t('BUILDER_NAV_FOOTER_HELP', 'The links at the bottom of every page. Social profiles and app badges fill themselves in.')]
  ]

  return (
    <div className='odc-bp-page'>
      <div className='odc-bp-head'>
        <div>
          <h2>{t('BUILDER_TAB_NAVIGATION', 'Navigation')}</h2>
          <p>{t('BUILDER_NAV_HELP', 'Choose the links of the header and the footer, and their order.')}</p>
        </div>
        <Button disabled={!hasSaved || saving} onClick={() => setConfirmDefault(true)}>{t('BUILDER_NAV_USE_DEFAULT', 'Use default navigation')}</Button>
      </div>
      <InlineNotice
        tone='info'
        icon={Info}
        live={false}
        className='odc-bs-savebar'
        action={
          <span className='odc-bs-actions'>
            <Button disabled={!dirty || saving} onClick={discard}>{t('DISCARD', 'Discard')}</Button>
            <Button variant='primary' busy={saving} disabled={!dirty || saving} onClick={save}>{t('SAVE', 'Save')}</Button>
          </span>
        }
      >
        {hasSaved
          ? t('BUILDER_NAV_NOTICE_SAVED', 'Changes reach the website when you save.')
          : t('BUILDER_NAV_NOTICE_DEFAULT', 'This is the default navigation. Change it and save to make it yours; until then nothing is saved.')}
      </InlineNotice>
      {message && <p role='alert' className='odc-bs-line' data-tone='danger'>{message}</p>}
      {(pagesState?.error || schemaState?.error) && (
        <InlineNotice tone='warning' icon={TriangleAlert} action={<Button variant='link' size='sm' onClick={reloadTargets}>{t('BUILDER_RETRY', 'Try again')}</Button>}>
          {t('BUILDER_NAV_TARGETS_ERROR', 'We couldn’t load the pages and sections you can link to.')}
        </InlineNotice>
      )}
      {(pagesState?.loading || schemaState?.loading) && !pagesState?.error && !schemaState?.error && (
        <div aria-busy='true'><span className='odc-sr-only'>{t('LOADING', 'Loading')}</span><Skeleton block='var(--od-space-5)' size='40%' /></div>
      )}

      {lists.map(([list, title, help]) => (
        <section key={list} className='odc-te-card' aria-labelledby={`${idBase}-${list}`}>
          <header className='odc-te-card-head'>
            <h3 id={`${idBase}-${list}`}>{title}</h3>
            <p>{help}</p>
          </header>
          {draft[list].length === 0 && <p className='odc-bp-empty'>{t('BUILDER_NAV_EMPTY', 'No links here yet.')}</p>}
          <ul className='odc-bp-sections' aria-label={title}>
            {draft[list].map((link, index) => (
              <LinkRow
                key={link.uid}
                t={t}
                list={list}
                link={link}
                index={index}
                count={draft[list].length}
                languages={languages}
                defaultCode={defaultCode}
                targets={targets}
                attempted={attempted}
                open={!!open[link.uid]}
                onToggle={() => setOpen(prev => ({ ...prev, [link.uid]: !prev[link.uid] }))}
                onChange={(next) => update(list, links => links.map(item => item.uid === link.uid ? next : item))}
                onMove={(step) => move(list, index, step)}
                onRemove={() => update(list, links => links.filter(item => item.uid !== link.uid))}
                onCopy={() => copy(list, link)}
              />
            ))}
          </ul>
          <div className='odc-bp-add'>
            <Button icon={Plus} onClick={() => add(list)}>{t('BUILDER_NAV_ADD_LINK', 'Add link')}</Button>
          </div>
        </section>
      ))}

      <ConfirmDialog
        open={confirmDefault}
        tone='primary'
        title={t('BUILDER_NAV_DEFAULT_TITLE', 'Use the default navigation?')}
        confirmLabel={t('BUILDER_NAV_USE_DEFAULT', 'Use default navigation')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={useDefault}
        onCancel={() => setConfirmDefault(false)}
      >
        <p>{t('BUILDER_NAV_DEFAULT_HELP', 'Your header and footer links are removed and the website goes back to its default ones.')}</p>
      </ConfirmDialog>
    </div>
  )
}

// The editor starts from the project's languages and the site's pages (the default drops the links to pages it doesn't have), so
// it waits for both; a saved navigation, or either list changing, start it over from what is saved
const BuilderWebNavigationUI = (props) => {
  const [, t] = useLanguage()
  const { languages, ready } = useSiteLanguages()
  const { product, pagesState } = props
  if (!ready || pagesState?.loading) return <Busy t={t} />
  const saved = product?.settings?.navigation ?? null
  const slugs = saved ? '' : (pagesState?.pages || []).map(page => page.slug)
  return <NavigationEditor key={`${JSON.stringify(saved)}|${languages.map(language => language.code)}|${slugs}`} {...props} />
}

/** The header and footer links of a Full Website. */
export const BuilderWebNavigation = (props) => (
  <BuilderSiteNavigationController {...props} UIComponent={BuilderWebNavigationUI} />
)
