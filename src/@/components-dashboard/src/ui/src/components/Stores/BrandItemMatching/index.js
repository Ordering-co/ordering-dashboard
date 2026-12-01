import React, { useEffect, useMemo, useState } from 'react'

import { useApi, useLanguage, useSession } from '../../../../../index'
import { getBrandStores, getFranchise } from '../../../../../components/BrandItemMatching/itemMatchingApi'
import { Link, TriangleAlert } from '../../Shared/Icon'
import { Button, EmptyState, InlineNotice, SegmentedControl, Skeleton } from '../../Shared/Product'
import { ByItemView } from './ByItemView'
import { IssuesView } from './IssuesView'
import { StrategyCard } from './StrategyCard'
import { describeLoadError, fmt, useRequest } from './helpers'
import './brand-item-matching.css'

// (dashboard F2): Stores › Brands › (brand) › Item matching. The tab asks for nothing until it is open, and for nothing at all
// when the person is not an administrator (the catalog-keys API is level 0 only): they see why, not an error.
//
// Top to bottom: the strategy of the brand (`product_matching`), then, for a strategy that matches by keys, the two views of the same data:
// «By item» (the items of a reference store and how many stores have their key; «Link stores» assigns a key in bulk) and «Issues» (the
// records without a key or with a repeated one, to fix in bulk). With «Shared menu» there are no keys to review.

export const BrandItemMatching = ({ brand, reference = null }) => {
  const [, t] = useLanguage()
  const [ordering] = useApi()
  const [{ token, user }] = useSession()
  const ctx = useMemo(() => ({ root: ordering?.root, token }), [ordering?.root, token])
  const isAdmin = user?.level === 0
  const brandId = brand?.id

  const franchise = useRequest(() => getFranchise(ctx, brandId), [ctx, brandId], isAdmin && brandId != null)
  const [strategy, setStrategy] = useState(null)
  useEffect(() => {
    if (franchise.status === 'ready') setStrategy(franchise.data.strategy)
  }, [franchise.status, franchise.data])

  const matchesByKeys = strategy != null && strategy !== 'shared_menu'
  const stores = useRequest(() => getBrandStores(ctx, brandId), [ctx, brandId, matchesByKeys], isAdmin && matchesByKeys)
  const [view, setView] = useState('by_item')

  // The store to compare with first: the one the link asked for (`?reference=`, the main store of the website being edited in the Builder);
  // without it, the first store of the brand. Always changeable.
  const referenceId = Number.isInteger(Number(reference)) && Number(reference) > 0 ? Number(reference) : null

  const head = (
    <header className='odc-brand-im-head'>
      <h2 className='odc-brand-im-title'>{t('BRAND_ITEM_MATCHING_TITLE', 'Item matching')}</h2>
    </header>
  )

  if (!isAdmin) {
    return (
      <div className='odc-brand-im'>
        {head}
        <EmptyState
          icon={Link}
          title={t('BRAND_ITEM_MATCHING_NO_PERMISSION_TITLE', 'Only administrators can manage item matching.')}
          description={fmt(t('BRAND_ITEM_MATCHING_NO_PERMISSION_TEXT', 'Ask an administrator of this project to review the item matching of _name_.'), { name: brand?.name ?? '' })}
        />
      </div>
    )
  }

  if (franchise.status === 'error') {
    return (
      <div className='odc-brand-im'>
        {head}
        <InlineNotice
          tone='danger'
          icon={TriangleAlert}
          role='alert'
          action={<Button size='sm' onClick={franchise.reload}>{t('RETRY', 'Retry')}</Button>}
        >
          {describeLoadError(t, franchise.error, t('BRAND_ITEM_MATCHING_LOAD_ERROR', "We couldn't load how items match for this brand."))}
        </InlineNotice>
      </div>
    )
  }

  if (strategy == null) {
    return (
      <div className='odc-brand-im'>
        {head}
        <div className='odc-brand-im-loading' role='status' aria-busy='true' aria-label={t('LOADING', 'Loading')}>
          {[0, 1, 2].map(index => <Skeleton key={index} block='var(--od-x-control-height)' />)}
        </div>
      </div>
    )
  }

  const brandStores = stores.status === 'ready' ? stores.data : []

  return (
    <div className='odc-brand-im'>
      {head}
      <StrategyCard ctx={ctx} brand={brand} saved={strategy} onSaved={setStrategy} />
      {!matchesByKeys && (
        <EmptyState
          icon={Link}
          title={t('BRAND_ITEM_MATCHING_SHARED_TITLE', 'Stores of this brand share their menu')}
          description={t('BRAND_ITEM_MATCHING_SHARED_TEXT', 'Their items already match when they sell from the same shared menu, so there is nothing to set up. To match the items of stores with menus of their own, choose another strategy above.')}
        />
      )}
      {matchesByKeys && stores.status === 'error' && (
        <InlineNotice
          tone='danger'
          icon={TriangleAlert}
          role='alert'
          action={<Button size='sm' onClick={stores.reload}>{t('RETRY', 'Retry')}</Button>}
        >
          {describeLoadError(t, stores.error, t('BRAND_ITEM_MATCHING_STORES_ERROR', "We couldn't load the stores of this brand."))}
        </InlineNotice>
      )}
      {matchesByKeys && stores.status !== 'error' && (
        <>
          <SegmentedControl
            label={t('BRAND_ITEM_MATCHING_VIEW', 'View')}
            value={view}
            onValueChange={setView}
            options={[
              { value: 'by_item', label: t('BRAND_ITEM_MATCHING_VIEW_BY_ITEM', 'By item') },
              { value: 'issues', label: t('BRAND_ITEM_MATCHING_VIEW_ISSUES', 'Issues') }
            ]}
          />
          {view === 'by_item' && <ByItemView ctx={ctx} brand={brand} strategy={strategy} stores={brandStores} storesLoading={stores.status !== 'ready'} preferredReferenceId={referenceId} />}
          {view === 'issues' && <IssuesView ctx={ctx} brand={brand} strategy={strategy} stores={brandStores} storesLoading={stores.status !== 'ready'} />}
        </>
      )}
    </div>
  )
}
