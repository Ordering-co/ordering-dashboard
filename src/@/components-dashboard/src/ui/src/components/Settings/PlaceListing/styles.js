import styled from 'styled-components'

// every value is a --od-* / --od-x-* token (the literal guard fails on anything else); logical properties, so RTL
// follows. The tabs, buttons, search, table, switch and menu are Product pieces; this file only places them.
export const PlaceListContainer = styled.div`
  display: grid;
  gap: var(--od-space-4);
  align-content: start;
  flex: 1;
  min-inline-size: 0;
  padding-inline: var(--od-space-4);
  box-sizing: border-box;
  max-block-size: 100vh;
  overflow: auto;
`

export const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--od-space-3);
`

export const HeaderLeft = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-2);

  h1 {
    margin: 0;
    color: var(--od-text);
    font-size: var(--od-type-title-size);
    font-weight: var(--od-font-weight-bold);
    line-height: var(--od-x-leading-title);
  }
`

export const HeaderRight = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--od-space-3);

  .odc-search {
    flex: 1 1 var(--od-x-search-min);
    min-inline-size: 0;
    max-inline-size: var(--od-x-search);
  }
`

export const CitiesListContainer = styled.div`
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
