import React from 'react'

import { useLanguage } from '../../../../../index'
import { IconButton } from '../../Shared/Product'
import { HelpPopover } from '../../Shared/Product/FilterPopover'
import { CircleHelp } from '../../Shared/Icon'

export const FieldHelp = ({ label, text }) => {
  const [, t] = useLanguage()
  if (!text) return null
  const helpLabel = t('WHATSAPP_FIELD_HELP', 'Help for _field_').replace('_field_', label)

  return (
    <HelpPopover
      label={helpLabel}
      trigger={<IconButton icon={CircleHelp} label={helpLabel} size='sm' />}
    >
      {text}
    </HelpPopover>
  )
}
