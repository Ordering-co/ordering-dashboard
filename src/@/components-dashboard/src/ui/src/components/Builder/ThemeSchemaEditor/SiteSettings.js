import React from 'react'
import { Link } from 'react-router-dom'

import { formRecipientEmail, formRecipientSettings } from '../../../../../components/Builder/formRecipients'
import { useLanguage } from '../../../../../index'
import { CircleCheck, Info, TriangleAlert } from '../../Shared/Icon'
import { Button, InlineNotice } from '../../Shared/Product'
import '../BuilderWebSite/builder-site.css'
import { planSiteTracking } from './trackingDedup'
import { AppDownloadQr } from './AppDownloadQr'
import { EditorErrorBoundary } from './EditorErrorBoundary'
import { FormRecipients } from './FormRecipients'
import { GroupCard } from './SchemaGroup'
import { modeOf } from './ScopeControl'
import { PathList } from './PathList'
import { isModalsPath } from '../BuilderWebModals/modalsModel'
import { editorOf, formatText, getAt, isClamped, isNode, readTheme, storedErrorsOf } from './schemaNodes'

/** A section the product keeps (`store: "site"`), not a theme: the website's settings. */
export const isSiteSection = (section) => section?.store === 'site'

const isSitePath = (path) => String(path || '').split('.')[0] === 'site'

/**
 * A group with only what the website's settings save (`site.…`): a theme's value there would never be saved. The modals
 * (`site.modals.…`, ) are left to their own tab, whatever group the schema puts them in.
 */
const editable = (path) => isSitePath(path) && !isModalsPath(path)

const siteOnly = (group) => ({
  ...group,
  paths: (group.paths || []).filter(editable),
  toggle: group.toggle && editable(group.toggle.path) ? group.toggle : undefined
})

/** A section whose groups only hold modals: nothing of it is left to show here, not even its title. */
const onlyModals = (section) => {
  const paths = (section.groups || []).flatMap(group => [...(group.paths || []), group.toggle?.path].filter(Boolean))
  return paths.length > 0 && paths.every(isModalsPath)
}

/** Whether the scope's 4th card (order tracking only) is available: `site.mode` is the scope control and `site.tracking_only` exists. */
const hasTrackingCard = (schema) => isNode(schema?.site?.mode) && isNode(schema?.site?.tracking_only)

/** A group without `site.tracking_only`: the 4th card sets it; a group left with nothing (the loose toggle's) isn't shown. */
const withoutTrackingToggle = (group) => ({
  ...group,
  paths: (group.paths || []).filter(path => path !== 'site.tracking_only'),
  toggle: group.toggle?.path === 'site.tracking_only' ? undefined : group.toggle
})

/** A group without `site.main_store`: it shows only on a franchise website that needs one (full website, or menu first), since only its stores can be the main one. */
const withoutMainStore = (group) => ({ ...group, paths: (group.paths || []).filter(path => path !== 'site.main_store') })

/** `site.<key>` (`brand.logo` for a nested one) rewritten with the editor's own `control`, or with whatever `edit` makes of its metadata. */
const withSiteEditor = (schema, key, edit) => {
  const keys = ['site', ...key.split('.')]
  const node = getAt(schema, keys)
  if (!isNode(node)) return schema
  const editor = edit({ ...editorOf(node) })
  const rewritten = { ...node, $extensions: { ...node.$extensions, 'co.ordering.editor': editor } }
  const put = ([head, ...rest], tree) => ({ ...tree, [head]: rest.length ? put(rest, tree[head]) : rewritten })
  return put(keys, schema)
}

/** The full website's card says it's the recommended one (the schema names no badge; only if the option exists). */
const withRecommended = (editor) => {
  if (!Array.isArray(editor.options)) return editor
  const badge = { key: 'BUILDER_THEME_RECOMMENDED', default: 'Recommended' }
  return { ...editor, options: editor.options.map(option => option.value === 'full_website' ? { ...option, badge } : option) }
}

/** What a franchise's brand field says while it is empty: the main store's is used, by its name when it is known. */
const brandFallback = (storeName) => storeName
  ? { key: 'BUILDER_THEME_SITE_BRAND_FALLBACK', default: 'Using _store_ (main store) until you add your own', values: { _store_: storeName } }
  : { key: 'BUILDER_THEME_SITE_BRAND_FALLBACK_NONE', default: 'Using the main store until you add your own' }

