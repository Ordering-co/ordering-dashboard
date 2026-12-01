import React, { useId, useRef, useState } from 'react'
import { useLanguage } from '../../../../../index'
import { Check, ChevronRight, CircleHelp, CircleX, TriangleAlert } from '../../Shared/Icon'
import { Sheet } from '../../Shared/Product'
import { HelpPopover } from '../../Shared/Product/FilterPopover'
import { useIsPhone } from '../../Shared/Product/useIsPhone'
import { useAppliesIn } from './useAppliesIn'
import './applies-in.css'

// (point 3, option 3A): under a setting, where it applies. Each product of the project declares whether it follows
// the setting (Supported, Partial, Not supported) or says nothing (Not declared). The setting stays the project's.
// Desktop: the chips that need a word of explanation open a popover. Phone (≤767px): no popover; «Details» opens a sheet.

const STATE_ICON = { full: Check, partial: TriangleAlert, none: CircleX, not_declared: CircleHelp }

// The chip of a product: its name, and its state when it is not the quiet «Supported».
const ChipBody = ({ item, stateLabel }) => {
  const Icon = STATE_ICON[item.state]
  return (
    <>
      <Icon className='odc-applies-icon' />
      <span className='odc-applies-product'>{item.productLabel}</span>
      {/* the space keeps the two words apart for a screen reader (the flex gap is only visual) */}
      {item.state !== 'full' && <>{' '}<span className='odc-applies-state'>{stateLabel}</span></>}
    </>
  )
}

/** The text to say about a product: its note, or that it does not declare the setting. */
const useSupportCopy = () => {
  const [, t] = useLanguage()
  const stateLabel = (state) => {
    if (state === 'full') return t('SETTING_SUPPORT_FULL', 'Supported')
    if (state === 'partial') return t('SETTING_SUPPORT_PARTIAL', 'Partial')
    if (state === 'none') return t('SETTING_SUPPORT_NONE', 'Not supported')
    return t('SETTING_SUPPORT_NOT_DECLARED', 'Not declared')
  }
  const noteText = (item) => {
    if (item.state === 'not_declared') {
      return t('SETTING_SUPPORT_NOT_DECLARED_NOTE', 'This product doesn’t declare it, so the Dashboard can’t tell.')
    }
    if (item.state === 'full') return ''
    return item.noteKey ? t(item.noteKey, item.note) : item.note
  }
  const declaredBy = (item) => (
    item.state === 'not_declared' ? '' : t('SETTING_SUPPORT_DECLARED_BY', 'Declared by _product_.').replace('_product_', () => item.productLabel)
  )
  return { t, stateLabel, noteText, declaredBy }
}

const ChipPopover = ({ item, copy }) => {
  const stateLabel = copy.stateLabel(item.state)
  const title = `${item.productLabel} · ${stateLabel}`
  const note = copy.noteText(item)
  const foot = copy.declaredBy(item)
  return (
    <HelpPopover
      label={title}
      trigger={(
        <button type='button' className='odc-applies-chip' data-state={item.state}>
          <ChipBody item={item} stateLabel={stateLabel} />
        </button>
      )}
    >
      <span className='odc-applies-pop'>
        <span className='odc-applies-pop-title'>{title}</span>
        {note && <span className='odc-applies-pop-note'>{note}</span>}
        {foot && <span className='odc-applies-pop-foot'>{foot}</span>}
      </span>
    </HelpPopover>
  )
}

const DetailsSheet = ({ open, onOpenChange, title, items, copy, returnFocus }) => (
  <Sheet
    open={open}
    onOpenChange={onOpenChange}
    side='bottom'
    title={title}
    closeLabel={copy.t('CLOSE', 'Close')}
    returnFocus={returnFocus}
  >
    <p className='odc-applies-sheet-lead'>{copy.t('SETTING_SUPPORT_WHERE', 'Where it applies')}</p>
    <ul className='odc-applies-sheet-list'>
      {items.map((item, index) => {
        const note = copy.noteText(item)
        return (
          <li key={`${index}:${item.productLabel}`} className='odc-applies-sheet-item'>
            <span className='odc-applies-sheet-product'>{item.productLabel}</span>
            <span className='odc-applies-chip' data-state={item.state}>
              {React.createElement(STATE_ICON[item.state], { className: 'odc-applies-icon' })}
              <span className='odc-applies-state'>{copy.stateLabel(item.state)}</span>
            </span>
            {note && <span className='odc-applies-sheet-note'>{note}</span>}
          </li>
        )
      })}
    </ul>
  </Sheet>
)

/**
 * @param {string} props.settingKey   config key of the setting
 * @param {string} props.settingName  its name as the row shows it (the title of the sheet on a phone)
 * Renders nothing when no product of the project declares the key.
 */
export const AppliesIn = ({ settingKey, settingName }) => {
  const getAppliesIn = useAppliesIn()
  const copy = useSupportCopy()
  const isPhone = useIsPhone()
  const labelId = useId()
  const detailsRef = useRef(null)
  const [sheetOpen, setSheetOpen] = useState(false)

  const items = getAppliesIn(settingKey)
  if (!items) return null

  return (
    <div className='odc-applies' data-applies-key={settingKey}>
      <span id={labelId} className='odc-applies-label'>{copy.t('SETTING_SUPPORT_APPLIES_IN', 'Applies in')}</span>
      <ul className='odc-applies-list' aria-labelledby={labelId}>
        {items.map((item, index) => (
          <li key={`${index}:${item.productLabel}`}>
            {item.state === 'full' || isPhone
              ? (
                <span className='odc-applies-chip' data-state={item.state}>
                  <ChipBody item={item} stateLabel={copy.stateLabel(item.state)} />
                </span>
                )
              : <ChipPopover item={item} copy={copy} />}
          </li>
        ))}
      </ul>
      {isPhone && (
        <>
          <button
            ref={detailsRef}
            type='button'
            className='odc-applies-more'
            aria-haspopup='dialog'
            aria-expanded={sheetOpen}
            onClick={() => setSheetOpen(true)}
          >
            {copy.t('SETTING_SUPPORT_DETAILS', 'Details')}
            <ChevronRight className='odc-applies-more-icon' />
          </button>
          <DetailsSheet
            open={sheetOpen}
            onOpenChange={setSheetOpen}
            title={settingName || settingKey}
            items={items}
            copy={copy}
            returnFocus={detailsRef}
          />
        </>
      )}
    </div>
  )
}
