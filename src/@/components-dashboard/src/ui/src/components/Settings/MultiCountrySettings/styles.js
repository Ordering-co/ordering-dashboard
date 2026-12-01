import styled from 'styled-components'

// Every value is a --od-* / --od-x-* token (the literal guard fails on anything else); logical properties, so RTL follows.
export const SitesListContainer = styled.div`
  box-sizing: border-box;
  inline-size: 100%;
  overflow-x: hidden;

  h1 {
    margin: 0;
    color: var(--od-text);
    font-weight: var(--od-font-weight-bold);
    font-size: var(--od-type-title-size);
  }
`

export const SitesWrapper = styled.div`
  margin-block-start: var(--od-space-5);
  border-width: var(--od-x-hairline);
  border-style: solid;
  border-color: var(--od-border);
  border-radius: var(--od-radius-component);
  overflow: hidden;
`

export const SiteItem = styled.button.attrs({ type: 'button' })`
  background: none;
  border: none;
  border-block-end-width: var(--od-x-hairline);
  border-block-end-style: solid;
  border-block-end-color: var(--od-border);
  text-align: start;
  font-family: inherit;
  font-size: inherit;
  /* A div in a column fills its container and a button shrinks to its content, so the width is pinned. */
  inline-size: 100%;
  cursor: pointer;
  padding: var(--od-x-space-2-5) var(--od-space-4);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-2);
  color: var(--od-x-text-subtle);

  &:last-child {
    border-block-end: none;
  }

  &:hover:not(:disabled) {
    background-color: var(--od-x-hover);
  }

  &:focus-visible {
    outline-width: var(--od-focus-ring-width);
    outline-style: solid;
    outline-color: var(--od-focus-ring-color);
    outline-offset: calc(var(--od-focus-ring-width) * -1);
  }

  @media (pointer: coarse) {
    min-block-size: var(--od-x-target-coarse);
  }

  span {
    font-size: var(--od-type-content-size);
  }

  svg {
    flex: none;
    inline-size: var(--od-x-icon);
    block-size: var(--od-x-icon);
  }

  ${({ active }) => active && `
    color: var(--od-text);
    background-color: var(--od-x-selected);
  `}

  &:disabled {
    cursor: not-allowed;
    background-color: var(--od-surface-subtle);
  }
`

// n.1 (D-56 a): inside the hub, the country form and its save bar in one column of the panel's full width
export const HubFormColumn = styled.div`
  min-inline-size: 0;
  display: flex;
  flex-direction: column;
`
