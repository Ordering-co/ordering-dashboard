import styled from 'styled-components'

export const OrderBillContainer = styled.div`
  color: var(--od-text);
  padding-block: var(--od-space-4) var(--od-space-5);
  display: flex;
  align-items: center;
  flex-direction: column;
  min-width: 0;

  table {
    inline-size: 100%;
    font-size: var(--od-type-content-size);
    table-layout: fixed;

    th,
    td {
      min-width: 0;
      vertical-align: top;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    th:first-child,
    td:first-child {
      padding-inline-end: var(--od-space-3);
    }

    tr td:nth-child(2) {
      text-align: end;
    }
  }

  table.total {
    border-top: var(--od-stroke) solid var(--od-border);
    margin-top: var(--od-space-4);
    tr {
      font-size: var(--od-type-section-title-size);
      td {
        font-weight: bold;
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
        padding-bottom: var(--od-x-space-1-5);
      }
    }
  }
  table.comments {
    margin-top: var(--od-space-5);
    align-items: center;

    .comment-heading {
      color: var(--od-text);
      font-weight: var(--od-font-weight-semibold);
    }
  }
  table.spot_number,
  table.vehicle {
    margin-top: var(--od-space-5);
  }
  table.delivery_option {
    margin-top: var(--od-space-4);
    thead {
      th {
        font-weight: var(--od-font-weight-semibold);
        font-size: var(--od-type-section-title-size);
        padding-bottom: var(--od-x-space-1-5);
      }
    }
  }
`
export const RefundButtonWrapper = styled.div`
  inline-size: 100%;
  padding-block: var(--od-space-5);
`

export const RefundAmountWrapper = styled.div`
  inline-size: 100%;
`

export const Option = styled.div`
  color: var(--od-text);
  font-size: var(--od-type-control-value-size);
  min-width: 0;
  overflow-wrap: anywhere;
`
export const SelectWrapper = styled.div`
  display: flex;
  flex-direction: column;
  margin-block-end: var(--od-space-4);

  > span {
    font-size: var(--od-type-control-size);
    margin-block-end: var(--od-x-space-1-5);
  }
  .select {
    inline-size: 100%;
    background: var(--od-surface-subtle);

    > div:first-child {
      padding-block: var(--od-space-1);
    }
  }
`
export const ErrorText = styled.div`
  text-align: center;
  color: var(--od-danger-functional);
  font-size: var(--od-type-content-size);
  overflow-wrap: anywhere;
`

export const RefundItemsPicker = styled.div`
  max-block-size: var(--od-x-popover);
  margin-block-start: var(--od-space-2);
  padding: var(--od-space-3);
  overflow-y: auto;
  border: var(--od-stroke) solid var(--od-border);
  border-radius: var(--od-radius-component);
  background: var(--od-bg);
`

export const RefundProductRow = styled.div`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto auto;
  align-items: center;
  gap: var(--od-space-2);
  min-block-size: var(--od-x-target-coarse);
  padding-block: var(--od-x-space-1-5);
`

export const RefundProductLabel = styled.span`
  min-width: 0;
  font-size: var(--od-type-content-size);
  overflow-wrap: anywhere;
`

export const RefundQuantityField = styled.div`
  inline-size: var(--od-space-8);
`
