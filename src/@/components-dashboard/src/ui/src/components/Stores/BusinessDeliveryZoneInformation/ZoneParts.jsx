import React from 'react'
import { Button } from '../../Shared/Product'
import './zone-sections.css'

// The small pieces of the zone form that have no logic of their own: the chip that says where a value of a shared zone comes from,
// and the line that lets the store take a value over or give it back to the zone. They have no text of
// their own: the form passes every string already translated.

/** «Inherited» / «Only this store»: where the value of a shared zone that is on screen comes from. */
export const ZoneChip = ({ inherited, children }) => (
  <span className='odc-bdzi-chip' data-source={inherited ? 'zone' : 'store'}>{children}</span>
)

/**
 * The line under a field of a shared zone: where the value comes from (the chip) and the way to change it: «Customize» while it
 * follows the zone, «Use the zone's (X)» while it is the store's own.
 */
export const OverrideLine = ({ inherited, chipLabel, customizeLabel, useZoneLabel, onCustomize, onUseZone }) => (
  <div className='odc-bdzi-override'>
    <ZoneChip inherited={inherited}>{chipLabel}</ZoneChip>
    <Button variant='link' size='sm' onClick={inherited ? onCustomize : onUseZone}>
      {inherited ? customizeLabel : useZoneLabel}
    </Button>
  </div>
)
