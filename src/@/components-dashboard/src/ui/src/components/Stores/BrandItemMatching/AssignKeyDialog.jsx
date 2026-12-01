import React, { useEffect, useRef, useState } from 'react'

import { useLanguage } from '../../../../../index'
import { findSellerConflicts, keyProblem, proposeKey, putKeysBulk, sellersOf, slugify, targetKey, targetOf, uniqueTargets } from '../../../../../components/BrandItemMatching/itemMatchingApi'
import { TriangleAlert } from '../../Shared/Icon'
import { Button, Dialog, InlineNotice, TextField } from '../../Shared/Product'
import { HoldersNotice } from './HoldersNotice'
import { describeFailure, fmt, foreignText, mostCommon, useKeyReview } from './helpers'

// , «Assign key» of the Issues view: one key for every selected record. Before anything is sent the dialog checks that no store
// would get the same key on two different items of one type (the API refuses it, so it is said here and the button waits) and which other
// items already use the key (they would be linked too: the person confirms with «Link these too»). Records of a shared menu are written in
// the store that owns the menu; those of another brand's menu are never written. A record that fails says why, the key can't change after
// anything was saved, and «Retry failed» sends only what is left. What was saved is told to the table (`onChanged`) as it happens.

// the owner of a shared menu that answers «not found» to a write is not a store of this brand
const isGone = outcome => (outcome?.codes ?? []).some(code => /not_found/i.test(code))

