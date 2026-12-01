import styled from 'styled-components'

// redesign stores: the body of the place-group sheet and the rows of the places / place groups lists (BusinessPlaceGroupList
// reuses the rows). Values come from --od-* and --od-x-* only, logical properties only (RTL needs nothing more). In a .js the literal guard
// reads `width: 100%` and `inset: <n>` as numeric inline styles, so sizes use `inline-size` / `block-size`.

export const Body = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-5);
  min-inline-size: 0;
  color: var(--od-text);
  font-family: var(--od-font-sans);
`

export const Options = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-3);
  min-inline-size: 0;
`

/* Border and outline are written as longhands: the brand guard reads only `<px> solid var(--od-*)` shorthands as governed, and these widths are tokens */
export const RowsHead = styled.div`
  display: flex;
  align-items: center;
  min-block-size: var(--od-x-target-coarse);
  padding-inline: var(--od-space-2);
  border-block-end-width: var(--od-x-hairline);
  border-block-end-style: solid;
  border-block-end-color: var(--od-border-strong);
  font-size: var(--od-type-control-size);
  font-weight: var(--od-font-weight-bold);
`

export const Rows = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`

export const Row = styled.li`
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--od-space-3);
  min-block-size: var(--od-x-target-coarse);
  padding-inline: var(--od-space-2);
  border-block-end-width: var(--od-x-hairline);
  border-block-end-style: solid;
  border-block-end-color: var(--od-border);

  &:hover {
    background: var(--od-x-hover);
  }

  /* The open row: the fill backs up aria-current, never colour alone */
  &[aria-current='true'] {
    background: var(--od-x-selected);
    font-weight: var(--od-font-weight-semibold);
  }
`

/* Above the click area of the name (below), so the checkbox stays its own control */
export const RowCheck = styled.span`
  position: relative;
  z-index: var(--od-x-layer-raised);
  display: flex;
  flex: none;
`

/* The name: a native button whose ::after covers the row, so a click anywhere on it opens the record */
export const RowOpen = styled.button`
  display: flex;
  flex: 1 1 0;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-2);
  min-inline-size: 0;
  min-block-size: var(--od-x-target-coarse);
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font-family: var(--od-font-sans);
  font-size: var(--od-type-control-size);
  font-weight: inherit;
  text-align: start;
  cursor: pointer;

  &::after {
    content: '';
    position: absolute;
    inset: 0;
  }

  /* Inside a row the ring is inset so the list never clips it */
  &:focus-visible {
    outline-width: var(--od-focus-ring-width);
    outline-style: solid;
    outline-color: var(--od-focus-ring-color);
    outline-offset: var(--od-x-focus-inset);
  }

  svg {
    flex: none;
    color: var(--od-text-muted);
  }
`

export const RowName = styled.span`
  min-inline-size: 0;
  overflow-wrap: anywhere;
`
