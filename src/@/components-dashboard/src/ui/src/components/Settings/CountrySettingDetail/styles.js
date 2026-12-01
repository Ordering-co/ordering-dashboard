import styled from 'styled-components'

// Every value is a --od-* / --od-x-* token (the literal guard fails on anything else). The panel's padding is the Sheet's.
export const SettingsListContainer = styled.div`
  inline-size: 100%;
  overflow-x: hidden;
`

export const FormContainer = styled.div`
  display: grid;
  gap: var(--od-space-4);
`

export const SkeletonWrapper = styled.div`
  display: grid;
  gap: var(--od-space-4);

  > div {
    display: grid;
    gap: var(--od-space-2);
  }
`
