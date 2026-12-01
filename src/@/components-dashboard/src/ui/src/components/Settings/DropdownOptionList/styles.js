import styled from 'styled-components'

import { Sheet } from '../../Shared/Product'

export const DropdownOptionsContainer = styled.div`
  overflow: auto;
`

export const DropdownOptionWrapper = styled.div`
  min-width: var(--od-x-dialog-schedule);
  border-bottom-width: var(--od-x-hairline);
  border-bottom-style: solid;
  border-bottom-color: var(--od-border);
  inline-size: 100%;
  display: flex;
  align-items: center;
  padding: var(--od-x-space-2-5) 0;

  &[data-header] {
    border-bottom-color: var(--od-border-strong);
    > div {
      font-weight: var(--od-font-weight-bold);
    }
  }

  &:not([data-header]) {
    cursor: pointer;
    &:hover {
      background-color: var(--od-x-hover);
    }
  }

  &[data-active] {
    background-color: var(--od-x-selected);
    border-top-width: var(--od-x-hairline);
    border-top-style: solid;
    border-top-color: var(--od-action);
    border-bottom-width: var(--od-x-hairline);
    border-bottom-style: solid;
    border-bottom-color: var(--od-action);
  }
`

export const DropdownOptionName = styled.div`
  font-size: var(--od-type-content-size);
  inline-size: 30%;
  display: flex;
  align-items: center;
`

export const CityName = styled.div`
  inline-size: 30%;
  font-size: var(--od-type-content-size);
  box-sizing: border-box;
  padding-inline-start: var(--od-space-4);

  &:not([data-header]) {
    height: var(--od-x-control-height-lg);
    display: flex;
    align-items: center;
    border-inline-start-width: var(--od-x-hairline);
    border-inline-start-style: solid;
    border-inline-start-color: var(--od-border);
  }

  div {
    border: none;
    padding: 0;
    pointer-events: none;
    svg {
      display: none;
    }
  }
`

export const CountryName = styled.div`
  font-size: var(--od-type-content-size);
  inline-size: 20%;
  box-sizing: border-box;
  div {
    border: none;
    padding: 0;
    pointer-events: none;
    svg {
      display: none;
    }
  }

  padding-inline-start: var(--od-space-4);

  &:not([data-header]) {
    height: var(--od-x-control-height-lg);
    display: flex;
    align-items: center;
    border-inline-start-width: var(--od-x-hairline);
    border-inline-start-style: solid;
    border-inline-start-color: var(--od-border);
  }
`

export const ActionsContainer = styled.div`
  font-size: var(--od-type-content-size);
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: var(--od-space-2);
  padding-bottom: var(--od-space-2);
  box-sizing: border-box;
  padding-inline-start: var(--od-space-4);

  &:not([data-header]) {
    border-inline-start-width: var(--od-x-hairline);
    border-inline-start-style: solid;
    border-inline-start-color: var(--od-border);
  }
`

export const EnableWrapper = styled.div`
  display: flex;
  align-items: center;
  width: fit-content;

  span {
    font-size: var(--od-type-control-size);
    color: var(--od-text);
    padding-inline-end: var(--od-x-space-2-5);
  }
`

export const ActionSelectorWrapper = styled.div`
  margin-inline-start: var(--od-space-4);
`

export const CheckboxWrapper = styled.div`
  display: flex;
  margin-inline-end: var(--od-space-4);
`

export const PagesBottomContainer = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  row-gap: var(--od-x-space-2-5);
  margin: var(--od-space-4) 0;
`

// the zone panel was 550px wide; Sheet's own width is narrower, so it takes the panel width (&&& beats the Sheet's own rule)
export const ZoneSheet = styled(Sheet)`
  &&& {
    inline-size: var(--od-x-panel);
  }
`
