import styled, { css } from 'styled-components'
import { minWidth } from '../../../../../utils/breakpoints'

export const OrdersContainer = styled.div`
  overflow: auto;

  ${({ noScroll }) => noScroll && css`
    overflow: hidden;
  `}

  @media ${minWidth(992)} {
    ${({ isSelectedOrders }) => isSelectedOrders && css`
      max-block-size: calc(var(--vh, 1vh) * 100 - var(--od-x-detail-offset));
    `}
  }

  @media ${minWidth(1200)} {
    ${({ isSelectedOrders }) => isSelectedOrders && css`
      max-block-size: calc(var(--vh, 1vh) * 100 - var(--od-x-detail-offset));
    `}
  }
`

export const Table = styled.table`
  inline-size: calc(100% - var(--od-x-space-2-5));
  min-inline-size: var(--od-x-page-content);

  th,
  td {
    padding: var(--od-space-4);
    box-sizing: border-box;
    font-size: var(--od-type-content-size);

    &:first-child {
      padding-left: 0;
      padding-right: 0;
    }
  }

  th {
    padding-top: 0;
  }

  thead {
    tr {
      inline-size: 100%;
      border-bottom: solid var(--od-x-hairline) var(--od-border-strong);
      th {
        color: var(--od-text);
        white-space: nowrap;
        ${({ noFixedHeader }) => !noFixedHeader && css`
          position: sticky;
          inset-block-start: 0;
          z-index: var(--od-x-layer-sticky);
        `}
        background: var(--od-surface);
      }
    }
  }

  p {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cloned {
    text-align: center;
    svg {
      inline-size: var(--od-x-icon-md);
      block-size: var(--od-x-icon-md);
      color: var(--od-success-functional);
    }
  }
  .orderPrice {
    div.info {
      p {
        text-align: end;
      }
    }
  }

  thead th.orderPrice.total {
    text-align: end;
    /* the floating manage-columns button (44px touch target) sits over the end of this header */
    padding-inline-end: calc(var(--od-space-4) + var(--od-x-target-coarse));
  }

  div.info {
    p {
      margin: 0;
      color: var(--od-text-muted);
      font-size: var(--od-type-secondary-size);
    }
    p.date {
      color: var(--od-text);
    }
    p.bold {
      font-size: var(--od-type-content-size);
      font-weight: var(--od-font-weight-semibold);
      color: var(--od-text);
    }
  }
`

export const OrderTbody = styled.tbody`
  tr {
    border-bottom: var(--od-x-hairline) solid var(--od-border);
    cursor: pointer;

    &[data-status="delayed"] {
      background-color: var(--od-danger-soft);
      td {
        border-top: var(--od-x-hairline) solid var(--od-danger-signal) !important;
        border-bottom: var(--od-x-hairline) solid var(--od-danger-signal) !important;
      }
    }
    &[data-status="at_risk"] {
      background-color: var(--od-warning-soft);
      td {
        border-top: var(--od-x-hairline) solid var(--od-warning-signal) !important;
        border-bottom: var(--od-x-hairline) solid var(--od-warning-signal) !important;
      }
    }
    &:hover {
      background-color: var(--od-action-soft);
    }
    &.active {
      background-color: var(--od-action-soft);
      td {
        border-top: var(--od-x-hairline) solid var(--od-action) !important;
        border-bottom: var(--od-x-hairline) solid var(--od-action) !important;
      }
    }
  }
`

export const OrderNumberContainer = styled.div`
  display: flex;
  align-items: center;

  p {
    max-inline-size: var(--od-x-col-status-max);
  }

  border-inline-end: var(--od-x-hairline) solid var(--od-border);
  padding-inline-end: var(--od-space-4);
`