const BRAND_FIELDS = ['brand.logo', 'brand.cover', 'brand.headline', 'brand.story']

const withSiteControls = (schema, storeName) => [
  ['mode', (editor) => ({ ...editor, control: 'scope' })],
  // Shown by the franchise's settings (`shape`), not by the schema's `visible_if`: the full website, or menu first
  ['main_store', ({ visible_if: _shown, ...editor }) => ({ ...editor, control: 'main_store' })],
  ['experience', withRecommended],
  ...BRAND_FIELDS.map(key => [key, (editor) => ({ ...editor, placeholder: brandFallback(storeName) })])
].reduce((next, [key, edit]) => withSiteEditor(next, key, edit), schema)

const TRACKING_FIELDS = {
  ga4: ['ga4_id', /^G-[A-Za-z0-9]+$/],
  gtm: ['gtm_id', /^GTM-[A-Za-z0-9]+$/],
  meta: ['meta_pixel_id', /^[1-9][0-9]*$/]
}

const trackingNotice = (site, t) => {
  const custom = Object.fromEntries(['head', 'body'].map(slot => [slot, readTheme(site, ['site', 'third_party_code', slot], '').value]))
  const ids = Object.fromEntries(Object.entries(TRACKING_FIELDS).map(([provider, [field, pattern]]) => {
    const id = readTheme(site, ['site', 'tracking', field], '').value
    return [provider, pattern.test(id) ? id : '']
  }))
  if (!Object.values(ids).some(Boolean)) return () => null
  const { duplicates } = planSiteTracking(custom, ids)
  const paths = new Set([...duplicates].map(provider => `site.tracking.${TRACKING_FIELDS[provider][0]}`))
  return (path) => paths.has(path)
    ? t('BUILDER_THEME_SITE_TRACKING_DUPLICATE', 'This ID is also in third-party code. The website loads it once.')
    : null
}

const SITE_ERRORS = {
  'business_id.exists': (t) => t('BUILDER_THEME_SITE_STORE_GONE', 'That store doesn’t exist anymore. Choose another one.'),
  'franchise_id.exists': (t) => t('BUILDER_THEME_SITE_FRANCHISE_GONE', 'That franchise doesn’t exist anymore. Choose another one.'),
  'scope.incomplete': (t) => t('BUILDER_THEME_SITE_SCOPE_INCOMPLETE', 'Choose the store or the franchise this website shows, or make it a marketplace.'),
  'scope.both': (t) => t('BUILDER_THEME_SITE_SCOPE_BOTH', 'A website shows one store or one franchise, not both.'),
  'main_store.required': (t) => t('BUILDER_THEME_SITE_MAIN_STORE_REQUIRED', 'Choose the main store of this franchise.'),
  'main_store.exists': (t) => t('BUILDER_THEME_SITE_MAIN_STORE_GONE', 'That main store doesn’t exist anymore. Choose another one.'),
  'main_store.franchise': (t) => t('BUILDER_THEME_SITE_MAIN_STORE_FRANCHISE', 'The main store must be one of this franchise’s stores. Choose another one.'),
  'main_store.unavailable': (t) => t('BUILDER_THEME_SITE_MAIN_STORE_UNAVAILABLE', 'That store is turned off. Choose another one.'),
  'settings.invalid': (t) => t('BUILDER_THEME_SITE_INVALID', 'Some settings aren’t valid. Check the ones marked.')
}

/**
 * The main store the website has SAVED (not an edit in progress), as a business id: what Item matching compares with first. A slug is
 * resolved with the store the editor already loaded for it; without either, none.
 */
const savedMainStore = (site) => {
  const saved = site.current?.site?.main_store
  if (saved == null || saved === '') return null
  if (/^\d+$/.test(String(saved))) return Number(saved)
  const item = site.mainStoreSelection?.item
  return item && item.slug === saved && /^\d+$/.test(String(item.id)) ? Number(item.id) : null
}

