import styled, { css } from 'styled-components'

// every value is a --od-* / --od-x-* token (the literal guard fails on anything else); the checkbox and the
// time inputs are the Product ones. Logical properties only, so RTL follows without a rule of its own.
export const AutoassignContainer = styled.div`
  inline-size: 100%;
  padding: var(--od-space-5);
`

export const RowGroupContainer = styled.div`
  display: flex;
  justify-content: space-between;
  margin-block-end: var(--od-space-5);
  > div {
    inline-size: calc(50% - var(--od-space-3));
  }
`

export const CheckboxWrapper = styled.div`
  display: flex;
  align-items: center;

  ${({ isPadding }) => isPadding && css`
    padding-block-end: var(--od-space-5);
  `}
`

export const FieldContainer = styled.div`
  display: flex;
  flex-direction: column;
  margin-block-end: var(--od-space-5);

  label {
    font-size: var(--od-type-control-size);
    margin-block-end: var(--od-space-3);
  }
`

export const InputsGroup = styled.div`
  display: flex;
  align-items: center;

  > .odc-field {
    inline-size: calc(var(--od-space-6) * 2);
  }

  strong {
    margin-block: 0;
    margin-inline: var(--od-space-5);
  }
`

export const CheckboxContainer = styled.div`
  display: flex;
  flex-direction: column;

  > div {
    &:not(:first-child) {
      margin-block-start: var(--od-x-space-1-5);
    }
  }
`
