import React from 'react'
import styled, { css } from 'styled-components'
import { PHONE_UP } from '../../../../../utils/breakpoints'

// The panel itself is drawn by OrderDetailsPanel and its .css files; what stays here is what OrderToPrint (the printed
// order) still imports, plus the pieces the guards of the order details pin.

export const OrderStatus = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--od-space-2) var(--od-space-4);
  margin: ${({ noMargin }) => noMargin ? '0' : 'var(--od-space-4) 0'};

  h2 {
    color: var(--od-text);
    margin: 0;
    font-size: var(--od-type-section-title-size);
  }

  p {
    color: var(--od-text);
    font-size: var(--od-type-content-size);
    margin: 0;
  }


  ${({ isDisabled }) => isDisabled && css`
    pointer-events: none;
  `}

  @media ${PHONE_UP} {
    flex-direction: row;
    align-items: center;
    justify-content: ${({ flexEnd }) => flexEnd ? 'flex-end' : 'space-between'};
  }
`
export const OrderStatusSelectorWrapper = styled.div`
  inline-size: 45%;
  > div {
    > div:first-child {
      border-color: var(--od-border);
      border-radius: var(--od-radius-component);
      background-color: var(--od-surface-subtle);
      > div:first-child {
        padding-top: var(--od-space-1);
        padding-bottom: var(--od-space-1);
        > div:first-child {
          > div {
            border: none !important;
            p {
              color: var(--od-text) !important;
              padding: 0 !important;
            }
          }
        }
      }
    }

    .list-wrapper {
      > div {
        padding: 0 var(--od-x-space-2-5);
      }
    }
  }
`

export const StatusBarContainer = styled.div`
`

const StatusBarStyled = styled.div`
  height: var(--od-x-dot-lg);
  border-radius: var(--od-radius-round);
  background: ${props => `linear-gradient(to ${props.theme?.rtl ? 'left' : 'right'}, var(--od-action) ${props.percentage}%, var(--od-border) ${props.percentage}%)`};
`

export const StatusBar = (props) => {
  return (
    <StatusBarStyled
      {...props}
    >
      {props.children}
    </StatusBarStyled>
  )
}

export const AdvancedLogistic = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: var(--od-space-4) 0;

  > div {
    p {
      color: var(--od-text);
      margin: 0;

      &:first-child {
        font-weight: var(--od-font-weight-medium);
        font-size: var(--od-type-content-size);
      }
      &:not(:first-child) {
        font-size: var(--od-type-secondary-size);
        color: var(--od-text-muted);
      }
    }
  }
`
export const OrderProducts = styled.div`
  padding: var(--od-x-space-2-5) 0;
  border-bottom: var(--od-stroke) solid var(--od-border);
  h2 {
    color: var(--od-text);
    font-size: var(--od-type-section-title-size);
  }
`

export const PlaceSpotContainer = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: var(--od-x-space-2-5) 0;

  p {
    color: var(--od-text);
    font-size: var(--od-type-content-size);
    margin: 0;
  }
`
export const RejectReasonsContainer = styled.div`
  > p {
    font-size: var(--od-type-content-size);
    line-height: var(--od-x-leading-body);
    font-weight: var(--od-font-weight-medium);
    margin: 0;
  }
`
export const RejectReasonsList = styled.div`
  display: flex;
  flex-wrap: wrap;
  width: calc(100% + var(--od-space-2));
  margin-inline-start: calc(var(--od-space-1) * -1);
  margin-top: var(--od-x-space-2-5);
`
export const RejectReasonWrapper = styled.div`
  padding: var(--od-space-1) var(--od-x-space-2-5);
  border-radius: var(--od-radius-round);
  font-size: var(--od-type-secondary-size);
  line-height: var(--od-x-leading-ui);
  margin: var(--od-space-1);
  width: fit-content;
  background-color: var(--od-danger-soft);
  color: var(--od-danger-functional);
`

export const FormControl = styled.div`
  label {
    margin-bottom: var(--od-x-space-2-5);
    font-size: var(--od-type-control-size);
  }
  textarea {
    inline-size: 100%;
  }
  ${({ isError }) => isError && css`
    textarea {
      border: var(--od-stroke) solid var(--od-danger-signal);
      &:focus {
        border: var(--od-stroke) solid var(--od-danger-signal);
      }
    }
  `}
`

export const ErrorMessage = styled.div`
  color: var(--od-danger-functional);
  font-size: var(--od-type-content-size);
`

const getForterColor = (status) => {
  switch (status) {
    case 'valid': return 'var(--od-success-functional)'
    case 'invalid': return 'var(--od-danger-functional)'
    case 'error': return 'var(--od-warning-functional)'
    default: return 'transparent'
  }
}

export const ForterDecisionContainer = styled.div`
  margin: var(--od-x-space-2-5) 0;

  span {
    font-size: var(--od-type-content-size);
    font-weight: var(--od-font-weight-semibold);
    color: ${({ status }) => getForterColor(status)};
  }

  p {
    font-size: var(--od-type-secondary-size);
    color: var(--od-text-muted);
    margin: var(--od-space-1) 0 0 0;
  }
`
