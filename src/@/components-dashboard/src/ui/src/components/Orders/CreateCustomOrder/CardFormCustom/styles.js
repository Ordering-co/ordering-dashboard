import styled from 'styled-components'

// redesign tokens only. The fields are Product TextFields (they draw their own border, ring and error state);
// this file only lays them out: one column, expiry and CVC side by side, a full-width save button.
export const InputContainer = styled.div`
  display: flex;
  gap: var(--od-space-3);
  inline-size: 100%;
  margin-block-start: var(--od-space-3);

  > * {
    flex: 1 1 0;
    min-inline-size: 0;
  }
`

export const FormContainer = styled.div`
  button {
    inline-size: 100%;
    margin-block-start: var(--od-space-4);
  }
`
