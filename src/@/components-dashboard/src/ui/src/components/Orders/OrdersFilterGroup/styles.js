import styled, { css } from 'styled-components'
import { PHONE_DOWN_PX, PHONE_UP } from '../../../../../utils/breakpoints'

export const FilterGroupListContainer = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  padding: var(--od-space-4) var(--od-space-5);
  > h1 {
    font-size: var(--od-type-title-size);
    font-weight: var(--od-font-weight-semibold);
    margin-top: var(--od-x-space-2-5);
    margin-bottom: var(--od-space-6);
  }

  & > div {
    inline-size: 48%;
  }

  @media ${PHONE_DOWN_PX} {
    flex-direction: column;
    & > div {
      inline-size: 100%;
    }
  }

  @media ${PHONE_UP} {
    padding: var(--od-space-6);
  }
`
export const WrapperRow = styled.div`
  display: flex;
  inline-size: 100% !important;
  flex-direction: column;
  justify-content: space-between;

  & > div {
    inline-size: 100%;
    block-size: var(--od-x-control-height-lg);
    margin-bottom: var(--od-space-4);
    background-color: var(--od-surface-subtle);
    border: none;
    font-size: var(--od-type-control-value-size);
    border-radius: var(--od-radius-component);
    > div:first-child {
      block-size: 100%;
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

  > input {
    inline-size: 100%;
    block-size: var(--od-x-control-height-lg);
    margin-bottom: var(--od-space-4);
    padding: var(--od-x-space-2-5) var(--od-space-5);
    box-sizing: border-box;
    &::-webkit-outer-spin-button,
    &::-webkit-inner-spin-button {
      -webkit-appearance: none;
      margin: 0;
    }
    -moz-appearance: textfield;
  }

  @media ${PHONE_UP} {
    flex-direction: row;
    & > div {
      inline-size: 48%;
    }

    > input {
      inline-size: 48%;
    }
  }
`

export const MultiSelectContainer = styled.div`
  > div {
    inline-size: 100%;
    border: none;

    > div:first-child {
      block-size: var(--od-x-control-height-lg);
      > div:first-child {
        padding: var(--od-x-space-1-5);
        border: none;
      }
    }

    > div:not(:first-child) {
      > div {
        > div {
          > div {
            border: none;
          }
        }
      }
    }
  }
`

export const ButtonGroup = styled.div`
  display: flex;
  align-items: center;
  margin-top: var(--od-space-6);

  button {
    padding-top: var(--od-x-space-1-5);
    padding-bottom: var(--od-x-space-1-5);

    &:last-child {
      margin-inline-start: var(--od-space-4);
    }
  }
`

export const AddInputWrapper = styled.div`
  display: flex;
  align-items: center;
  background-color: transparent !important;
  input {
    flex: 1;
    block-size: var(--od-x-control-height-lg);
  }
  button {
    inline-size: var(--od-x-control-height-sm);
    block-size: var(--od-x-control-height-sm);
    margin-inline-start: var(--od-x-space-2-5);
  }
`

export const AddMetaFiled = styled.button.attrs({ type: 'button' })`
  font-size: var(--od-type-control-size);
  color: var(--od-action-content);
  cursor: pointer;
  inline-size: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: start;

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }

  @media (pointer: coarse) {
    min-height: var(--od-x-target-coarse);
  }
`

export const SelectWrapper = styled.div`
    > div {
    inline-size: 100%;
    border: none;
    block-size: 100%;

    > div:first-child {
      block-size: 100%;
      background-color: var(--od-surface-subtle);
      border: none;
      border-radius: var(--od-radius-component);
      font-weight: var(--od-font-weight-regular);
      font-size: var(--od-type-control-value-size);
      line-height: var(--od-x-leading-body);
      padding-inline-start: var(--od-space-4);
    }
    .list {
      background-color: var(--od-surface-subtle);
      border: none;
      
      .list-wrapper {
        > div {
          padding: var(--od-x-space-1-5) var(--od-x-space-2-5);
          &:hover {
            background-color: var(--od-x-hover);
          }
        }
      }
    }
  }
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
export const WarningMessage = styled.div`
  position: absolute;
  display: flex;
  align-items: center;
  z-index: var(--od-x-layer-sticky);
  bottom: var(--od-space-6);
  background: var(--od-warning-soft);
  border: var(--od-x-hairline) solid var(--od-warning-signal);
  box-shadow: var(--od-shadow-2);
  border-radius: var(--od-radius-component);
  padding: 0 var(--od-space-4);
  box-sizing: border-box;
  margin: var(--od-x-space-2-5) 0 0 0 !important;

  inset-inline-end: 0;

  svg {
    font-size: var(--od-x-icon-md);
    color: var(--od-warning-functional);
  }

  span {
    font-size: var(--od-type-secondary-size);
    line-height: var(--od-x-leading-ui);
    color: var(--od-warning-functional);
    margin: 0 var(--od-x-space-2-5);
    flex: 1;
  }

  a {
    font-size: var(--od-type-control-size);
    white-space: nowrap;
  }

  @media ${PHONE_UP} {
    padding: 0 var(--od-space-5);
    font-size: var(--od-type-content-size);
    line-height: var(--od-x-leading-body);
    ${({ isLateralBar }) => isLateralBar
? css`
      bottom: calc(var(--od-space-5) * -1);
    `
: css`
      bottom: calc(var(--od-space-4) * -1);
    `}
    span {
      white-space: nowrap;
    }
  }
`
