import React, { useEffect, useState } from 'react'

import { useLanguage } from '../../../../../index'
import { deleteKey, getAllCatalogKeys, targetOf } from '../../../../../components/BrandItemMatching/itemMatchingApi'
import { TriangleAlert } from '../../Shared/Icon'
import { Button, Dialog, InlineNotice, RadioGroup, Skeleton } from '../../Shared/Product'
import { describeFailure, describeLoadError, fmt, foreignText, identify, useRequest } from './helpers'

// , «Fix» of a duplicate key: a key can name one item per store and type. The dialog lists the records of that store that
// share the key, the person chooses the one that keeps it, and the others lose theirs (`DELETE catalog-keys/...`, one each; a 404 means it
// is already gone, which is what was asked). The group is read with `match_value=<key>`: for a record that is keyed by hand it is the key itself.
//
// After the first attempt the one that keeps the key is fixed (it can't be changed halfway), the group is read again after every attempt so
// what was deleted is gone from the list, and a delete is never sent for the record that keeps the key. A record of a shared menu of another
// brand can't be written from here: it is shown read only and left alone.

export const DuplicateDialog = ({ ctx, brand, entry, storeName, isForeign, onChanged, onClose, onDone }) => {
  const [, t] = useLanguage()
  const group = useRequest(
    () => getAllCatalogKeys(ctx, brand.id, { business_id: entry.businessId, type: entry.type, match_value: entry.key })
      .then(({ entries }) => entries.filter(other => other.key === entry.key && other.businessId === entry.businessId)),
    [ctx, brand.id, entry.businessId, entry.type, entry.key]
  )
  const [keep, setKeep] = useState(null)
  const [attempted, setAttempted] = useState(false)
  const [running, setRunning] = useState(false)
  const [errors, setErrors] = useState([])

  useEffect(() => {
    if (group.status === 'ready' && keep == null) {
      const first = group.data.find(other => other.id === entry.id) ?? group.data[0]
      setKeep(first ? first.id : null)
    }
  }, [group.status, group.data])

  const records = group.status === 'ready' ? group.data : []
  const keeper = records.find(record => record.id === keep)
  const others = records.filter(record => record.id !== keep)
  const toDelete = others.filter(record => !isForeign(record))
  const stays = others.filter(record => isForeign(record)) // another brand's: they keep the key whatever is chosen here

  const confirm = async () => {
    // never a delete against the record that keeps the key: it is not in `toDelete`, and without it there is nothing to confirm
    if (running || !keeper) return
    setRunning(true)
    setAttempted(true)
    setErrors([])
    const failed = []
    let deleted = 0
    for (const other of toDelete) {
      try {
        await deleteKey(ctx, brand.id, targetOf(other))
        deleted++
      } catch (error) {
        if (error.notFound) deleted++
        else failed.push(`${other.name} · ${describeFailure(t, error)}`)
      }
    }
    setRunning(false)
    if (deleted) onChanged?.()
    if (failed.length) {
      setErrors(failed)
      group.reload() // what went through is gone from the list; the retry sends only what is left
    } else if (stays.length) group.reload() // not solved: an item of another brand still has the key, and only its brand can change it
    else onDone()
  }

  return (
    <Dialog
      open
      onOpenChange={next => { if (!next && !running) onClose() }}
      title={fmt(t('BRAND_ITEM_MATCHING_DUPLICATE_TITLE_SHARED', 'Items in _store_ share the key _key_'), { store: storeName(entry.businessId), key: entry.key })}
      closeLabel={t('CLOSE', 'Close')}
      size='md'
      dismissible={!running}
      footer={(
        <>
          <Button onClick={onClose} disabled={running}>{t('CANCEL', 'Cancel')}</Button>
          <Button variant='primary' onClick={confirm} busy={running} disabled={!keeper || records.length < 2 || group.refreshing || (attempted && toDelete.length === 0)}>
            {keeper ? fmt(t('BRAND_ITEM_MATCHING_KEEP', 'Keep _name_'), { name: keeper.name }) : t('BRAND_ITEM_MATCHING_KEEP_GENERIC', 'Keep this one')}
          </Button>
        </>
      )}
    >
      <div className='odc-brand-im-dialog'>
        <p>{t('BRAND_ITEM_MATCHING_DUPLICATE_TEXT', 'A key can name one item per store. Choose the one that is the same as this item in the other stores. The others lose the key.')}</p>
        {group.status === 'loading' && (
          <div role='status' aria-busy='true' aria-label={t('LOADING', 'Loading')}>
            {[0, 1].map(index => <Skeleton key={index} block='var(--od-x-control-height)' />)}
          </div>
        )}
        {group.status === 'error' && (
          <InlineNotice
            tone='danger'
            icon={TriangleAlert}
            role='alert'
            action={<Button size='sm' onClick={group.reload}>{t('RETRY', 'Retry')}</Button>}
          >
            {describeLoadError(t, group.error, t('BRAND_ITEM_MATCHING_DUPLICATE_ERROR', "We couldn't load the items that share this key."))}
          </InlineNotice>
        )}
        {group.status === 'ready' && records.length < 2 && (
          <InlineNotice tone='info' live={false}>{t('BRAND_ITEM_MATCHING_DUPLICATE_RESOLVED', 'No other item uses this key anymore.')}</InlineNotice>
        )}
        {records.length >= 1 && (group.status === 'ready' && (records.length >= 2 || attempted)) && (
          <RadioGroup
            label={t('BRAND_ITEM_MATCHING_DUPLICATE_CHOOSE', 'Item that keeps the key')}
            hideLabel
            value={keep == null ? '' : String(keep)}
            onValueChange={value => setKeep(records.find(record => String(record.id) === value)?.id ?? null)}
            disabled={running || (attempted && errors.length > 0)}
            options={records.map(record => ({
              value: String(record.id),
              label: record.name,
              description: [
                identify(t, record),
                isForeign(record)
                  ? foreignText(t, record, storeName)
                  : record.shared
                    ? fmt(t('BRAND_ITEM_MATCHING_DUPLICATE_SHARED', 'From the shared menu of _store_: its key is removed in every store that uses that menu'), { store: record.ownerName ?? storeName(record.ownerBusinessId) })
                    : null
              ].filter(Boolean).join(' · ')
            }))}
          />
        )}
        {stays.length > 0 && (
          <InlineNotice tone='warning' icon={TriangleAlert} role='alert'>
            <ul className='odc-brand-im-failures'>
              {stays.map(record => (
                <li key={record.id}>
                  {fmt(t('BRAND_ITEM_MATCHING_STILL_CONFLICTS', 'Still conflicts with _item_ in _store_ (another brand): change the key of the item you keep.'), {
                    item: record.name,
                    store: record.ownerName ?? storeName(record.ownerBusinessId)
                  })}
                </li>
              ))}
            </ul>
          </InlineNotice>
        )}
        {errors.length > 0 && (
          <InlineNotice tone='warning' icon={TriangleAlert} role='alert'>
            <span>{t('BRAND_ITEM_MATCHING_DUPLICATE_FAILED', 'Some keys could not be cleared:')}</span>
            <ul className='odc-brand-im-failures'>{errors.map(line => <li key={line}>{line}</li>)}</ul>
          </InlineNotice>
        )}
      </div>
    </Dialog>
  )
}
