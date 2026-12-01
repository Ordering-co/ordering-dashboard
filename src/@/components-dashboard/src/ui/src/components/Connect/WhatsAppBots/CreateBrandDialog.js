import React, { useEffect, useState } from 'react'
import { useLanguage } from '../../../../../index'
import { BusinessBrandGENDetail } from '../../Stores/BusinessBrandGENDetail'
import { Dialog, LeaveDialog, LeaveGuardContext, useLeaveGuardHost } from '../../Shared/Product'

// redesign quick-create a brand from the WhatsApp bot create panel, so a project with no brands yet is not a dead
// end. A Product `Dialog` (md, 560px) layered over the legacy SideBar through the shared dialog-layer registry (`Dialog` already
// joins it, see `Shared/UI/dialog-layer`). REUSES the wired `BusinessBrandGENDetail` in create mode (no `brand` prop): the same
// `POST /franchises` as Stores > Brands, nothing copied.
//
// `BusinessBrandGENDetailUI` calls `useLeaveGuard`, which is a no-op without a host (`LeaveGuardContext`): this wrapper hosts it
// (`useLeaveGuardHost`), so Esc, the X and the scrim ask first when the name (or any field) has unsaved input, and close at once
// when nothing was typed. `returnFocus` lets the caller send the focus to the brand picker instead of back to whichever button
// opened the dialog (the empty state's or BrandSelect's own "Create brand" row).
export const CreateBrandDialog = ({ open, onClose, onCreated, returnFocus }) => {
  const [, t] = useLanguage()
  const leave = useLeaveGuardHost()
  // A fresh form on every open; kept mounted while closing so it fades out with the dialog instead of vanishing first.
  const [session, setSession] = useState(0)
  useEffect(() => { if (open) setSession(value => value + 1) }, [open])

  const handleOpenChange = (next) => {
    if (next) return
    leave.requestLeave(onClose)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
      size='md'
      scrimDismissible={false}
      title={t('ADD_NEW_BRAND', 'Add new brand')}
      closeLabel={t('CLOSE', 'Close')}
      returnFocus={returnFocus}
    >
      <LeaveGuardContext.Provider key={session} value={leave.context}>
        <BusinessBrandGENDetail onSelectedBrand={onCreated} />
        <LeaveDialog
          open={leave.dialog.open}
          saving={leave.dialog.saving}
          onKeep={leave.dialog.onKeep}
          onDiscard={leave.dialog.onDiscard}
          onSave={leave.dialog.onSave}
          returnFocus={leave.dialog.returnFocus}
          title={t('LEAVE_UNSAVED_TITLE', 'Save your changes?')}
          description={t('LEAVE_UNSAVED_DESCRIPTION', 'You have unsaved changes in _section_. Save them before you leave, or discard them.').replace('_section_', t('ADD_NEW_BRAND', 'Add new brand'))}
          keepLabel={t('KEEP_EDITING', 'Keep editing')}
          saveLabel={t('SAVE_AND_CONTINUE', 'Save and continue')}
          discardLabel={t('DISCARD', 'Discard')}
          closeLabel={t('CLOSE', 'Close')}
        />
      </LeaveGuardContext.Provider>
    </Dialog>
  )
}