/**
 * With menu first a cart moves between stores, so what the franchise's item matching says matters here.
 * The strategy is chosen in Stores > Brands > Item matching (the brand is the franchise: `?id=` opens it, `?tab=` its tab, `?reference=` the
 * store to compare with first: this website's main store), not here. Nothing while it is read or for someone who can't read the keys; when
 * it could not be read, a quiet note with a Retry (what failed is never kept: the next read asks again).
 */
const MatchingNotice = ({ matching, franchiseId, referenceStoreId, t }) => {
  if (!matching || matching.loading || !franchiseId) return null
  if (matching.error) {
    return (
      <InlineNotice
        tone='info'
        icon={Info}
        action={matching.retry ? <button type='button' className='odc-btn' data-variant='link' onClick={matching.retry}>{t('RETRY', 'Retry')}</button> : undefined}
      >
        {t('BUILDER_THEME_SITE_ITEM_MATCHING_ERROR', 'We couldn’t check item matching.')}
      </InlineNotice>
    )
  }
  const to = `/stores/brand?id=${encodeURIComponent(franchiseId)}&tab=item_matching${referenceStoreId != null ? `&reference=${encodeURIComponent(referenceStoreId)}` : ''}`
  const link = (label) => <Link className='odc-btn' data-variant='link' to={to}>{label}</Link>
  if (matching.strategy === 'shared_menu') {
    return (
      <InlineNotice tone='info' icon={Info} action={link(t('BUILDER_THEME_SITE_ITEM_MATCHING_SETTINGS', 'Item matching settings'))}>
        {t('BUILDER_THEME_SITE_ITEM_MATCHING_SHARED', 'Items move to another store only if both sell them from the same shared menu. If your stores have menus of their own, choose how their items match.')}
      </InlineNotice>
    )
  }
  // the API counts rows: one per store an item (or its menu) is in without a key, or sharing one with another item of that store
  if (!matching.issues) {
    // the count measures missing and repeated keys, not that every item has an equivalent in every store: the link opens By item, which shows that
    return (
      <InlineNotice tone='info' icon={CircleCheck} action={link(t('BUILDER_THEME_SITE_ITEM_MATCHING_REVIEW_COVERAGE', 'Review coverage'))}>
        {t('BUILDER_THEME_SITE_ITEM_MATCHING_NO_ISSUES', 'No missing or duplicate keys')}
      </InlineNotice>
    )
  }
  return (
    <InlineNotice tone='warning' icon={TriangleAlert} action={link(t('BUILDER_THEME_SITE_ITEM_MATCHING_REVIEW', 'Review in Item matching'))}>
      <strong>
        {matching.issues === 1
          ? t('BUILDER_THEME_SITE_ITEM_MATCHING_STORE_ITEMS_ONE', '1 store item has no key or shares one.')
          : t('BUILDER_THEME_SITE_ITEM_MATCHING_STORE_ITEMS_OTHER', '_count_ store items have no key or share one.').replace('_count_', matching.issues)}
      </strong>
      {' '}
      {t('BUILDER_THEME_SITE_ITEM_MATCHING_CONSEQUENCE', 'Customers who choose those stores lose those items from their cart. Open By item in Item matching to see how many stores match each item.')}
    </InlineNotice>
  )
}

/**
 * The website's settings (the schema's `site` sections): its scope, name,
 * own HTML and code, whatever theme is active. `site` is BuilderSiteSettings'
 * props; they save on their own, with the Save here. What the product saved
 * that this version of the schema no longer takes (`settings_invalid`) is
 * marked: saving drops it, or keeps a number out of its range at the
 * closest limit, where it reads. What converting them to this version lost
 * (`settings_upgrade_dropped`) is listed.
 */
