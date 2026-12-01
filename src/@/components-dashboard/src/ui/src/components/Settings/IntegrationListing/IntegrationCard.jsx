import React, { useId } from 'react'

import { ChevronRight } from '../../Shared/Icon'
import { Skeleton } from '../../Shared/Product'
import './integration-listing.css'

/**
 * One card of the Developers section: an icon or logo, the title as the native button that opens it (its ::after covers the
 * card, ) and a description. `stack` is the one-column row inside the hub, with a chevron.
 */
export const IntegrationCard = ({ title, description, descriptionHtml, icon, stack, compact, onOpen, buttonRef }) => {
  const descriptionId = useId()
  return (
    <li className='odc-int-item' data-stack={stack ? '' : undefined} onClick={onOpen}>
      <span className='odc-int-icon' data-compact={compact ? '' : undefined}>{icon}</span>
      <div className='odc-int-text'>
        <h3 className='odc-int-name'>
          <button type='button' ref={buttonRef} aria-describedby={descriptionId}>{title}</button>
        </h3>
        {descriptionHtml != null
          ? <p id={descriptionId} dangerouslySetInnerHTML={{ __html: descriptionHtml }} />
          : <p id={descriptionId}>{description}</p>}
      </div>
      {stack && <ChevronRight className='odc-icon odc-icon-flip' />}
    </li>
  )
}

/** The loading card, in the layout of the final one. */
export const IntegrationCardSkeleton = () => (
  <li className='odc-int-item' aria-hidden='true'>
    <span className='odc-int-icon'>
      <Skeleton shape='box' size='var(--od-x-icon-lg)' block='var(--od-x-icon-lg)' />
    </span>
    <div className='odc-int-text'>
      <Skeleton size='40%' />
      <Skeleton />
      <Skeleton size='80%' />
    </div>
  </li>
)
