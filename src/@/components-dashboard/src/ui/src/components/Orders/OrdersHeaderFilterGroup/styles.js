import styled, { css } from 'styled-components'
import { PHONE_DOWN_PX, PHONE_UP } from '../../../../../utils/breakpoints'

export const WrapperRow = styled.div`
  display: flex;
  inline-size: 100%;
  align-items: center;
  padding-bottom: 0;

  & > div {
    inline-size: 100%;
    block-size: var(--od-x-control-height-lg);
    max-width: var(--od-x-dialog-lg);
    margin-inline-end: var(--od-x-space-2-5);
    background-color: var(--od-surface-subtle);
    border: none;
    font-size: var(--od-type-control-value-size);
    border-radius: var(--od-radius-component);
    > div:first-child {
      block-size: 100%;
    }
    @media ${PHONE_UP} {
      max-width: var(--od-x-search);
    }
  }

  .order-status-multi-select {
    p {
      padding: 0;
      color: var(--od-text) !important;
    }
  }

  .date-filter-container {
    z-index: var(--od-x-layer-sticky);
  }

  input {
    inline-size: 100%;
    block-size: var(--od-x-control-height-lg);
    padding-block: var(--od-x-space-2-5);
    padding-inline: var(--od-space-5);
    box-sizing: border-box;
    &::-webkit-outer-spin-button,
    &::-webkit-inner-spin-button {
      -webkit-appearance: none;
      margin: 0;
    }
    -moz-appearance: textfield;
  }

  .external_id {
    input {
      padding-inline-end: calc(var(--od-x-target-coarse) + var(--od-space-4));
    }

    > button.close {
      inset-inline-start: auto;
      inset-inline-end: var(--od-space-2);
    }

    @media ${PHONE_DOWN_PX} {
     flex: auto;
    }
  }

  @media ${PHONE_DOWN_PX} {
    flex-direction: column !important;
    padding-block: var(--od-x-space-2-5) 0;
    padding-inline: 0 var(--od-space-4);
    & > div {
      margin-top: var(--od-space-4);
      max-width: calc(100% - var(--od-space-3));
    }
  }

  ${({ isSelectedOrders }) => isSelectedOrders && css`
      flex-direction: column !important;
      & > div {
        margin-top: var(--od-space-4);
        max-width: calc(100% - var(--od-space-3));
      }
  `}
`
export const Option = styled.div`
  font-weight: var(--od-font-weight-regular);
  font-size: var(--od-type-control-value-size);
  line-height: var(--od-x-leading-body);
  color: var(--od-text-muted);
  display: flex;
  align-items: center;
  padding: var(--od-x-space-1-5);
`
