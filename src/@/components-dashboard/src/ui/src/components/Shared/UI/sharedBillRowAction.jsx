import React from 'react'

import { Info } from '../Icon'
import { BillRowInfoButton } from './bill-row-styles'

const BillInfoIcon = props => <Info {...props} data-bill-row-slot='info-icon' />

export const BillRowAction = ({ label, onClick, variant, Wrapper }) => (
  <Wrapper
    as='span'
    className='od-ui od-bill-row-action-wrapper'
    data-bill-row-slot='action-wrapper'
    data-icon-variant={variant}
  >
    <BillRowInfoButton icon={BillInfoIcon} label={label} onClick={onClick} />
  </Wrapper>
)
