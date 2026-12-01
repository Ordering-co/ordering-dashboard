import React from 'react'

import { useLanguage } from '../../../../../index'
import { foreignText } from './helpers'

// the note of a record that belongs to the shared menu of ANOTHER brand: read only here (its key is set from that brand).
export const ForeignNote = ({ entry, storeName }) => {
  const [, t] = useLanguage()
  return <span className='odc-brand-im-subtle'>{foreignText(t, entry, storeName)}</span>
}
