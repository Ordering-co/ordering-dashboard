import styled from 'styled-components'

export const ApiKeysListContainer = styled.div`
  inline-size: 100%;
  padding: var(--od-space-4);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--od-space-4);
`

export const Header = styled.div`
  inline-size: 100%;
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

export const ApiKeysListTable = styled.table`
  inline-size: 100%;

  thead {
    border-bottom-width: var(--od-stroke);
    border-bottom-style: solid;
    border-bottom-color: var(--od-border);
    th,
    td {
      padding: var(--od-space-2) 0;
      text-align: start;
    }
  }

  th,
  td {
    font-size: var(--od-type-content-size);
    word-break: break-all;

    &:last-child {
      inline-size: 1%;
      white-space: nowrap;
    }
  }

  tbody {
    border-bottom-width: var(--od-stroke);
    border-bottom-style: solid;
    border-bottom-color: var(--od-border);
    td {
      padding-block: var(--od-space-2);
    }
  }
`

export const RowActions = styled.div`
  display: flex;
  justify-content: flex-end;
  padding-inline: var(--od-space-4);
`

// Owner decision 25 B: the ending of a key and its Show and Copy, on one line that wraps on a phone
export const KeyCell = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--od-space-2);

  .odc-api-key-value {
    flex: 1 1 auto;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .odc-api-key-actions {
    display: inline-flex;
    gap: var(--od-space-2);
  }
`
