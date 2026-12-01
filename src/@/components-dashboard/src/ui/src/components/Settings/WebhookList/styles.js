import styled from 'styled-components'

export const WebhookListContainer = styled.div`
  inline-size: 100%;
  padding: var(--od-space-4);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: var(--od-space-4);
`

export const Header = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;

  &[data-embedded] {
    justify-content: flex-end;
  }

  h1 {
    font-size: var(--od-type-title-size);
    font-weight: var(--od-font-weight-bold);
    margin: 0;
  }
`

// The table is wider than a phone and the hub clips what overflows its column: the table scrolls here instead, so the Time
// column and the row menu stay reachable. The region is focusable so the keyboard can scroll it too.
export const TableScroller = styled.div`
  max-inline-size: 100%;
  overflow-x: auto;

  &:focus-visible {
    outline-width: var(--od-focus-ring-width);
    outline-style: solid;
    outline-color: var(--od-focus);
    outline-offset: var(--od-focus-ring-offset);
  }
`

export const WebhookListTable = styled.table`
  inline-size: 100%;
  min-inline-size: var(--od-x-dialog-md);
  table-layout: fixed;

  thead {
    border-bottom-width: var(--od-stroke);
    border-bottom-style: solid;
    border-bottom-color: var(--od-border);
    th {
      padding-block: var(--od-space-2);
      text-align: start;
    }
  }

  th,
  td {
    font-size: var(--od-type-content-size);

    &:not(:last-child) > div {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    &:not(:first-child):not(:last-child) {
      padding-inline: var(--od-space-4);
    }

    &:first-child {
      inline-size: 40%;
      box-sizing: border-box;
      padding-inline-end: var(--od-space-4);
    }
    &:nth-child(2) {
      inline-size: 24%;
    }
    &:nth-child(3) {
      inline-size: 26%;
    }
    &:last-child {
      padding-inline-start: var(--od-space-4);
    }
  }

  tbody {
    border-bottom-width: var(--od-stroke);
    border-bottom-style: solid;
    border-bottom-color: var(--od-border);
    td {
      padding-block: var(--od-space-2);
      &:not(:first-child) > div {
        min-block-size: var(--od-x-control-height-lg);
        display: flex;
        align-items: center;
        border-inline-start-width: var(--od-stroke);
        border-inline-start-style: solid;
        border-inline-start-color: var(--od-border);
        padding-inline-start: var(--od-space-4);
      }
      &:last-child > div {
        justify-content: flex-end;
      }
    }
  }
`

export const RowActions = styled.div`
  position: relative;
`

export const SelectorWrapper = styled.div`
  inline-size: 100%;
`

export const PagesBottomContainer = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  row-gap: var(--od-space-2);
`
