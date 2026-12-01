import React, { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useLanguage } from '../../../../../index'
import { ArrowLeft, ChevronRight } from '../../Shared/Icon'
import { Button as ProductButton, Dialog, RadioGroup } from '../../Shared/Product'
import { DriversGroupOrders } from '../DriversGroupOrders'
import { DriversGroupAutoassign } from '../DriversGroupAutoassign'
import { DriversMarkAsBusy } from '../DriversMarkAsBusy'
import { addQueryToUrl, removeQueryToUrl } from '../../../utils'
import './drivers-group-logistics.css'

// redesign DG-B4 (decision 1): the sub-panels `?config=` can open
const CONFIG_PANELS = ['GROUP_ORDERS', 'AUTOASSIGN_SETTINGS', 'MARK_DRIVER_BUSY']

/**
 * `inline` (opt-in, redesign DG-B4): the group panel draws the three sub-panels (Group orders, Autoassign settings, Mark drivers
 * as busy) inside this section, in place of the list of entries, with «← Advanced logistics» to go back; there is no SideBar and no
 * Dialog and `handleParentSidebarMove` is never called. `?config=` still opens them (and going back takes it out of the URL).
 * Save stays under the sub-panel, so what is changed there can be saved there. Without `inline` (the group opens in a side panel of its
 * own) a sub-panel would be a panel over a panel, so it opens in a Dialog; the parent side bar no longer has to make room for it.
 */
