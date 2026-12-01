import React, { useRef, useState } from 'react'
import { Monitor, Smartphone } from '../../Shared/Icon'
import { Button } from '../../Shared/Product/Button'
import { useStoreOnboardingLanguage } from '../../../../../utils/useStoreOnboardingLanguage'
import { WebsitePreviewDialog, WebsitePreviewFrame } from './styles'
import { InstalledStorefrontPreview } from './InstalledStorefrontPreview'

const WebsitePreviewContent = ({ onClose, form, color, appearance = {}, retryAppearance }) => {
  const frame = useRef(null)
  const webButton = useRef(null)
  const [device, setDevice] = useState('phone')
  const [, t] = useStoreOnboardingLanguage()

  // The storefront bridge sends focus back to the dashboard from its isolated document.
  const handleFocusExit = (back) => {
    const target = back ? webButton.current : frame.current?.closest('[role="dialog"]')?.querySelector('.odc-overlay-close')
    target?.focus()
  }

  const devices = [
    ['phone', Smartphone, t('PHONE', 'Phone')],
    ['web', Monitor, t('WEB', 'Web')]
  ]

  return (
    <WebsitePreviewFrame ref={frame}>
      {appearance.loading
        ? <p role='status'>{t('LOADING', 'Loading')}</p>
        : appearance.error || !appearance.preview
          ? (
            <div role='alert'>
              <p>{t('STORE_ONBOARDING_APPEARANCE_ERROR', 'We could not load your website appearance. Try again to choose its color.')}</p>
              <Button onClick={retryAppearance}>{t('STORE_ONBOARDING_RETRY', 'Try again')}</Button>
            </div>
            )
          : (
            <>
              <div className='preview-devices' role='group' aria-label={t('STORE_ONBOARDING_WEBSITE_PREVIEW', 'Website preview')}>
                {devices.map(([value, Icon, label]) => (
                  <Button
                    key={value}
                    ref={value === 'web' ? webButton : undefined}
                    variant={device === value ? 'primary' : 'secondary'}
                    aria-pressed={device === value}
                    onClick={() => setDevice(value)}
                  >
                    <Icon className='odc-icon' aria-hidden='true' /> {label}
                  </Button>
                ))}
              </div>
              <InstalledStorefrontPreview
                form={form}
                source={appearance.preview}
                color={color}
                device={device}
                onClose={onClose}
                onFocusExit={handleFocusExit}
              />
            </>
            )}
    </WebsitePreviewFrame>
  )
}

export const WebsitePreview = ({ open, onClose, ...props }) => {
  const [, t] = useStoreOnboardingLanguage()
  return (
    <WebsitePreviewDialog
      open={open}
      onOpenChange={next => { if (!next) onClose?.() }}
      scrimDismissible={false}
      title={t('STORE_ONBOARDING_WEBSITE_PREVIEW', 'Website preview')}
      closeLabel={t('CLOSE', 'Close')}
      description={t('STORE_ONBOARDING_BUSINESS_PREVIEW_HINT', 'Preview your business page with your installed website design and saved menu.')}
      className='onboarding-website-preview'
    >
      {open && <WebsitePreviewContent {...props} onClose={onClose} />}
    </WebsitePreviewDialog>
  )
}
