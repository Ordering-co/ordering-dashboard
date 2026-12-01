import styled, { css } from 'styled-components'

export const OpenCartBillContainer = styled.div`
  color: ${props => props.theme.colors.headingColor};
  padding-block: var(--od-space-4) calc(var(--od-space-4) + var(--od-space-1));
  display: flex;
  align-items: center;
  flex-direction: column;
  table {
    inline-size: 100%;
    font-size: var(--od-type-content-size);
    tr td:nth-child(2) {
      text-align: right;
      ${props => props.theme?.rtl && css`
        text-align: left;
      `}
    }
  }

  table.total {
    border-top: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};
    margin-top: var(--od-space-4);
    tr {
      font-size: var(--od-type-content-size);
      td {
        font-weight: var(--od-font-weight-bold);
        padding-top: var(--od-x-space-2-5);
      }
    }
  }
  table.payments {
    margin-top: var(--od-space-4);
    thead {
      th {
        font-weight: var(--od-font-weight-semibold);
        font-size: var(--od-type-section-title-size);
        padding-bottom: var(--od-space-1);
      }
    }
  }
  table.comments {
    margin-top: calc(var(--od-space-4) + var(--od-space-1));
    align-items: center;
  }
`
