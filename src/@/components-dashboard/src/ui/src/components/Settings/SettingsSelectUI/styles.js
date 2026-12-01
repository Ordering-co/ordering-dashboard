import styled from 'styled-components'

export const SettingsSelectContainer = styled.div`
  margin-bottom: var(--od-space-6);
`

export const SelectHeader = styled.div`
  margin-bottom: var(--od-space-1);

  label {
    font-size: var(--od-type-control-size);
    font-weight: var(--od-font-weight-semibold);
    color: var(--od-text);
    margin: 0;
  }
  p {
    margin-top: var(--od-x-space-2-5);
    margin-bottom: 0;
    font-size: var(--od-type-content-size);
  }
`

export const SelectContent = styled.div`
  p {
    font-size: var(--od-type-content-size);
    color: var(--od-text-muted);
  }

  .select {
    border: none;
    inline-size: 100%;
    line-height: var(--od-x-leading-body);
    padding: 0;

    > div:first-child {
      padding: var(--od-space-2) var(--od-space-4);
      border-radius: var(--od-radius-component);
      border-width: var(--od-x-hairline);
      border-style: solid;
      border-color: var(--od-border);
      font-size: var(--od-type-control-value-size);
    }

    .list {
      max-height: var(--od-x-select-list-max);
      overflow: auto;
    }
  }
`

export const Option = styled.div`
  display: flex;
  align-items: center;
  column-gap: var(--od-x-space-2-5);
  font-size: var(--od-type-control-value-size);
  min-block-size: var(--od-x-control-height-sm);
  line-height: var(--od-x-leading-body);
  font-weight: var(--od-font-weight-medium);
`

export const OptionsError = styled.span`
  font-size: var(--od-type-secondary-size);
  color: var(--od-danger-functional);
`
// the custom row holds a Product field: its frame is a div, so the absolutely placed box is the input itself
export const InputWrapper = styled.div`
  height: var(--od-x-control-height-sm);

  .odc-field-input {
    position: absolute;
    top: 0;
    height: var(--od-x-control-height-lg);
    width: calc(100% - var(--od-space-6));
    inset-inline-start: 0;
  }
`
