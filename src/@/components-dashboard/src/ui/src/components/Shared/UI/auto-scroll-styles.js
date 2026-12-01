import styled from 'styled-components'

import { IconButton } from '../Product/Button'
import { entitySelectorStyle } from './entity-selector-theme'
import './auto-scroll.css'

export const AutoscrollContainer = styled.span.attrs(props => ({
  className: 'od-ui od-auto-scroll',
  dir: props.dir ?? (props.theme?.rtl ? 'rtl' : 'ltr'),
  'data-slot': 'auto-scroll',
  'data-scroll-target': 'ancestor-scrollport',
  'data-modal': props.modal ? '' : undefined,
  'data-special': props.special ? '' : undefined,
  'data-inner-scroll': props.innerScroll ? '' : undefined
}))`
  ${props => entitySelectorStyle(props.theme)}
`

export const AutoScrollArrow = styled(IconButton).attrs(({ children, 'aria-label': label }) => ({
  // AutoScroll supplies a Shared/Icon element and a translated aria-label.
  icon: children.type,
  label,
  className: 'od-ui od-icon-button od-auto-scroll-arrow'
}))`
  ${props => entitySelectorStyle(props.theme)}
`