export const DriversGroupLogistics = (props) => {
  const {
    inline = false,
    driversGroupState,
    changesState,
    handleChangesState,
    handleUpdateDriversGroup,
    actionDisabled
  } = props

  const routerSearch = useLocation().search
  const [, t] = useLanguage()

  const isStartInStatus = (status) => (
    (changesState?.orders_group_start_in_status && changesState?.orders_group_start_in_status === status) ||
    (typeof changesState?.orders_group_start_in_status === 'undefined' && driversGroupState.driversGroup?.orders_group_start_in_status === status)
  )

  const startInStatusOptions = [
    { status: 7, label: t('ACCEPT_BY_BUSINESS', 'Accepted by the business') },
    { status: 4, label: t('PREPARATION_COMPLETED', 'Preparation completed') }
  ]

  const startInStatusValue = startInStatusOptions.find(option => isStartInStatus(option.status))?.status ?? ''

  const [showConfig, setShowConfig] = useState(null)
  const [openConfig, setOpenConfig] = useState(false)

  // redesign DG-R1 (R1-04): inline, the focus follows the view that opens. A click on an entry sends it to «← Advanced logistics»;
  // going back sends it to the entry that was open. A sub-panel the address opens when the section mounts takes no focus.
  const backRef = useRef(null)
  const entryRefs = useRef({})
  const focusPending = useRef(null)
  const lastConfig = useRef(null)

  const handleOpenConfig = (option, isInitialRender) => {
    if (inline && !isInitialRender) focusPending.current = 'sub'
    lastConfig.current = option
    setShowConfig(option)
    setOpenConfig(true)

    if (!isInitialRender) {
      addQueryToUrl({ config: option })
    }
  }

  const handleCloseSidebar = () => {
    setShowConfig(null)
    setOpenConfig(false)
  }

  const handleBack = () => {
    if (inline) focusPending.current = 'entry'
    handleCloseSidebar()
    removeQueryToUrl(['config'])
  }

  const subPanelOpen = inline && openConfig && CONFIG_PANELS.includes(showConfig)
  useEffect(() => {
    if (!inline) return
    if (focusPending.current === 'sub' && subPanelOpen) backRef.current?.focus()
    else if (focusPending.current === 'entry' && !subPanelOpen) entryRefs.current[lastConfig.current]?.focus()
    focusPending.current = null
  }, [subPanelOpen])

  useEffect(() => {
    setOpenConfig(false)
  }, [driversGroupState.driversGroup?.id])

  // redesign DG-R1 (R1-03): the router's location is the one of the page load (`replaceState`, which addQueryToUrl and
  // removeQueryToUrl use, does not move it), so a `?config=` of that first load reopened the sub-panel in any other group. Inline
  // reads the address bar itself, when the section mounts and for each group; without `inline` it is the router's, as in main.
  useEffect(() => {
    const config = new URLSearchParams(inline ? window.location.search : routerSearch).get('config')
    if (config) {
      handleOpenConfig(config, true)
    }
  }, [inline ? driversGroupState.driversGroup?.id : null])

  // redesign DG-R1 (R1-03): inline, leaving the section with a sub-panel open takes `?config=` out, or coming back would reopen it
  const configOpenRef = useRef(false)
  configOpenRef.current = openConfig && CONFIG_PANELS.includes(showConfig)
  useEffect(() => () => {
    if (inline && configOpenRef.current) removeQueryToUrl(['config'])
  }, [])

  const saveButton = (
    <ProductButton
      className='dgl-save'
      variant='primary'
      disabled={Object.keys(changesState).length === 0}
      onClick={() => handleUpdateDriversGroup(changesState)}
    >
      {t('SAVE', 'Save')}
    </ProductButton>
  )

  const configPanel = (
    <>
      {showConfig === 'GROUP_ORDERS' && (
        <DriversGroupOrders {...props} />
      )}
      {showConfig === 'AUTOASSIGN_SETTINGS' && (
        <DriversGroupAutoassign {...props} />
      )}
      {showConfig === 'MARK_DRIVER_BUSY' && (
        <DriversMarkAsBusy {...props} />
      )}
    </>
  )

  const configTitles = {
    GROUP_ORDERS: t('GROUP_ORDERS', 'Group Orders'),
    AUTOASSIGN_SETTINGS: t('AUTOASSIGN_SETTINGS', 'Autoassign settings'),
    MARK_DRIVER_BUSY: t('MARK_DRIVER_BUSY', 'Mark drivers as busy')
  }
  const dialog = (
    <Dialog
      open={openConfig && CONFIG_PANELS.includes(showConfig)}
      onOpenChange={() => handleCloseSidebar()}
      size='lg'
      scrimDismissible={false}
      title={configTitles[showConfig ?? lastConfig.current] ?? ''}
      closeLabel={t('CLOSE', 'Close')}
      footer={saveButton}
    >
      {configPanel}
    </Dialog>
  )

  // redesign DG-B4: inline, an open sub-panel takes the place of the list of entries (an unknown `?config=` leaves the list)
  if (subPanelOpen) {
    return (
      <div className='dgl-container' aria-disabled={actionDisabled || undefined}>
        <div>
          <ProductButton ref={backRef} variant='ghost' icon={ArrowLeft} onClick={handleBack}>
            {t('ADVANCED_LOGISTICS', 'Advanced logistics')}
          </ProductButton>
        </div>
        {configPanel}
        {saveButton}
      </div>
    )
  }

  return (
    <div className='dgl-container' aria-disabled={actionDisabled || undefined}>
      <RadioGroup
        label={t('ORDERS_GROUP_START_IN_STATUS', 'Start group in status')}
        hideLabel
        options={startInStatusOptions.map(option => ({ value: option.status, label: option.label }))}
        value={startInStatusValue}
        onValueChange={status => handleChangesState({ orders_group_start_in_status: status })}
      />

      <div className='dgl-entries'>
        {(changesState?.type === 0 || (typeof changesState?.type === 'undefined' && driversGroupState.driversGroup?.type === 0)) && (
          <button
            type='button'
            className='dgl-entry'
            aria-expanded={openConfig && showConfig === 'GROUP_ORDERS'}
            data-active={showConfig === 'GROUP_ORDERS'}
            ref={element => { entryRefs.current.GROUP_ORDERS = element }}
            onClick={() => handleOpenConfig('GROUP_ORDERS')}
          >
            <span>{configTitles.GROUP_ORDERS}</span>
            <ChevronRight className='odc-icon odc-icon-flip' aria-hidden='true' />
          </button>
        )}
        <button
          type='button'
          className='dgl-entry'
          aria-expanded={openConfig && showConfig === 'AUTOASSIGN_SETTINGS'}
          data-active={showConfig === 'AUTOASSIGN_SETTINGS'}
          ref={element => { entryRefs.current.AUTOASSIGN_SETTINGS = element }}
          onClick={() => handleOpenConfig('AUTOASSIGN_SETTINGS')}
        >
          <span>{configTitles.AUTOASSIGN_SETTINGS}</span>
          <ChevronRight className='odc-icon odc-icon-flip' aria-hidden='true' />
        </button>
        {(changesState?.type === 0 || (typeof changesState?.type === 'undefined' && driversGroupState.driversGroup?.type === 0)) && (
          <button
            type='button'
            className='dgl-entry'
            aria-expanded={openConfig && showConfig === 'MARK_DRIVER_BUSY'}
            data-active={showConfig === 'MARK_DRIVER_BUSY'}
            ref={element => { entryRefs.current.MARK_DRIVER_BUSY = element }}
            onClick={() => handleOpenConfig('MARK_DRIVER_BUSY')}
          >
            <span>{configTitles.MARK_DRIVER_BUSY}</span>
            <ChevronRight className='odc-icon odc-icon-flip' aria-hidden='true' />
          </button>
        )}
      </div>
      {saveButton}

      {/* redesign DG-B4: inline never draws a Dialog, whatever `?config=` says */}
      {!inline && dialog}
    </div>
  )
}
