import styled from 'styled-components'

// redesign tokens only (--od-* / --od-x-*), no theme.colors.* and no literal lengths. The row keeps its native
// <button aria-pressed> for the name; the box is the Shared/Icon Square / SquareCheck (several choices) or a ring with a dot
// drawn here (one choice, there is no circle in Shared/Icon). The steppers and the half / whole buttons are Product IconButtons.
// Breakpoints would read as literals in a .js file, so the right group stacks or wraps by itself (flex-wrap) instead of by media query.

const ACTION = 'var(--od-x-tenant-action, var(--od-action))'

export const Container = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  padding-block: var(--od-x-space-2-5);

  -webkit-touch-callout: none;
    -webkit-user-select: none;
     -khtml-user-select: none;
       -moz-user-select: none;
        -ms-user-select: none;
            user-select: none;
`

export const IconControl = styled.span`
  display: flex;
  flex: none;
  margin-inline-end: var(--od-x-space-1-5);

  svg {
    inline-size: var(--od-x-icon-md);
    block-size: var(--od-x-icon-md);
    color: var(--od-x-control-border);
  }

  &[data-selected] svg {
    color: ${ACTION};
  }

  /* One choice: a ring that gets a dot when chosen, as the Product radio does. */
  .pf-radio {
    display: grid;
    place-items: center;
    box-sizing: border-box;
    inline-size: var(--od-x-icon-md);
    block-size: var(--od-x-icon-md);
    border: var(--od-x-hairline) solid var(--od-x-control-border);
    border-radius: var(--od-radius-round);
  }

  &[data-selected] .pf-radio {
    border-color: ${ACTION};
  }

  &[data-selected] .pf-radio::after {
    content: '';
    inline-size: var(--od-x-dot-lg);
    block-size: var(--od-x-dot-lg);
    border-radius: var(--od-radius-round);
    background: ${ACTION};
  }
`

export const Text = styled.span`
  flex: 1 1 auto;
  min-inline-size: 0;
  display: flex;
  margin-block: 0;
  margin-inline: var(--od-space-2);
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--od-text);
  font-weight: var(--od-font-weight-regular);

  span.name {
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--od-text);
    font-size: var(--od-type-content-size);
  }

  /* The «maximum options» note under the group. */
  span:not(.name) {
    margin-inline-start: var(--od-space-3);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--od-text-muted);
    font-size: var(--od-type-secondary-size);
    font-weight: var(--od-font-weight-medium);
  }

  ${({ noMargin }) => noMargin && `
    span {
      margin: 0;
    }
  `}
`

export const SubOptionThumbnail = styled.span`
  display: inline-block;
  flex: none;
  inline-size: var(--od-x-control-height-lg);
  block-size: var(--od-x-control-height-lg);
  border-radius: var(--od-radius-component);
  background-image: url(${({ src }) => src});
  background-repeat: no-repeat;
  background-size: cover;
  background-position: center;
`

export const QuantityControl = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-3); /* 44px hit areas of neighbouring IconButtons must not overlap on a phone */
  margin-inline: var(--od-space-1);
  color: var(--od-text);
  font-size: var(--od-type-control-value-size);
  font-weight: var(--od-font-weight-regular);

  .pf-qty {
    min-inline-size: var(--od-x-icon-lg);
    text-align: center;
  }
`

export const PositionControl = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-3); /* 44px hit areas of neighbouring IconButtons must not overlap on a phone */
  margin-inline: var(--od-space-1);
`

/* The half and whole circle of the position buttons: a ring with the half, or all, filled. The chosen one takes the action color. */
export const PositionGlyph = styled.span`
  display: block;
  box-sizing: border-box;
  border: var(--od-x-hairline) solid currentColor;
  border-radius: var(--od-radius-round);
  color: var(--od-x-text-subtle);

  &[data-half='whole'] {
    background: currentColor;
  }

  &[data-half='left'] {
    background: linear-gradient(to right, currentColor 50%, transparent 50%);
  }

  &[data-half='right'] {
    background: linear-gradient(to left, currentColor 50%, transparent 50%);
  }

  button[aria-pressed='true'] & {
    color: ${ACTION};
  }
`

export const SuboptionPrice = styled.div`
  display: flex;
  min-inline-size: calc(var(--od-x-control-height) * 2);
  margin-inline-start: var(--od-x-space-1-5);
  white-space: nowrap;
  color: var(--od-text-muted);
  font-size: var(--od-type-control-value-size);
  font-weight: var(--od-font-weight-regular);
`

export const LeftOptionContainer = styled.div`
  display: flex;
  align-items: center;
  inline-size: 70%;
  min-inline-size: 0;
  min-block-size: var(--od-x-target-coarse);
  padding: 0;
  border: 0;
  border-radius: var(--od-radius-control);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-x-focus-inset);
  }
`

export const RightOptionContainer = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--od-space-3);
  inline-size: auto;
  min-inline-size: 0;
`
