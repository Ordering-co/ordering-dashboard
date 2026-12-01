import styled, { css } from 'styled-components'

// redesign tokens only (--od-* / --od-x-*), no theme.colors.* and no px. A saved card is one native pressed
// button (a radio mark, the brand image, the number) next to a Product IconButton that removes it; "Add new card" is a Product
// link button inside AddNewCard.
export const OptionStripeContainer = styled.div`
  display: flex;
  flex-direction: column;
`

export const WarningMessage = styled.p`
  color: var(--od-danger-functional);
  font-size: var(--od-type-content-size);
  padding-inline-start: var(--od-x-space-2-5);
  font-weight: var(--od-font-weight-bold);
`

export const CardItem = styled.div`
  inline-size: 100%;
  display: flex;
  justify-content: space-between;
  padding-block: var(--od-x-space-2-5);
  border-block-end: var(--od-x-hairline) solid var(--od-border);
  ${({ isCursor }) => isCursor && css`
    cursor: pointer;

    &:hover {
      background-color: var(--od-x-hover);
    }
  `}

  ${({ invalid }) => invalid && css`
    opacity: 0.7;
  `}
`

export const CardItemContent = styled.button.attrs({ type: 'button' })`
  display: flex;
  align-items: center;
  flex: 1;
  min-block-size: var(--od-touch-target-minimum);
  padding: 0;
  border: 0;
  background: transparent;
  text-align: start;
  font: inherit;
  color: inherit;
  cursor: pointer;

  &:disabled {
    cursor: default;
  }

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-x-focus-inset);
  }

  /* The radio mark: an empty ring, with a dot inside while the card is the chosen one. */
  .checks {
    display: inline-grid;
    place-items: center;
    flex: none;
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

  > span.brand {
    display: flex;
    align-items: center;
    margin-inline: var(--od-x-space-1-5) var(--od-space-3);

    img {
      inline-size: var(--od-x-icon-lg);
      block-size: var(--od-x-icon-md);
    }
  }

  span {
    font-size: var(--od-type-content-size);
    color: var(--od-text);
  }
  span.missing-zipcode {
    margin-inline-start: var(--od-space-4);
    color: var(--od-danger-functional);
  }
`

export const CardItemActions = styled.div`
  display: flex;
  align-items: center;

  > span {
    font-weight: var(--od-font-weight-semibold);
    font-size: var(--od-type-secondary-size);
    color: var(--od-text);
    margin-inline-end: var(--od-space-4);
  }
`

export const BlockLoading = styled.div`
  inline-size: 100%;
  margin-block-end: var(--od-x-space-2-5);
`

export const AddNewCard = styled.div`
  display: flex;
  align-items: center;
`

export const CardItemActionsWrapper = styled.div`
  position: relative;
  display: flex;
  align-items: center;
`
