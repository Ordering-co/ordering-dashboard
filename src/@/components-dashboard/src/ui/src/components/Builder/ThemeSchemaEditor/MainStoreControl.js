import React from 'react'

import { TriangleAlert } from '../../Shared/Icon'
import { InlineNotice } from '../../Shared/Product'
import { ScopePicker } from './ScopeControl'

const EMPTY_LIST = { items: [], search: '', page: 0, totalPages: 0, total: 0, loading: false, loaded: false, error: false }

/**
 * The main store of a franchise website with the full experience
 * (`site.main_store`): the store whose story, dishes and photos the home page
 * shows, picked from the franchise's with the scope's picker. It is a value of
 * the website's settings: `ctx.mainStore` brings the franchise's stores a page
 * at a time (`options`, `load`) and the picked one (`selection`, `reload`).
 * `offline` (the website's own list of stores doesn't have the picked one,
 * which is paused or has no menu) adds a notice that doesn't block saving.
 * A picked store that is turned off (`selection.item.enabled === false`) has
 * its own notice, in place of that one, that asks for another store.
 */
export const MainStoreControl = ({ ctx, value, onChange }) => {
  const { t } = ctx
  const { options, load, selection, reload, offline } = ctx.mainStore || {}
  const turnedOff = selection?.item?.enabled === false
  // Its stores are the franchise's: none to list until the website has one
  if (!ctx.siteScope?.scope?.franchiseId) return <small className='odc-bs-muted'>{t('BUILDER_THEME_SITE_MAIN_STORE_FRANCHISE_FIRST', 'Choose the franchise first, then its main store.')}</small>
  const texts = {
    title: t('BUILDER_THEME_SITE_MAIN_STORE', 'Main store'),
    pick: t('BUILDER_THEME_SITE_MAIN_STORE_PICK', 'Choose the main store'),
    search: t('BUILDER_THEME_SITE_MAIN_STORE_SEARCH', 'Search this franchise’s stores by name, slug or ID'),
    list: t('BUILDER_THEME_SITE_MAIN_STORE_STORES', 'Stores'),
    none: t('BUILDER_THEME_SITE_MAIN_STORE_NONE', 'This franchise has no enabled stores yet.'),
    missing: t('BUILDER_THEME_SITE_MAIN_STORE_MISSING', 'Store #_id_ isn’t available anymore. Choose another one.')
  }
  return (
    <>
      <ScopePicker
        t={t}
        texts={texts}
        kind={`main_store:${ctx.siteScope?.scope?.franchiseId ?? ''}`} // another franchise starts over: its own search and list
        list={options || EMPTY_LIST}
        id={value}
        selection={selection}
        load={load}
        onRetry={reload}
        onPick={(item) => onChange(item.id)}
      />
      {turnedOff && (
        <InlineNotice tone='warning' icon={TriangleAlert}>
          {t('BUILDER_THEME_SITE_MAIN_STORE_DISABLED', 'This store is turned off. Your website shows the first available store until you turn it on or choose another main store.')}
        </InlineNotice>
      )}
      {/* A store that isn't there anymore already says so in the picker; one turned off has its own notice */}
      {offline && !turnedOff && !selection?.missing && (
        <InlineNotice tone='warning' icon={TriangleAlert}>
          {t('BUILDER_THEME_SITE_MAIN_STORE_OFFLINE', 'Your website shows the first available store until this one is open and has a menu.')}
        </InlineNotice>
      )}
    </>
  )
}
