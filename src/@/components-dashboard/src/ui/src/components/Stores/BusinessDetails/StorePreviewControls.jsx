import React, { useEffect, useRef, useState } from 'react'

import { useApi, useLanguage, useSession, useUtils } from '~components'
import { builderPreviewUnavailableLabel, builderSiteScopeLabel, builderSiteStatusLabel } from '../../../../../utils/builderSites'
import { useWebsitePreview } from '../../../hooks/useWebsitePreview'
import { useStoreBuilderSites } from '../../../hooks/useStoreBuilderSites'
import { ChevronDown, CircleAlert, ExternalLink, Eye, Monitor } from '../../Shared/Icon'
import { Button, CatalogCard, EmptyState, Menu, Sheet, Skeleton, Status } from '../../Shared/Product'
import { useIsPhone } from '../../Shared/Product/useIsPhone'
import { StorefrontPreviewDialog } from '../ProductDetails/StorefrontPreviewDialog'
import './store-preview.css'

export const useStorePreviewActions = ({ business, enabled, legacyUrl, onCreateSite }) => {
  const [, t] = useLanguage()
  const [{ user }] = useSession()
  const websitePreview = useWebsitePreview()
  const catalog = useStoreBuilderSites(business, enabled)
  const isPhone = useIsPhone()
  const overviewTrigger = useRef(null)
  const overflowTrigger = useRef(null)
  const [sheet, setSheet] = useState(null)
  const [simulation, setSimulation] = useState(null)
  const activeSheet = sheet?.businessId === business?.id ? sheet : null
  const activeSimulation = simulation?.businessId === business?.id ? simulation : null
  const label = t('PREVIEW', 'Preview')
  const legacy = catalog.status === 'unavailable'

  const openSite = url => {
    if (enabled) websitePreview.open(url)
  }

  const selectSheet = (opener) => setSheet({ businessId: business.id, opener })
  const closeSheet = () => setSheet(null)
  const actions = (opener) => {
    const rows = catalog.destinations.map(site => {
      const entry = { key: site.id, label: site.name, icon: ExternalLink }
      const unavailableReason = websitePreview.getUnavailableReason(site.url) || (!site.url && builderPreviewUnavailableLabel(t))
      if (unavailableReason) return { ...entry, disabled: true, description: unavailableReason }
      return {
        ...entry,
        description: site.published ? builderSiteScopeLabel(site, t) : builderSiteStatusLabel(site, t),
        onSelect: () => openSite(site.url)
      }
    })
    if (catalog.status === 'error') {
      rows.push({ key: 'error', label: t('BUILDER_MY_SITES_ERROR', 'Couldn’t load sites'), disabled: true })
      rows.push({ key: 'retry', label: t('RETRY', 'Retry'), onSelect: catalog.retry })
    } else if (rows.length === 0) {
      rows.push({ key: 'empty', label: t('STORE_PREVIEW_NO_SITES', 'No sites show this store yet'), disabled: true })
      if (user?.level === 0) rows.push({ key: 'create', label: t('BUILDER_MY_SITES_CREATE', 'Create my site'), onSelect: onCreateSite })
    }
    rows.push({
      key: 'simulation',
      label: t('STORE_PREVIEW_MENU_SIMULATION', 'Menu simulation'),
      icon: Monitor,
      separatorBefore: true,
      onSelect: () => setSimulation({ businessId: business.id, opener })
    })
    return rows
  }

  const pending = !enabled || catalog.status === 'loading' || (websitePreview.loading && Boolean(legacy ? legacyUrl : catalog.destinations.length))
  const single = catalog.destinations.length === 1 && catalog.destinations[0].url ? catalog.destinations[0] : null
  const onDirect = () => openSite(legacy ? legacyUrl : single?.url)
  const unavailable = pending || (legacy && !legacyUrl)
  const overflowItem = {
    key: 'preview',
    label,
    icon: Eye,
    disabled: unavailable,
    ...(legacy || single || isPhone || pending
      ? {
          description: single && !single.published ? builderSiteStatusLabel(single, t) : undefined,
          onSelect: legacy || single ? onDirect : () => selectSheet(overflowTrigger)
        }
      : { items: actions(overflowTrigger) })
  }

  return {
    label,
    legacy,
    pending,
    unavailable,
    single,
    isPhone,
    onDirect,
    overviewTrigger,
    overflowItem,
    overflowTrigger,
    overviewItems: actions(overviewTrigger),
    onOverviewSheet: () => selectSheet(overviewTrigger),
    sheet: activeSheet && { ...activeSheet, items: actions(activeSheet.opener) },
    closeSheet,
    simulation: activeSimulation,
    closeSimulation: () => setSimulation(null)
  }
}

