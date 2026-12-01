import styled, { css } from 'styled-components'
import './product-main-details.css' // the padding under a media query (the literal guard keeps breakpoints out of the templates)

export const Container = styled.div.attrs({ className: 'od-product-main-details' })`
  block-size: 100%;
  overflow-x: hidden;

  > h1 {
    font-size: var(--od-type-title-size);
    font-weight: var(--od-font-weight-bold);
    margin: 0;
  }

  ${({ maxLimit }) => maxLimit && css`
    max-inline-size: calc(50 * var(--od-x-space-2-5));
  `}

  /* from 1000px it takes a 20px padding (product-main-details.css) */
`
export const TabsConatiner = styled.div`
  inline-size: 100%;
  margin: calc(2 * var(--od-x-space-2-5)) 0;
  border-bottom: var(--od-x-hairline) solid var(--od-border);
`
export const Tab = styled.div`
  appearance: none;
  background: none;
  border: 0;
  font-family: inherit;
  text-align: inherit;
  user-select: none;
  padding: var(--od-x-space-2-5) 0;
  cursor: pointer;
  color: ${props => props.theme.colors?.headingColor};
  font-size: var(--od-type-control-size);
  white-space: nowrap;
  ${props => props.theme?.rtl
? css`
    margin-left: calc(3 * var(--od-x-space-2-5));
  `
: css`
    margin-right: calc(3 * var(--od-x-space-2-5));
  `}

  ${({ active }) => active && css`
    border-bottom-width: var(--od-x-space-half);
    border-bottom-style: solid; /* no colour: it is the text colour, as it was */
    font-weight: var(--od-font-weight-medium);
  `}

  ${({ active }) => !active && css`
    color: var(--od-x-text-subtle);
  `}

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid ${props => props.theme?.ordering?.semantic?.action?.focus ?? props.theme.colors.primary};
    outline-offset: var(--od-focus-ring-offset);
    border-radius: ${props => props.theme?.ordering?.radius?.control ?? 'var(--od-radius-control)'};
  }

  @media (pointer: coarse) {
    min-height: ${props => props.theme?.ordering?.component?.density?.touchTargetMinimum ?? 'var(--od-touch-target-minimum)'};
    min-width: ${props => props.theme?.ordering?.component?.density?.touchTargetMinimum ?? 'var(--od-touch-target-minimum)'};
  }
`