export const CheckBox = styled.button.attrs({ type: 'button' })`
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  padding: 0;
  border: 0;
  background: transparent;
  margin-inline-end: var(--od-x-space-2-5);

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }

  @media (pointer: coarse) {
    min-inline-size: var(--od-x-target-coarse);
    min-block-size: var(--od-x-target-coarse);
  }

  &:disabled {
    cursor: default;
  }

  svg {
    font-size: var(--od-x-icon-lg);
    color: var(--od-x-text-subtle);

    ${({ isChecked }) => isChecked && css`
      color: var(--od-action);
    `}
  }
`

export const BusinessInfo = styled.div`
  display: flex;
  align-items: center;
  p {
    max-inline-size: var(--od-x-cell-person);
  }
  div.info {
    margin-inline-start: var(--od-x-space-2-5);
  }
`

export const CustomerInfo = styled(BusinessInfo)`
  p {
    max-inline-size: var(--od-x-cell-person);
  }
`

export const StatusInfo = styled.div`
  .bold {
    max-inline-size: var(--od-x-pill-value-max);
    font-weight: var(--od-font-weight-semibold);
    margin: 0;
  }
`

export const ChannelInfo = styled.div`
  .bold {
    max-inline-size: var(--od-x-pill-value-max);
    font-weight: var(--od-font-weight-semibold);
    margin: 0;
  }
`

export const EtaInfo = styled.div`
  .bold {
    max-inline-size: var(--od-x-pill-value-max);
    font-weight: var(--od-font-weight-semibold);
    margin: 0;
  }

  .empty {
    margin: 0;
  }
`

export const PodInfo = styled.div`
  .bold {
    max-inline-size: var(--od-x-pill-value-max);
    font-weight: var(--od-font-weight-semibold);
    margin: 0;
  }

  .empty {
    margin: 0;
  }
`

export const DriversInfo = styled.div`
  .select {
    > div:first-child {
      padding-left: 0;
      padding-right: 0;
    }
  }
  > div {
    > div {
      border: none;
      &:first-child {
        .driver-photo {
          inline-size: calc(var(--od-x-avatar-lg) * 1.5);
          block-size: calc(var(--od-x-avatar-lg) * 1.5);
        }
        .driver-info {
          p {
            color: var(--od-text);
            font-size: var(--od-type-control-value-size);
            font-weight: var(--od-font-weight-semibold);
          }
          span {
            display: initial;
          }
        }
      }
    }
  }
  ${({ noClick }) => noClick && css`
    pointer-events: none;
  `}
`

export const WrapperImage = styled.div`
  --image-size: calc(var(--od-x-avatar-lg) * 1.5);
  max-inline-size: var(--image-size);
  max-block-size: var(--image-size);
  block-size: var(--image-size);
  inline-size: var(--image-size);
  box-shadow: var(--od-shadow-1);
  border-radius: var(--od-radius-component);
  position: relative;

  img {
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
    border-radius: var(--od-radius-component);
  }

  svg {
    inline-size: 100%;
    block-size: 100%;
    padding: var(--od-x-space-1-5);
    box-sizing: border-box;
    border-radius: 50%;
  }
`

export const OrderType = styled.div`
  display: flex;
  align-items: center;

  img, svg {
    inline-size: var(--od-x-icon-lg);
    block-size: calc(var(--od-x-icon-lg) * 1.25);
  }

  img {
    border-radius: unset;
    border: none;
  }

  span {
    color: var(--od-text);
    font-size: var(--od-type-content-size);
    margin-inline-start: var(--od-space-1);
  }
`

export const WrapOrderStatusSelector = styled.div`
  > div {
    p {
      font-size: var(--od-type-control-value-size);
    }
    > div:first-child {
      p {
        color: var(--od-text);
        max-inline-size: var(--od-x-cell-person);
      }
    }
  }
`

