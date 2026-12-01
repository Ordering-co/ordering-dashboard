import styled, { css } from 'styled-components'

export const BusinessProductListTable = styled.table`
  inline-size: calc(100% - var(--od-x-space-2-5));
  min-inline-size: calc(90 * var(--od-x-space-2-5));
  color: ${props => props.theme.colors?.headingColor};
  transition: all calc(var(--od-duration-base) + var(--od-duration-fast));

  th {
    font-size: var(--od-type-secondary-size);
    font-weight: var(--od-font-weight-bold);
  }

  td, th {
    padding: calc(1.5 * var(--od-x-space-2-5));
    &:first-child {
      padding-left: 0;
      padding-right: 0;
    }
  }

  th.more {
    inline-size: calc(5 * var(--od-x-space-2-5));
  }

  th.price {
    max-inline-size: calc(10 * var(--od-x-space-2-5));
  }

  th.regular-price {
    white-space: nowrap;
  }

  th.description {
    inline-size: 35%;
  }

  th.fee_fixed,
  th.fee_percentage {
    white-space: nowrap;
  }

  th.id,
  td.id {
    inline-size: 10%;
  }

  thead {
    border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};
    tr {
      th {
        ${({ noFixedHeader }) => !noFixedHeader && css`
          position: sticky;
          inset-block-start: 0;
          z-index: var(--od-x-layer-sticky);
        `}
        background: ${props => props.theme.colors?.backgroundPage || 'var(--od-bg)'};
      }
    }
  }
`
