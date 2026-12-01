import React, { useEffect, useState } from 'react'

import { useLanguage } from '../../../../../index'
import { updateProductMatching } from '../../../../../components/BrandItemMatching/itemMatchingApi'
import { CircleCheck, Link, TriangleAlert } from '../../Shared/Icon'
import { Button, InlineNotice, RadioGroup } from '../../Shared/Product'
import { describeLoadError } from './helpers'

// the strategy of the brand (`product_matching`), chosen here and saved with `POST franchises/{id}`. It belongs to the brand,
// not to a website: every website of the brand uses the same one, and the card says so before the person saves.

export const StrategyCard = ({ ctx, brand, saved, onSaved }) => {
  const [, t] = useLanguage()
  const [draft, setDraft] = useState(saved)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [done, setDone] = useState(false)

  useEffect(() => { setDraft(saved) }, [saved])

  const options = [
    {
      value: 'shared_menu',
      label: t('BRAND_ITEM_MATCHING_STRATEGY_SHARED_MENU', 'Shared menu'),
      description: t('BRAND_ITEM_MATCHING_STRATEGY_SHARED_MENU_DESC', 'Items match only when both stores sell them from the same shared menu. This is the default.')
    },
    {
      value: 'franchise_key',
      label: t('BRAND_ITEM_MATCHING_STRATEGY_FRANCHISE_KEY', 'Franchise key'),
      description: t('BRAND_ITEM_MATCHING_STRATEGY_FRANCHISE_KEY_DESC', 'You give equivalent items the same key in every store. For stores with menus of their own.')
    },
    {
      value: 'sku',
      label: t('BRAND_ITEM_MATCHING_STRATEGY_SKU', 'SKU'),
      description: t('BRAND_ITEM_MATCHING_STRATEGY_SKU_DESC', 'Products and suboptions match by SKU. Extras and options use franchise keys.')
    },
    {
      value: 'external_id',
      label: t('BRAND_ITEM_MATCHING_STRATEGY_EXTERNAL_ID', 'External ID'),
      description: t('BRAND_ITEM_MATCHING_STRATEGY_EXTERNAL_ID_DESC', 'Items match by the ID your POS or integration gives them. Those IDs are read only here.')
    }
  ]

  const changed = draft !== saved

  const save = async () => {
    if (saving || !changed) return
    setSaving(true)
    setError(null)
    setDone(false)
    try {
      const result = await updateProductMatching(ctx, brand.id, draft)
      onSaved(result.strategy)
      setDone(true)
    } catch (failure) {
      setError(describeLoadError(t, failure, t('BRAND_ITEM_MATCHING_STRATEGY_SAVE_ERROR', "The way items match couldn't be saved. Try again.")))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className='odc-brand-im-card' aria-labelledby='odc-brand-im-strategy-title'>
      <div className='odc-brand-im-card-head'>
        <span className='odc-brand-im-card-icon' aria-hidden='true'><Link className='odc-icon' /></span>
        <div>
          <h2 id='odc-brand-im-strategy-title' className='odc-brand-im-card-title'>{t('BRAND_ITEM_MATCHING_STRATEGY_TITLE', 'How items match between stores')}</h2>
          <p className='odc-brand-im-muted'>
            {t('BRAND_ITEM_MATCHING_STRATEGY_DESC', 'When a customer moves their cart to another store of this brand, each item is replaced by the same item of that store. An item with no match can’t move.')}
          </p>
        </div>
      </div>
      <RadioGroup
        label={t('BRAND_ITEM_MATCHING_STRATEGY_LABEL', 'Matching strategy')}
        hideLabel
        options={options}
        value={draft}
        onValueChange={value => { setDraft(value); setDone(false) }}
        disabled={saving}
        className='odc-brand-im-strategy'
      />
      {changed && (
        <InlineNotice tone='warning' icon={TriangleAlert} live={false}>
          {t('BRAND_ITEM_MATCHING_STRATEGY_WARNING', 'This applies to every website of this brand, not only one.')}
        </InlineNotice>
      )}
      {error && <InlineNotice tone='danger' icon={TriangleAlert} role='alert'>{error}</InlineNotice>}
      {done && !changed && <InlineNotice tone='info' icon={CircleCheck}>{t('BRAND_ITEM_MATCHING_STRATEGY_SAVED', 'Saved. Every website of this brand uses it now.')}</InlineNotice>}
      <div className='odc-brand-im-card-foot'>
        <span className='odc-brand-im-muted'>{t('BRAND_ITEM_MATCHING_STRATEGY_FOOT', 'Keys you assign are kept if you change this later.')}</span>
        <Button variant='primary' onClick={save} busy={saving} disabled={!changed}>{t('BRAND_ITEM_MATCHING_STRATEGY_SAVE', 'Save')}</Button>
      </div>
    </section>
  )
}
