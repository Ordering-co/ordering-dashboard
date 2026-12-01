import styled from 'styled-components'

export const TransSpreadContainer = styled.div`
  margin-top: var(--od-x-space-half);
  table {
    th {
      > div {
        font-size: var(--od-type-secondary-size);
        padding: var(--od-space-4) 0 !important;
      }
    }
    td {
      font-size: var(--od-type-content-size);
      padding: var(--od-space-4) 0;
    }
  }
`
