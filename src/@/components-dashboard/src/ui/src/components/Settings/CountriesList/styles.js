import styled from 'styled-components'

// every value is a --od-* / --od-x-* token (the literal guard fails on anything else); logical properties, so RTL
// follows. The table, its checkboxes, switch and menu are Product pieces; this file only places them.
export const CountriesContainer = styled.div`
  display: grid;
  gap: var(--od-space-4);
  min-inline-size: 0;

  /* The actions column takes only the room of its controls */
  th:last-child,
  td:last-child {
    inline-size: 1%;
    white-space: nowrap;
  }
`

export const ActionsCell = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-4);
`

export const PagesBottomContainer = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--od-space-3);
`
