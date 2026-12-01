import styled, { css } from 'styled-components'

import { entitySelectorStyle } from './entity-selector-theme'
import './city-selector.css'

export const Option = styled.div.attrs({
  className: 'od-ui od-city-selector-option',
  'data-slot': 'city-selector-option'
})`
  ${props => entitySelectorStyle(props.theme)}
  ${({ isDefault }) => isDefault
? css`
    padding: var(--od-space-1) var(--od-space-4);
  `
: css`
    padding: var(--od-x-space-2-5);
  `}

  ${({ noPadding }) => noPadding && css`
    padding: 0px;
  `}

  svg {
    ${props => props.theme?.rtl ? css`margin-left: var(--od-space-1);` : css`margin-right: var(--od-space-1);`}
  }
`

export const PlaceholderTitle = styled(Option).attrs({
  className: 'od-ui od-city-selector-option od-city-selector-placeholder',
  'data-slot': 'city-selector-placeholder'
})`
  ${({ isDefault }) => isDefault
? css`
    padding: var(--od-space-1) var(--od-space-4);
    `
: css`
    padding: var(--od-x-space-2-5);
    margin-right: 0px;
    margin-left: 0px;
  `}
`

export const LoadingContainer = styled.div.attrs({
  className: 'od-ui od-city-selector-loading',
  'data-slot': 'city-selector-loading'
})`
  ${props => entitySelectorStyle(props.theme)}
`