export const StorePreviewAction = ({ preview }) => {
  const [, t] = useLanguage()
  // legacy (no Builder catalog): one button straight to the store URL, disabled while there is none
  if (preview.legacy || preview.single || preview.pending) {
    return (
      <span className='odc-store-preview-trigger'>
        <Button iconEnd={ExternalLink} disabled={preview.unavailable} onClick={preview.onDirect}>{preview.label}</Button>
        {preview.single && !preview.single.published && <Status family='pending' label={builderSiteStatusLabel(preview.single, t)} />}
      </span>
    )
  }
  return preview.isPhone
    ? <Button ref={preview.overviewTrigger} iconEnd={ChevronDown} aria-haspopup='dialog' onClick={preview.onOverviewSheet}>{preview.label}</Button>
    : <Menu label={preview.label} items={preview.overviewItems} triggerProps={{ ref: preview.overviewTrigger }} />
}

const menuCategories = (categories = []) => categories.flatMap(category => {
  if (category.enabled === false) return []
  const products = (category.products ?? []).filter(product => product.enabled !== false)
  return [...(products.length ? [{ ...category, products }] : []), ...menuCategories(category.subcategories ?? [])]
})

const SimulatedMenu = ({ business, categories, mobile }) => {
  const [, t] = useLanguage()
  const [{ parsePrice, optimizeImage }] = useUtils()
  const groups = menuCategories(categories)

  return (
    <div className='odc-simulated-menu' data-mobile={mobile || undefined}>
      <h3>{business.name}</h3>
      {groups.length === 0 && <EmptyState size='inline' title={t('NO_PRODUCTS', 'No products available')} />}
      {groups.map(category => (
        <section key={category.id}>
          <h4>{category.name}</h4>
          <ul className='odc-simulated-products'>
            {category.products.map(product => (
              <CatalogCard
                key={product.id}
                title={product.name}
                titleAs='h5'
                mediaKind='picture'
                media={product.images ? <img src={optimizeImage(product.images, 'w_300,c_limit')} alt='' loading='lazy' /> : undefined}
                meta={parsePrice(product.in_offer && product.offer_price != null ? product.offer_price : product.price, { currency: business.currency })}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

const StoreMenuSimulation = ({ business, returnFocus, onClose }) => {
  const [, t] = useLanguage()
  const [ordering] = useApi()
  const [{ token }] = useSession()
  const [menu, setMenu] = useState({ loading: true })
  const [attempt, setAttempt] = useState(0)
  const reload = () => setAttempt(value => value + 1)

  useEffect(() => {
    let active = true
    setMenu({ loading: true })
    const load = async () => {
      try {
        const { content } = await ordering.setAccessToken(token).businesses(business.id).asDashboard().select(['categories']).parameters({ version: 'v2' }).get()
        if (content.error || !Array.isArray(content.result?.categories)) throw new Error('missing_categories')
        if (active) setMenu({ categories: content.result.categories })
      } catch {
        if (active) setMenu({ error: true })
      }
    }
    load()
    return () => { active = false }
  }, [ordering, token, business.id, attempt])

  const loading = <div aria-busy='true'><Skeleton block='calc(var(--od-x-control-height) * 4)' shape='box' /></div>
  return (
    <StorefrontPreviewDialog title={t('STORE_PREVIEW_MENU_SIMULATION', 'Menu simulation')} onClose={onClose} onReload={reload} returnFocus={returnFocus} compactOnPhone>
      {mobile => {
        if (menu.loading) return loading
        if (menu.error) return <EmptyState icon={CircleAlert} tone='error' title={t('STORE_PREVIEW_MENU_ERROR', 'Couldn’t load the menu')} />
        return <SimulatedMenu business={business} categories={menu.categories} mobile={mobile} />
      }}
    </StorefrontPreviewDialog>
  )
}

export const StorePreviewOverlays = ({ preview, business }) => {
  const [, t] = useLanguage()
  const { sheet, simulation } = preview
  return (
    <>
      <Sheet
        open={Boolean(sheet)}
        side='bottom'
        title={preview.label}
        closeLabel={t('CLOSE', 'Close')}
        onOpenChange={preview.closeSheet}
        returnFocus={sheet?.opener}
      >
        <div className='odc-store-preview-options'>
          {sheet?.items.map(item => item.disabled
            ? <p key={item.key} className='odc-store-preview-message'>
                {item.label}{item.description && <><br />{item.description}</>}
              </p>
            : (
              <Button
                key={item.key}
                variant='ghost'
                icon={item.icon}
                className='odc-store-preview-option'
                data-separator={item.separatorBefore || undefined}
                onClick={() => { preview.closeSheet(); item.onSelect?.() }}
              >
                <span>{item.label}{item.description && <small>{item.description}</small>}</span>
              </Button>
              ))}
        </div>
      </Sheet>
      {simulation && <StoreMenuSimulation business={business} returnFocus={simulation.opener} onClose={preview.closeSimulation} />}
    </>
  )
}
