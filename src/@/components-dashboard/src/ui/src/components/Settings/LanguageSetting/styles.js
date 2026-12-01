import styled from 'styled-components'
import { coarseHitArea } from '../../../styles/touchTarget'

export const LanguageDetailsContainer = styled.div`
  padding: 0 var(--od-space-4) var(--od-space-8);
  box-sizing: border-box;
  inline-size: 100%;
  overflow-x: hidden;

  h1 {
    font-weight: var(--od-font-weight-bold);
    font-size: var(--od-type-title-size);
    margin-bottom: var(--od-x-space-2-5);
  }
`

export const FieldsWrapper = styled.div`
  padding: var(--od-space-4);
`

export const FieldContainer = styled.div`
  display: flex;
  align-items: center;
  padding: var(--od-x-space-2-5) 0;
  &[data-header] {
    border-bottom-width: var(--od-x-hairline);
    border-bottom-style: solid;
    border-bottom-color: var(--od-border);
    margin-bottom: var(--od-space-4);
    > div {
      font-weight: var(--od-font-weight-bold);
      font-size: var(--od-type-control-size);
    }
  }

  .name {
    flex: 1;
    font-size: var(--od-type-control-size);
  }

  .default {
    width: calc(var(--od-x-control-height) * 2.5);
    display: flex;
    justify-content: center;
    align-items: center;
  }

  .status {
    width: calc(var(--od-x-control-height) * 2.5);
    display: flex;
    justify-content: center;
    align-items: center;
  }
`

// The Default mark is a real radio button: the reset keeps the bare circle box the div was, the hit area grows to 44px only for a
// coarse pointer (without moving it), and a language that is not enabled is disabled (it was pointer-events: none).
// The circle and its dot are drawn here, with the control border and the action colour, as the Product radio does.
export const RadioWrapper = styled.button.attrs({ type: 'button' })`
  position: relative;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  cursor: pointer;
  ${coarseHitArea}

  &::before {
    content: '';
    display: block;
    box-sizing: border-box;
    width: var(--od-x-icon-md);
    height: var(--od-x-icon-md);
    border-width: var(--od-x-hairline);
    border-style: solid;
    border-color: var(--od-x-control-border);
    border-radius: var(--od-radius-round);
    background: var(--od-bg);
  }

  &.checked::before {
    border-color: var(--od-action);
    background-color: transparent;
    background-image: radial-gradient(circle, var(--od-action) 0 var(--od-x-dot), transparent var(--od-x-dot));
  }

  &:focus-visible {
    outline-width: var(--od-focus-ring-width);
    outline-style: solid;
    outline-color: var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }

  &:disabled {
    cursor: not-allowed;
    &::before {
      opacity: 0.6;
    }
  }
`