export const SiteSettingsEditor = ({ schema, format, site }) => {
  const [, t] = useLanguage()
  const sections = (schema?.editor?.sections || []).filter(isSiteSection).filter(section => !onlyModals(section))
  // While the scope's 4th card can set `tracking_only`, its own loose toggle group is never shown too: one way to set it
  const trackingCard = hasTrackingCard(schema)
  const mode = modeOf(site.scope || {})
  const franchise = mode === 'franchise'
  // What the website has now: a change not saved yet, else the saved one, else the schema's default
  const valueOf = (key) => readTheme(site, ['site', key], getAt(schema, ['site', key])?.$value).value
  // Only a franchise has a main store: it supplies its full website's home page, and the menu customers browse first
  const showMainStore = franchise && (valueOf('experience') === 'full_website' || valueOf('franchise_store_choice') === 'menu_first')
  const storeName = site.mainStoreSelection?.item?.name
  const storeCount = franchise ? site.franchiseStoreCount : null
  // How many stores it has says what the franchise needs; nothing while it isn't known
  const storeNotice = !storeCount || storeCount.loading || storeCount.error || storeCount.total === null || storeCount.total > 1
    ? null
    : storeCount.total === 0
      ? <InlineNotice tone='warning' icon={TriangleAlert}>{t('BUILDER_THEME_SITE_FRANCHISE_NO_STORES', 'This franchise has no stores yet. Add stores to it so customers can order.')}</InlineNotice>
      : <InlineNotice tone='info' icon={Info}>{t('BUILDER_THEME_SITE_FRANCHISE_ONE_STORE', 'With one store, customers go straight to its menu.')}</InlineNotice>
  // With one store or none there is nothing to move between stores: that notice is the only one
  const matchingNotice = franchise && !storeNotice && valueOf('franchise_store_choice') === 'menu_first'
    ? <MatchingNotice matching={site.franchiseMatching} franchiseId={site.scope?.franchiseId} referenceStoreId={savedMainStore(site)} t={t} />
    : null
  const shape = (group) => {
    // Only a franchise website has them; the website's type isn't a saved setting, so the schema can't say it
    if (group.key === 'franchise' && !franchise) return { ...group, hidden: true }
    const own = siteOnly(trackingCard ? withoutTrackingToggle(group) : group)
    const scoped = showMainStore ? own : withoutMainStore(own)
    return mode === 'tracking' ? { ...scoped, paths: scoped.paths.filter(path => path !== 'site.experience') } : scoped
  }
  const ctx = {
    schema: withSiteControls(schema, storeName),
    format,
    t,
    current: site.current,
    edits: site.edits,
    fieldErrors: site.fieldErrors || {},
    fieldNotice: trackingNotice(site, t),
    storedErrors: storedErrorsOf(site.product?.settings_invalid, site.edits),
    setValue: site.setValue,
    // The website's own images are uploaded to the product, not to a theme
    uploadImage: site.uploadImage,
    editorAction: site.editorAction,
    siteScope: {
      scope: site.scope,
      setScope: site.setScope,
      setScopeMode: site.setScopeMode,
      scopeOptions: site.scopeOptions,
      scopeSelection: site.scopeSelection,
      scopeIncomplete: site.scopeIncomplete,
      loadScopeOptions: site.loadScopeOptions,
      reloadScopeSelection: site.reloadScopeSelection
    },
    mainStore: {
      options: site.mainStoreOptions,
      load: site.loadMainStores,
      selection: site.mainStoreSelection,
      reload: site.reloadMainStoreSelection,
      offline: site.mainStoreOffline
    }
  }
  const savedRecipients = site.current?.site?.form_recipients
  const recipients = formRecipientSettings(site.edits?.site?.form_recipients ?? savedRecipients)
  const statuses = Object.fromEntries(Object.entries(savedRecipients?.statuses || {}).map(([email, status]) => [formRecipientEmail(email), status]))
  // Saving while an image uploads would lose it: its url reaches the changes after the save was sent
  const uploading = typeof site.editorAction === 'string' && site.editorAction.startsWith('upload:')
  const errors = (site.errorCodes || []).map(code => SITE_ERRORS[code] ? SITE_ERRORS[code](t) : t('BUILDER_THEME_SITE_SAVE_ERROR', 'We couldn’t save the website settings. Try again.'))
  // A number out of its range reads at the closest limit; anything else is dropped
  const clamped = Object.values(ctx.storedErrors).filter(isClamped).length
  const dropped = Object.keys(ctx.storedErrors).length - clamped
  const lost = Array.isArray(site.product?.settings_upgrade_dropped) ? site.product.settings_upgrade_dropped : []
  // redesign B3a: the notice and the notices of what the API dropped are P/InlineNotice (the first one not live,
  // as before), Discard and Save P/Button; the error lines keep role=alert and the dropped and clamped lines role=status
  return (
    <div className='odc-bs-page'>
      {/* The notice is a card of its own: no card around it */}
      {/* main the notice with Discard and Save stays on top while the settings scroll */}
      <InlineNotice
        tone='info'
        icon={Info}
        live={false}
        className='odc-bs-savebar'
        action={
          <span className='odc-bs-actions'>
            <Button disabled={!site.hasEdits || site.saving} onClick={site.discard}>{t('DISCARD', 'Discard')}</Button>
            <Button variant='primary' disabled={!site.hasEdits || site.saving || uploading} onClick={site.save}>{site.saving ? t('BUILDER_THEME_SAVING', 'Saving…') : t('SAVE', 'Save')}</Button>
          </span>
        }
      >
        {uploading
          ? (
            <div>
              <p className='odc-bs-notice-text'>{t('BUILDER_THEME_SITE_SAVED_APART', 'These settings are the website’s: they apply whatever theme is active, and save on their own.')}</p>
              <p role='status' className='odc-bs-notice-text'>{t('BUILDER_THEME_SITE_UPLOADING', 'Wait for the image to finish uploading to save.')}</p>
            </div>
            )
          : t('BUILDER_THEME_SITE_SAVED_APART', 'These settings are the website’s: they apply whatever theme is active, and save on their own.')}
      </InlineNotice>
      {[...new Set(errors)].map(error => <p key={error} role='alert' className='odc-bs-line' data-tone='danger'>{error}</p>)}
      {lost.length > 0 && (
        <InlineNotice tone='warning' icon={TriangleAlert}>
          <div>
            <p className='odc-bs-notice-text'>{t('BUILDER_THEME_SITE_UPGRADE_DROPPED', 'Converting the settings to this version of the website dropped these, which take their default:')}</p>
            <PathList t={t} schema={schema} items={lost.map(path => ({ path }))} />
          </div>
        </InlineNotice>
      )}
      {dropped > 0 && (
        <p role='status' className='odc-bs-line' data-tone='danger'>
          {dropped === 1
            ? t('BUILDER_THEME_SITE_ONE_DROPPED', '1 saved setting isn’t valid in this version of the website: it’s dropped when you save. It’s marked below.')
            : t('BUILDER_THEME_SITE_N_DROPPED', '_count_ saved settings aren’t valid in this version of the website: they’re dropped when you save. They’re marked below.').replace('_count_', dropped)}
        </p>
      )}
      {clamped > 0 && (
        <p role='status' className='odc-bs-line'>
          {clamped === 1
            ? t('BUILDER_THEME_SITE_ONE_CLAMPED', '1 saved setting is outside the range this version of the website takes: it was set to the closest limit, and it’s saved like that when you save. It’s marked below.')
            : t('BUILDER_THEME_SITE_N_CLAMPED', '_count_ saved settings are outside the range this version of the website takes: they were set to the closest limit, and they’re saved like that when you save. They’re marked below.').replace('_count_', clamped)}
        </p>
      )}
      <EditorErrorBoundary t={t}>
        {sections.map(section => (
          <React.Fragment key={section.key}>
            {sections.length > 1 && <h2 className='odc-bs-section'>{formatText(t, section.label, { fallback: section.key })}</h2>}
            {
              (section.groups || []).map(group => (
                <GroupCard key={group.key} ctx={ctx} group={shape(group)} lead={group.key === 'franchise' ? storeNotice ?? matchingNotice : undefined}>
                  {group.paths?.includes('site.smart_banner.apple_id') && <AppDownloadQr product={site.product} t={t} />}
                </GroupCard>
              ))
            }
          </React.Fragment>
        ))}
        {site.showFormRecipients && (
          <FormRecipients
            key={site.recipientDraftVersion}
            value={recipients}
            savedEmails={formRecipientSettings(savedRecipients).emails.map(formRecipientEmail)}
            statuses={statuses}
            onChange={value => site.setValue(['site', 'form_recipients'], value)}
            error={site.fieldErrors?.['site.form_recipients']}
            disabled={site.saving}
            store={site.recipientStore}
            reloadStore={site.reloadRecipientStore}
            t={t}
          />
        )}
      </EditorErrorBoundary>
    </div>
  )
}
