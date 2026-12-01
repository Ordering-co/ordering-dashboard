import styled from 'styled-components'

// Every value is a --od-* / --od-x-* token (the literal guard fails on anything else). The panel's padding is the Sheet's.
export const Container = styled.div`
  display: grid;
  gap: var(--od-space-4);
  inline-size: 100%;
  box-sizing: border-box;
`

export const FormContainer = styled.form`
  display: grid;
  gap: var(--od-space-4);

  > button:last-child {
    justify-self: start;
  }
`
