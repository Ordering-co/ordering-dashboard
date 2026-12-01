import styled from 'styled-components'
import { PHONE_UP } from '../../../../../../utils/breakpoints'

// redesign tokens only. The tip options stay native pressed buttons (round chips); the custom amount is a Product
// TextField with a Product Button beside it.
export const DriverTipContainer = styled.div`
  margin-block-start: var(--od-space-7);

  > p {
    font-size: var(--od-type-content-size);
    line-height: var(--od-x-leading-body);
    margin-block: 0 var(--od-space-5);
  }
`

export const TipCard = styled.button`
  display: flex;
  justify-content: center;
  align-items: center;
  border-radius: 50%;
  border: var(--od-x-hairline) solid var(--od-border);
  background: transparent;
  inline-size: var(--od-space-8);
  block-size: var(--od-space-8);
  min-inline-size: var(--od-space-8);
  min-block-size: var(--od-touch-target-minimum);
  cursor: pointer;
  text-transform: capitalize;
  font-family: inherit;
  font-size: var(--od-type-control-size);
  color: var(--od-text-muted);
  transition: background-color var(--od-duration-base) var(--od-ease-standard), color var(--od-duration-base) var(--od-ease-standard);
  text-align: center;

  &:hover {
    background: var(--od-x-hover);
  }

  &.active {
    border-color: var(--od-action);
    background-color: var(--od-action);
    color: var(--od-action-foreground);
  }

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`

export const FormDriverTip = styled.div`
  inline-size: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
`

export const DriverTipLabel = styled.label`
  font-size: var(--od-type-control-size);
  align-self: flex-start;
  margin-inline-end: var(--od-space-5);
`

export const WrapperInput = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--od-space-2);
  inline-size: 100%;
  margin-block-start: var(--od-x-space-2-5);

  .odc-field {
    flex: 1 1 0;
    min-inline-size: 0;
  }

  @media ${PHONE_UP} {
    .odc-field {
      max-inline-size: 80%;
    }
  }
`

export const DriverTipMessage = styled.p`
  color: var(--od-action-content);
  font-weight: var(--od-font-weight-semibold);
`

export const WrapperTips = styled.div`
  display: flex;
  inline-size: 100%;
  justify-content: flex-start;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--od-space-2);

  > div,
  > button {
    text-align: center;
  }
`
