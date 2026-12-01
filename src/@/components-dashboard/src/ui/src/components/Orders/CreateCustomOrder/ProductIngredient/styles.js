import styled from 'styled-components'

// redesign tokens only (--od-* / --od-x-*), no theme.colors.* and no literal lengths. The row stays a native
// <button aria-pressed>; its box is the Shared/Icon Square / SquareCheck, outlined in the control border and in the action
// color once chosen (grey when the product is sold out).

export const Container = styled.div`
  display: flex;
  align-items: center;
  box-sizing: border-box;
  inline-size: 100%;
  min-block-size: var(--od-x-target-coarse);
  padding-block: var(--od-x-space-2-5);
  padding-inline: 0;
  border: 0;
  border-radius: var(--od-radius-control);
  background: transparent;
  color: var(--od-text);
  font: inherit;
  text-align: start;
  cursor: pointer;

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-x-focus-inset);
  }

  span {
    display: flex;
    font-size: var(--od-type-content-size);
    color: var(--od-text);
  }

  span:nth-child(1) {
    margin-inline-end: var(--od-x-space-2-5);

    svg {
      inline-size: var(--od-x-icon-md);
      block-size: var(--od-x-icon-md);
      color: ${props => props.isSoldOut ? 'var(--od-x-text-subtle)' : 'var(--od-x-control-border)'};
    }
  }

  &[aria-pressed='true'] span:nth-child(1) svg {
    color: var(--od-x-tenant-action, var(--od-action));
  }
`
