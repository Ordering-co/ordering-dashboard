import React, { useId, useRef } from 'react'

import { useLanguage } from '../../../../../index'
import { useStorePreview } from '../../../hooks/useStorePreview'
import { StoreVisibility } from '../../Settings/StoreVisibility'

/**
 * the onboarding arrival is the only part of Home with the private store's controls, and it applies only to some projects
 * (a franchise that added a second store is not one, nor is an arrival that was dismissed or is over 30 days old). Wherever it does not
 * apply, a private store gets Settings' own control here. Once drawn it stays for this visit, so Make public can say what happened.
 * A public store, or a privacy that cannot be read, draws nothing.
 */
export const StoreVisibilityBlock = () => {
  const [, t] = useLanguage()
  const headingId = useId()
  const preview = useStorePreview()
  const wasPrivate = useRef(false)
  if (preview.status === 'private') wasPrivate.current = true
  if (!wasPrivate.current) return null
  return (
    <section className='odc-home-block odc-home-visibility' aria-labelledby={headingId} data-slot='home-store-visibility'>
      <h2 className='odc-home-block-title' id={headingId}>{t('STORE_VISIBILITY', 'Who can see your store')}</h2>
      <StoreVisibility preview={preview} />
    </section>
  )
}
