import React, { useState } from 'react'
import { useLanguage } from '../../../../../index'
import { SchoolModuleToggle as SchoolModuleToggleController } from '../../../../../components/Schools/SchoolModuleToggle'
import { DASHBOARD_FEATURE_RULES } from '../../../../../utils/dashboardFeatureAccess'
import { Button, ConfirmDialog } from '../../Shared/Product'

export const ModuleToggleActions = (props) => {
  const {
    module = DASHBOARD_FEATURE_RULES.schools,
    isEnabled,
    canToggle,
    saving,
    handleEnable,
    handleDisable
  } = props
  const [, t] = useLanguage()
  const [confirmOpen, setConfirmOpen] = useState(false)

  if (!canToggle) return null

  const copy = module.toggleCopy(t)
  if (!isEnabled) {
    return (
      <Button variant='primary' busy={saving} onClick={handleEnable}>
        {copy.enable}
      </Button>
    )
  }

  const closeConfirm = () => setConfirmOpen(false)

  // closes when the request is over, whatever it said: a failure is a toast of the controller, not a dialog left open
  const handleAcceptDisable = async () => {
    try {
      await handleDisable()
    } finally {
      closeConfirm()
    }
  }

  return (
    <>
      <Button busy={saving} onClick={() => setConfirmOpen(true)}>
        {copy.disable}
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        tone='danger'
        title={copy.confirmTitle}
        confirmLabel={t('SCHOOL_MODULE_DISABLE_CONFIRM', 'Disable module')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        busy={saving}
        onConfirm={handleAcceptDisable}
        onCancel={closeConfirm}
      >
        {copy.confirmMessage}
      </ConfirmDialog>
    </>
  )
}

export const SchoolModuleToggle = (props) => (
  <SchoolModuleToggleController {...props} UIComponent={ModuleToggleActions} />
)
