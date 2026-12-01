import styled, { css } from 'styled-components'
import { PHONE_UP, minWidth } from '../../../../../../utils/breakpoints'

// redesign tokens only (--od-* / --od-x-*), no theme.colors.* and no px. A payment method is one native pressed
// button (a Shared/Icon glyph over its name); the chosen one wears the action color. The provider marks are gone: the name
// under the glyph says which method it is.
export const PaymentMethodsContainer = styled.div`
  inline-size: 100%;
  display: flex;
  flex-direction: column;
  margin-block-start: var(--od-space-5);
`

export const PaymentMethodsList = styled.div`
  display: flex;
  flex-wrap: wrap;
  inline-size: 100%;
  box-sizing: border-box;
`

export const Container = styled.div`
  margin: 0 auto;
`

export const PayCard = styled.div`
  inline-size: calc(50% - var(--od-space-6));
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  margin: var(--od-space-4);
  text-align: center;
  min-block-size: var(--od-touch-target-minimum);
  padding: 0;
  border: 0;
  background: transparent;
  font: inherit;
  color: inherit;

  ${props => props.isDisabled && css`
    pointer-events: none;
  `}

  &:disabled {
    cursor: not-allowed;
  }

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }

  > span.brand {
    max-inline-size: calc(var(--od-space-8) + var(--od-space-5));
    inline-size: 100%;
    border: var(--od-x-hairline) solid var(--od-border);
    border-radius: var(--od-radius-component);
    padding: var(--od-space-4);
    display: flex;
    align-items: center;
    justify-content: center;
    margin-block-end: var(--od-space-3);
    box-sizing: border-box;
    color: var(--od-text-muted);

    > svg {
      inline-size: var(--od-x-icon-lg);
      block-size: var(--od-x-icon-lg);
    }
  }

  span.name {
    margin: 0;
    font-size: var(--od-type-control-size);
    text-align: center;
    color: var(--od-text-muted);
    white-space: nowrap;
  }

  @media ${minWidth(351)} {
    inline-size: calc(33% - var(--od-space-6));
  }

  @media ${minWidth(513)} {
    inline-size: calc(25% - var(--od-space-6));
  }

  @media ${PHONE_UP} {
    inline-size: calc(25% - var(--od-space-6));
  }

  @media ${minWidth(1200)} {
    inline-size: calc(20% - var(--od-space-6));
  }

  &.active {
    > span.brand {
      border-color: var(--od-action);
      color: var(--od-action-content);
    }
    span.name {
      color: var(--od-text);
    }
  }
`

export const PayCardSelected = styled.div`
  padding-block: var(--od-space-6) 0;
`

export const CardItemContent = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--od-x-space-2-5);
  inline-size: 100%;
  font-weight: var(--od-font-weight-bold);

  span {
    display: flex;
  }

  /* The radio mark of the chosen card: a ring with a dot inside. */
  .checks {
    flex: none;
    align-items: center;
    justify-content: center;
    inline-size: var(--od-x-icon-md);
    block-size: var(--od-x-icon-md);
    border: var(--od-x-hairline) solid var(--od-x-control-border);
    border-radius: 50%;
  }

  .checks[data-active] {
    border-color: var(--od-action);
  }

  .checks[data-active]::after {
    content: '';
    inline-size: var(--od-x-dot-lg);
    block-size: var(--od-x-dot-lg);
    border-radius: 50%;
    background: var(--od-action);
  }

  img {
    inline-size: var(--od-x-icon-lg);
    block-size: var(--od-x-icon-md);
  }
`
