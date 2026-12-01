import styled from 'styled-components'

// Every value is a --od-* / --od-x-* token (the literal guard fails on anything else); logical properties, so RTL follows.
export const ZoneDropdownDetailsContainer = styled.div`
  display: grid;
  gap: var(--od-space-4);
  align-content: start;
  inline-size: 100%;
  padding: var(--od-space-4);
  box-sizing: border-box;

  > button:last-child {
    justify-self: start;
  }
`

export const Header = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-3);

  h1 {
    margin: 0;
    color: var(--od-text);
    font-size: var(--od-type-title-size);
    font-weight: var(--od-font-weight-bold);
  }
`

// The city select is still the shared legacy one: its inner boxes keep no side padding inside the Product field
export const CitySelectorWrapper = styled.div`
  .select > div:first-child > div:first-child div {
    padding-inline: 0;
  }
`
