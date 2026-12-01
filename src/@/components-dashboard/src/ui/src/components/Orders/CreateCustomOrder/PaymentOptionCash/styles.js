import styled from 'styled-components'

// redesign tokens only. The amount is a Product TextField (label, border, ring and the error state come from the
// field); this file only places it.
export const PaymentCashContainer = styled.div`
  margin-block: var(--od-space-5) 0;
`

export const FormCash = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
`

export const WrapperInput = styled.div`
  inline-size: 100%;
`

export const ErrorText = styled.p`
  margin: var(--od-x-space-2-5) 0 0;
  color: var(--od-danger-functional);
  font-size: var(--od-type-content-size);
  font-weight: var(--od-font-weight-bold);
`
