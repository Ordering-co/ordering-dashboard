import React, { useState } from 'react'
import { useLanguage } from '~components'

import { Button, Dialog, SegmentedControl } from '../../Shared/Product'
import { useIsPhone } from '../../Shared/Product/useIsPhone'
import './product-editor.css'

export const StorefrontPreviewDialog = ({ title, onClose, onReload, returnFocus, compactOnPhone = false, children }) => {
  const [, t] = useLanguage()
  const isPhone = useIsPhone()
  const [view, setView] = useState('desktop')
  const compact = compactOnPhone && isPhone
  const mode = compact ? 'mobile' : view
  return (
    <Dialog
      open
      onOpenChange={next => { if (!next) onClose() }}
      returnFocus={returnFocus}
      size='lg'
      className='odc-pe-preview-dialog'
      title={title}
      closeLabel={t('CLOSE', 'Close')}
    >
      <div className='odc-pe-preview-tools'>
        {onReload && <Button variant='primary' onClick={onReload}>{t('RELOAD', 'Reload')}</Button>}
        {!compact && (
          <SegmentedControl
            label={t('PREVIEW', 'Preview')}
            value={mode}
            onValueChange={setView}
            options={[
              { value: 'desktop', label: t('PRODUCT_EDITOR_VIEW_DESKTOP', 'Desktop view') },
              { value: 'mobile', label: t('PRODUCT_EDITOR_VIEW_MOBILE', 'Mobile view') }
            ]}
          />
        )}
      </div>
      {children(mode === 'mobile')}
    </Dialog>
  )
}
