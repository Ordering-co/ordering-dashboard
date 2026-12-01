import styled from 'styled-components'
import { brandFocusOutline } from '../../../styles/touchTarget'

export const BlocksStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-6);
  margin: var(--od-space-5) 0 var(--od-space-2);
`

export const Block = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-3);
`

export const BlockHeader = styled.div``

export const BlockTitle = styled.h3`
  margin: 0;
  font-size: var(--od-type-section-title-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-body);
  color: var(--od-text);
`

export const BlockHelp = styled.p`
  margin: var(--od-space-1) 0 0;
  font-size: var(--od-type-content-size);
  line-height: var(--od-x-leading-body);
  color: var(--od-text-muted);
`

export const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-x-space-1-5);

  &[data-focused] {
    /* the start mark drawn as a border (the engine only reads a colour as a lone token): the padding gives the border back, so the content stays 12px in */
    border-left-width: var(--od-x-indicator);
    border-left-style: solid;
    border-left-color: var(--od-action);
    padding-left: calc(var(--od-space-3) - var(--od-x-indicator));
  }
`

export const FieldLabel = styled.label`
  font-weight: var(--od-font-weight-semibold);
  font-size: var(--od-type-control-size);
  color: var(--od-text);
`

export const FieldHelp = styled.p`
  margin: 0;
  font-size: var(--od-type-secondary-size);
  line-height: var(--od-x-leading-body);
  color: var(--od-text-muted);
`

export const FieldControl = styled.input`
  font-size: var(--od-type-control-value-size);
  height: var(--od-touch-target-minimum);
  border-width: var(--od-x-hairline);
  border-style: solid;
  border-color: var(--od-border);
  box-sizing: border-box;
  border-radius: var(--od-radius-component);
  padding: 0 var(--od-space-3);
  inline-size: 100%;

  &[data-invalid] {
    border-color: var(--od-danger-functional);
  }

  ${brandFocusOutline}
`

export const FieldError = styled.p`
  margin: 0;
  font-size: var(--od-type-secondary-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-danger-functional);
`

export const FieldSelect = styled.select`
  font-size: var(--od-type-control-value-size);
  height: var(--od-touch-target-minimum);
  border: var(--od-x-hairline) solid var(--od-border);
  box-sizing: border-box;
  border-radius: var(--od-radius-component);
  padding: 0 var(--od-space-3);
  inline-size: 100%;
  background: var(--od-bg);
  color: var(--od-text);

  ${brandFocusOutline}
`

export const PreviewList = styled.ul`
  margin: 0;
  padding: var(--od-space-3) var(--od-x-space-3-5);
  list-style: none;
  border-width: var(--od-x-hairline);
  border-style: solid;
  border-color: var(--od-border);
  border-radius: var(--od-radius-component);
  background: var(--od-surface-subtle);
`

export const PreviewItem = styled.li`
  display: flex;
  justify-content: space-between;
  gap: var(--od-space-3);
  font-size: var(--od-type-content-size);
  line-height: var(--od-x-leading-body);
  color: var(--od-text);

  & + & {
    margin-top: var(--od-space-1);
  }

  span:last-child {
    font-weight: var(--od-font-weight-semibold);
  }
`

export const ToggleRow = styled.label`
  display: flex;
  align-items: center;
  gap: var(--od-x-space-2-5);
  font-size: var(--od-type-control-size);
  color: var(--od-text);

  /* : the shared od-checkbox draws its own box. */
  input:not(.od-checkbox) {
    width: var(--od-x-checkbox-box);
    height: var(--od-x-checkbox-box);
  }
`

export const CompactTable = styled.div`
  overflow-x: auto;
  border-width: var(--od-x-hairline);
  border-style: solid;
  border-color: var(--od-border);
  border-radius: var(--od-radius-component);
`

export const Table = styled.table`
  inline-size: 100%;
  border-collapse: collapse;
  font-size: var(--od-type-content-size);

  th, td {
    padding: var(--od-x-space-2-5) var(--od-space-3);
    text-align: start;
    border-bottom-width: var(--od-x-hairline);
    border-bottom-style: solid;
    border-bottom-color: var(--od-border);
    vertical-align: middle;
  }

  th {
    font-size: var(--od-type-secondary-size);
    font-weight: var(--od-font-weight-semibold);
    color: var(--od-text-subtle);
    background: var(--od-surface-subtle);
  }

  tr:last-child td {
    border-bottom: 0;
  }

  input[type='text'],
  input[type='number'],
  input[type='password'],
  select {
    inline-size: 100%;
    min-inline-size: var(--od-x-select-min);
    height: var(--od-x-tab-height-sm);
    border: var(--od-x-hairline) solid var(--od-border);
    border-radius: var(--od-radius-component);
    padding: 0 var(--od-space-2);
    font-size: var(--od-type-control-value-size);

    ${brandFocusOutline}
  }
`

export const LoyaltySection = styled.section`
  margin-top: var(--od-space-6);
  padding-top: var(--od-space-2);
`
