import styled from 'styled-components'

export const Container = styled.div``
// the Product name field keeps the gap of the legacy rows without their label, div and input rules, which would
// override the field's own type and size
export const FieldSpacer = styled.div`
  margin-bottom: var(--od-space-5);
`
export const InputWrapper = styled.div`
  display: flex;
  flex-direction: column;
  margin-bottom: var(--od-space-5);

  label {
    font-size: var(--od-type-control-size);
  }

  div {
    font-size: var(--od-type-control-value-size);
  }

  .select {
    padding: var(--od-space-3) 0;
    border: none;
    background-color: var(--od-surface-subtle);
  }
  .list {
    .options {
      > div {
        > div {
          padding: var(--od-space-2) var(--od-x-space-2-5);
        }
      }
    }
  }

  input,
  .select {
    min-width: 0;
    inline-size: 100%;
  }

  .odc-notice {
    margin-inline: 0;
  }
`