export const AssignKeyDialog = ({ ctx, brand, entries: selection, loadedEntries = [], strategy, storeName, isForeign, onChanged, onClose, onDone }) => {
  const [, t] = useLanguage()
  // what was selected when the dialog opened: the table behind may change (reload, pruning) while it is open
  const [entries] = useState(() => selection.filter(entry => !isForeign(entry)))
  // the proposal: the SKU or external ID most of them share where the strategy matches by it, else the name most of them have
  const [key, setKey] = useState(() => {
    const byValue = strategy === 'sku' || strategy === 'external_id' ? mostCommon(entries.map(entry => entry.matchValue)) : null
    if (byValue) return proposeKey({ matchValue: byValue[0] }, strategy)
    const byName = mostCommon(entries.map(entry => slugify(entry.name)))
    return byName ? byName[0] : proposeKey(entries[0], strategy)
  })
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState(null)
  const [written, setWritten] = useState({}) // target key → true
  const [failures, setFailures] = useState([]) // [{ entry, outcome }]
  const keyReview = useKeyReview({ ctx, brandId: brand.id, strategy })
  const mounted = useRef(true)
  const finished = useRef(false)
  useEffect(() => () => { mounted.current = false }, [])

  // while it saves, and while it checks who else uses the key, nothing in the window can change or close it
  const busy = running || keyReview.checking
  const cleanKey = key.trim()
  const locked = Object.keys(written).length > 0
  // a record that turned out to be another brand's (a write said «not found») is not written
  const pending = uniqueTargets(entries.filter(entry => !isForeign(entry)).map(entry => targetOf(entry, cleanKey))).filter(target => !written[targetKey(target)])
  // Where would the key land twice? api-core keeps a key unique per type in the catalog of the store that SELLS the item (shared menu included),
  // also when the write goes to the owner: the stores that sell each record are those of the entries loaded (the selection and the page).
  const sellers = target => sellersOf(target, [...entries, ...loadedEntries])
  const conflicts = findSellerConflicts(pending, sellers)
  const problem = keyProblem(key)
  const signature = `${cleanKey}|${pending.map(targetKey).join(',')}`
  const reviewed = keyReview.review?.signature === signature
  const blocked = reviewed && keyReview.review.conflicts.length > 0 // another item already uses the key in a store of the batch: change the key
  const linkThese = reviewed && keyReview.review.others.length > 0

  // nothing left to write (what remained turned out to be another brand's): close with what was done
  useEffect(() => {
    if (busy || finished.current || !entries.length || pending.length) return
    finished.current = true
    if (Object.keys(written).length) onDone(Object.keys(written).length, cleanKey)
    else onClose()
  })

  const keyError = problem === 'required'
    ? t('BRAND_ITEM_MATCHING_KEY_REQUIRED', 'Enter a key.')
    : problem === 'too_long'
      ? t('BRAND_ITEM_MATCHING_KEY_TOO_LONG', 'A key can have up to 255 characters.')
      : problem === 'control'
        ? t('BRAND_ITEM_MATCHING_KEY_CONTROL', 'A key can’t have control characters.')
        : conflicts.length
          ? fmt(t('BRAND_ITEM_MATCHING_CONFLICT_SELLER', '_store_ would have this key on more than one item (_items_). A store can have one item per type with a key: unselect all but one.'), {
            store: storeName(conflicts[0].seller),
            items: [...new Set(conflicts[0].targets.flatMap(target => entries.filter(entry => targetKey(targetOf(entry)) === targetKey(target)).map(entry => entry.name)))].join(', ')
          })
          : undefined

  const send = async () => {
    if (busy || problem || conflicts.length || !pending.length) return
    // once something is saved the key was already confirmed: the retry only finishes the job
    if (!locked && !(await keyReview.confirm(signature, pending, cleanKey, [], sellers))) return
    if (!mounted.current) return // the window went while it was checking
    setRunning(true)
    setFailures([])
    setProgress({ done: 0, total: pending.length })
    const outcomes = await putKeysBulk(ctx, brand.id, pending, { onProgress: (done, total) => setProgress({ done, total }) })
    const ok = {}
    const failedKeys = new Map()
    pending.forEach((target, index) => {
      if (outcomes[index]?.ok) ok[targetKey(target)] = true
      else failedKeys.set(targetKey(target), outcomes[index] ?? { codes: [] })
    })
    setWritten(prev => ({ ...prev, ...ok }))
    const failed = entries.filter(entry => failedKeys.has(targetKey(targetOf(entry)))).map(entry => ({ entry, outcome: failedKeys.get(targetKey(targetOf(entry))) }))
    setFailures(failed)
    setRunning(false)
    setProgress(null)
    if (!failedKeys.size) {
      finished.current = true
      onDone(Object.keys({ ...written, ...ok }).length, cleanKey)
    } else {
      // the table shows what went through (whether or not the window stays) and which shared menus turned out to be another brand's
      const foreignOwners = failed.filter(({ entry, outcome }) => entry.shared && isGone(outcome)).map(({ entry }) => entry.ownerBusinessId)
      if (Object.keys(ok).length || foreignOwners.length) onChanged?.(Object.keys(ok), foreignOwners)
    }
  }

  const assignLabel = pending.length === 1
    ? fmt(t('BRAND_ITEM_MATCHING_ASSIGN_ONE', 'Assign key to _count_ item'), { count: pending.length })
    : fmt(t('BRAND_ITEM_MATCHING_ASSIGN_OTHER', 'Assign key to _count_ items'), { count: pending.length })

  return (
    <Dialog
      open
      onOpenChange={next => { if (!next && !busy) onClose() }}
      title={entries.length === 1
        ? t('BRAND_ITEM_MATCHING_ASSIGN_TITLE_ONE', 'Assign a key to 1 item')
        : fmt(t('BRAND_ITEM_MATCHING_ASSIGN_TITLE_OTHER', 'Assign a key to _count_ items'), { count: entries.length })}
      closeLabel={t('CLOSE', 'Close')}
      size='md'
      dismissible={!busy}
      footer={(
        <>
          <span className='odc-brand-im-foot-note' role='status'>
            {progress ? fmt(t('BRAND_ITEM_MATCHING_PROGRESS', 'Assigning keys… _done_ of _total_'), progress) : ''}
          </span>
          <Button onClick={onClose} disabled={busy}>{t('CANCEL', 'Cancel')}</Button>
          <Button variant='primary' onClick={send} busy={busy} disabled={!!keyError || !pending.length || blocked}>
            {failures.length ? t('BRAND_ITEM_MATCHING_RETRY_FAILED', 'Retry failed') : linkThese ? t('BRAND_ITEM_MATCHING_LINK_THESE_TOO', 'Link these too') : assignLabel}
          </Button>
        </>
      )}
    >
      <div className='odc-brand-im-dialog'>
        <TextField
          label={t('BRAND_ITEM_MATCHING_KEY_LABEL', 'Franchise key')}
          value={key}
          onChange={value => setKey(value)}
          hint={locked
            ? t('BRAND_ITEM_MATCHING_KEY_LOCKED', 'The key can’t change after some stores were saved. Close this window to start with another one.')
            : t('BRAND_ITEM_MATCHING_KEY_HINT', 'Proposed from the item’s SKU or name. You can change it. Customers never see it.')}
          error={keyError}
          disabled={busy || locked}
          className='odc-brand-im-key-input'
        />
        <HoldersNotice review={reviewed ? keyReview.review : null} checkError={keyReview.error} storeName={storeName} />
        {failures.length > 0 && (
          <InlineNotice tone='warning' icon={TriangleAlert} role='alert'>
            <span>{t('BRAND_ITEM_MATCHING_ASSIGN_FAILED', 'Some items could not be saved:')}</span>
            <ul className='odc-brand-im-failures'>
              {failures.map(({ entry, outcome }) => (
                <li key={`${entry.businessId}:${entry.type}:${entry.id}`}>{`${entry.name} · ${storeName(entry.businessId)} · ${entry.shared && isGone(outcome) ? foreignText(t, entry, storeName) : describeFailure(t, outcome)}`}</li>
              ))}
            </ul>
          </InlineNotice>
        )}
      </div>
    </Dialog>
  )
}
