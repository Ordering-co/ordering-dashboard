import styled from 'styled-components'

export const TranslationTableContainer = styled.div``

export const TranslationTable = styled.table`
  inline-size: 100%;
  min-inline-size: calc(var(--od-x-control-height) * 25);
  overflow: auto;
`

export const TableHeader = styled.thead`
  border-bottom-width: var(--od-x-hairline);
  border-bottom-style: solid;
  border-bottom-color: var(--od-border-strong);
  th {
    padding: var(--od-x-space-2-5) 0;
    font-size: var(--od-type-secondary-size);
    font-weight: var(--od-font-weight-bold);
    inline-size: 50%;
    &:first-child {
      padding-inline-end: var(--od-space-4);
    }

    &:last-child {
      padding-inline-start: var(--od-space-5);
    }
  }
`

export const TableBody = styled.tbody`
  border-bottom-width: var(--od-x-hairline);
  border-bottom-style: solid;
  border-bottom-color: var(--od-border);
  td {
    padding: var(--od-x-space-1-5) 0;
    font-size: var(--od-type-content-size);
    inline-size: 50%;

    &.skeleton-cell {
      padding-inline: var(--od-space-4);
    }

    &:first-child {
      padding-inline-end: var(--od-space-4);
      > input {
        border: none;
        padding: var(--od-x-space-2-5) 0;
      }
    }

    > input {
      border: none;
      inline-size: 100%;
      padding: var(--od-x-space-2-5) 0;
      outline: none;
      padding-inline-start: var(--od-space-5);
      border-inline-start-width: var(--od-x-hairline);
      border-inline-start-style: solid;
      border-inline-start-color: var(--od-border);
    }
  }
`

export const TransBottomContainer = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  row-gap: var(--od-x-space-2-5);
  margin: var(--od-space-4) 0 var(--od-space-6);
`
