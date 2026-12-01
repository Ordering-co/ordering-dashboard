import React from 'react'

import { Skeleton } from '../../Shared/Product'
import '../BuilderWebSite/builder-site.css'

/** What the Pages and Navigation tabs show while what they start from is loading. */
export const Busy = ({ t }) => (
  <div className='odc-bs-busy' aria-busy='true'>
    <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
    <Skeleton shape='box' block='calc(var(--od-space-6) + var(--od-space-6))' />
    <Skeleton shape='box' block='calc(var(--od-space-10) * 2.5)' />
  </div>
)