export const WrapperPagination = styled.div`
  padding-top: var(--od-space-1);
`
export const LogisticStatusDot = styled.span`
  inline-size: var(--od-x-dot);
  block-size: var(--od-x-dot);
  border-radius: 50%;
  display: inline-block;

  margin-inline-start: var(--od-x-space-1-5);

  ${({ status }) => status === 0 && css`
    background-color: var(--od-x-chart-2);
  `}
  ${({ status }) => status === 1 && css`
    background-color: var(--od-warning-signal);
  `}
  ${({ status }) => status === 2 && css`
    background-color: var(--od-action);
  `}
  ${({ status }) => status === 3 && css`
    background-color: var(--od-danger-signal);
  `}
  ${({ status }) => status === 4 && css`
    background-color: var(--od-success-signal);
  `}
`
export const PriorityDot = styled.span`
  inline-size: var(--od-x-dot);
  block-size: var(--od-x-dot);
  border-radius: 50%;
  display: inline-block;

  margin-inline-start: var(--od-x-space-1-5);

  ${({ priority }) => priority === -1 && css`
    background-color: var(--od-border-strong);
  `}
  ${({ priority }) => priority === 0 && css`
    background-color: var(--od-action);
  `}
  ${({ priority }) => priority === 1 && css`
    background-color: var(--od-warning-signal);
  `}
  ${({ priority }) => priority === 2 && css`
    background-color: var(--od-danger-signal);
  `}
`
export const Timestatus = styled.div`
  inline-size: var(--od-space-1);
  block-size: var(--od-x-row-compact-orders);
  border-radius: var(--od-radius-round);
  ${({ timeState }) => timeState === 'in_time' && css`
    background-color: var(--od-success-signal);
  `}
  ${({ timeState }) => timeState === 'at_risk' && css`
    background-color: var(--od-warning-signal);
  `}
  ${({ timeState }) => timeState === 'delayed' && css`
    background-color: var(--od-danger-signal);
  `}
`
export const Timer = styled.div`
  min-inline-size: var(--od-x-col-floor-sla);
  p {
    margin: 0;
    color: var(--od-text-muted);
    font-size: var(--od-type-identifier-size);
    font-family: var(--od-type-identifier-font);
    font-variant-ligatures: var(--od-type-identifier-ligatures);
    direction: ltr;
    unicode-bidi: isolate;
  }

  .bold {
    font-size: var(--od-type-content-size);
    font-weight: var(--od-font-weight-semibold);
    font-family: inherit;
    font-variant-ligatures: normal;
    direction: inherit;
    unicode-bidi: normal;
    color: var(--od-text);
  }

  .in_time {
    color: var(--od-x-timer-ok);
  }

  .at_risk {
    color: var(--od-warning-functional);
  }

  .delayed {
    color: var(--od-danger-functional);
  }
`

export const OrdersCountWrapper = styled.div`
  block-size: var(--od-x-count-height);
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--od-radius-round);
  background-color: var(--od-action-soft);
  color: var(--od-action-content);
  font-weight: var(--od-font-weight-regular);
  font-size: var(--od-type-identifier-size);
  font-family: var(--od-type-identifier-font);
  font-variant-ligatures: var(--od-type-identifier-ligatures);
  line-height: var(--od-line-tight);
  padding: var(--od-x-space-half) var(--od-x-space-1-5);
  position: absolute;
  inset-block-start: calc(var(--od-x-space-1-5) * -1.5);
  inset-inline-end: calc(var(--od-x-space-1-5) * -1);

  ${({ isNew }) => isNew && css`
    background-color: var(--od-success-soft);
    color: var(--od-success-functional);
  `}
`
export const DragTh = styled.th`
  cursor: pointer;
  ${({ selectedDragOver }) => selectedDragOver && css`
    border: var(--od-x-hairline) solid var(--od-action);
  `}
`
export const InfoWrapper = styled.div`
  position: relative;
  margin-inline-end: var(--od-space-1);

  .bold {
    max-inline-size: var(--od-x-pill-value-max);
    font-weight: var(--od-font-weight-semibold);
    margin: 0;
  }

  &:hover > div {
    visibility: visible;
    opacity: 1;
  }
`
