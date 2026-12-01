import React from 'react'

import { useLanguage } from '../../../../../index'
import { TriangleAlert } from '../../Shared/Icon'
import { InlineNotice } from '../../Shared/Product'
import { fmt, identify } from './helpers'

const SHOWN = 8

// the items of other stores that already use the key that is about to be saved (saving it links them with these too), or the
// failure to find out. The dialog's main button then says «Link these too».
export const HoldersNotice = ({ review, checkError, storeName }) => {
  const [, t] = useLanguage()
  if (checkError) {
    return (
      <InlineNotice tone='danger' icon={TriangleAlert} role='alert'>
        {t('BRAND_ITEM_MATCHING_HOLDERS_ERROR', "We couldn't check which other items use this key. Nothing was saved: try again.")}
      </InlineNotice>
    )
  }
  if (!review) return null
  const { others, conflicts = [] } = review
  const line = other => `${other.name} · ${other.businessName ?? storeName(other.businessId)} · ${identify(t, other)}`
  return (
    <>
      {conflicts.length > 0 && (
        <InlineNotice tone='danger' icon={TriangleAlert} role='alert'>
          <span>
            {t('BRAND_ITEM_MATCHING_CONFLICT_HOLDERS', 'These items already use this key in a store where another item would get it. A store can have one item per key: change the key, or leave that store out.')}
          </span>
          <ul className='odc-brand-im-failures'>
            {conflicts.slice(0, SHOWN).map(other => <li key={`${other.businessId}:${other.type}:${other.id}`}>{line(other)}</li>)}
          </ul>
        </InlineNotice>
      )}
      {others.length > 0 && <HoldersList others={others} line={line} />}
    </>
  )
}

const HoldersList = ({ others, line }) => {
  const [, t] = useLanguage()
  return (
    <InlineNotice tone='warning' icon={TriangleAlert} role='alert'>
      <span>
        {others.length === 1
          ? t('BRAND_ITEM_MATCHING_HOLDERS_ONE', '1 item of another store already uses this key. Saving it links that item with these too:')
          : fmt(t('BRAND_ITEM_MATCHING_HOLDERS_OTHER', '_count_ items of other stores already use this key. Saving it links them with these too:'), { count: others.length })}
      </span>
      <ul className='odc-brand-im-failures'>
        {others.slice(0, SHOWN).map(other => (
          <li key={`${other.businessId}:${other.type}:${other.id}`}>{line(other)}</li>
        ))}
      </ul>
      {others.length > SHOWN && <span>{fmt(t('BRAND_ITEM_MATCHING_HOLDERS_MORE', 'and _count_ more'), { count: others.length - SHOWN })}</span>}
    </InlineNotice>
  )
}
