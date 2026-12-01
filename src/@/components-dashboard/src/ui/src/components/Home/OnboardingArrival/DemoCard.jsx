import React, { useId } from 'react'

import { useLanguage } from '../../../../../index'
import { ExternalLink, Globe } from '../../Shared/Icon'
import '../HomePage/blocks.css'
import './onboarding-arrival.css'

/**
 * «Your demo»: the website of the demo, its link and a button that opens it in a new tab. The first release is
 * the website only: there is no app card and no QR.
 */
export const DemoCard = ({ websiteUrl }) => {
  const [, t] = useLanguage()
  const headingId = useId()
  const websiteLabel = t('ONBOARDING_ARRIVAL_WEBSITE', 'Website')

  return (
    <section className='odc-home-block odc-arrival-card' data-slot='arrival-demo' aria-labelledby={headingId}>
      <h3 className='odc-home-block-title' id={headingId}>{t('ONBOARDING_ARRIVAL_DEMO_TITLE', 'Your demo')}</h3>
      <div className='odc-arrival-demo-row'>
        <Globe className='odc-icon odc-arrival-demo-icon' />
        <div className='odc-arrival-demo-text'>
          <span className='odc-arrival-demo-name'>{websiteLabel}</span>
          {websiteUrl
            ? <bdi dir='ltr' className='odc-mono odc-arrival-url'>{websiteUrl}</bdi>
            : <span className='odc-arrival-text'>{t('ONBOARDING_ARRIVAL_DEMO_NO_URL', 'The link appears here when your website is ready.')}</span>}
        </div>
        {websiteUrl && (
          <a
            className='odc-btn'
            data-variant='secondary'
            data-size='md'
            href={websiteUrl}
            target='_blank'
            rel='noopener noreferrer'
            aria-label={`${t('ONBOARDING_ARRIVAL_OPEN', 'Open')} ${websiteLabel}`}
          >
            {t('ONBOARDING_ARRIVAL_OPEN', 'Open')}
            <ExternalLink className='odc-icon' />
          </a>
        )}
      </div>
    </section>
  )
}
