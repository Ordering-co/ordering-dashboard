import styled, { css } from 'styled-components'
import { PHONE_UP } from '../../../../../utils/breakpoints'

export const Option = styled.div`
  display: flex;
  align-items: center;
  padding: var(--od-x-space-1-5) var(--od-x-space-2-5);

  svg {
    margin-inline-end: var(--od-x-space-1-5);
  }

  ${({ isDateOption }) => isDateOption && css`
    max-width: calc(100vw - var(--od-space-7) - var(--od-space-3));
    overflow: auto;
    > div:first-child {
      margin-inline-end: var(--od-x-space-2-5);
    }
  `}
`

export const PlaceholderTitle = styled(Option)`
  padding: var(--od-x-space-2-5);
`

export const DateContainer = styled.div`
  display: flex;
  align-items: center;
  padding: var(--od-x-space-1-5) 0;

  input {
    border-radius: var(--od-radius-component);
    inline-size: calc(var(--od-space-5) * 6);
    outline: none;
    padding: var(--od-x-space-half) var(--od-x-space-2-5);
    border: var(--od-x-hairline) solid var(--od-border);

    &:focus-visible {
      outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
      outline-offset: var(--od-focus-ring-offset);
    }
  }

  span {
    margin-inline-end: var(--od-x-space-2-5);
  }

  @media ${PHONE_UP} {
    padding: 0;
  }
`
