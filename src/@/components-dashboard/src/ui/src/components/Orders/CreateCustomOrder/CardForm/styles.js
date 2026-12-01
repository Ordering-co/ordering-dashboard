import styled, { css } from 'styled-components'

// redesign tokens only (--od-* / --od-x-*). Stripe draws the card inputs inside its own iframes (their `style`
// options get the resolved tokens, see index.js); the box around them and the native zipcode input wear the Product field look:
// field border, component radius and the house focus ring.
const fieldBox = css`
  display: block;
  padding-block: var(--od-x-space-2-5);
  padding-inline: var(--od-x-space-3-5);
  border: var(--od-x-hairline) solid var(--od-x-field-border);
  border-radius: var(--od-radius-component);
  background: var(--od-bg);
  color: var(--od-text);
  transition: border-color var(--od-duration-fast) var(--od-ease-standard);

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`

const focusRing = css`
  outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
  outline-offset: var(--od-focus-ring-offset);
`

const fieldWithLabel = css`
  color: var(--od-text);

  label {
    display: block;
    margin: 0 0 var(--od-x-space-1-5);
    font-size: var(--od-x-type-ui-size);
    font-weight: var(--od-font-weight-medium);
    line-height: var(--od-x-leading-ui);
  }
`

export const FormStripe = styled.form`
  display: flex;
  flex-direction: column;

  .StripeElement,
  .StripeElementIdeal {
    ${fieldBox}
  }

  .StripeElement--focus,
  .StripeElementIdeal--focus {
    ${focusRing}
  }

  .StripeElement--invalid {
    border-color: var(--od-danger-functional);
  }

  .StripeElement.loading {
    block-size: var(--od-x-control-height-lg);
    opacity: 0.6;
  }

  .StripeElementIdeal {
    padding: 0;
  }
`

export const CardExpiryField = styled.div`
  ${fieldWithLabel}
`

export const CardCvcField = styled.div`
  ${fieldWithLabel}
`

export const CardZipcodeField = styled.div`
  ${fieldWithLabel}
  margin-block-start: var(--od-space-3);
`

export const CardNumberField = styled.div`
  inline-size: 100%;
  ${fieldWithLabel}
`

export const CardExpiryCvcField = styled.div`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--od-x-space-2-5);
  margin-block-start: var(--od-space-3);
`

export const FormRow = styled.div`
  input {
    ${fieldBox}
    box-sizing: border-box;
    inline-size: 100%;
    max-inline-size: 100%;
    margin: 0;
    font-size: var(--od-type-control-value-size);
  }

  input::placeholder {
    color: var(--od-x-text-subtle);
  }
`

export const ErrorMessage = styled.div`
  margin-block-start: var(--od-x-space-1-5);
  font-size: var(--od-x-type-ui-size);
  font-weight: var(--od-font-weight-medium);
  line-height: var(--od-x-leading-ui);
  color: var(--od-danger-functional);

  &:empty {
    display: none;
  }
`

export const FormActions = styled.div`
  inline-size: 100%;
  margin-block-start: var(--od-space-4);

  button {
    inline-size: 100%;
  }
`

export const ZipcodeField = styled.input`
  font-weight: var(--od-font-weight-medium);
  font-size: var(--od-type-control-value-size);

  &::placeholder {
    font-weight: var(--od-font-weight-medium);
  }

  &:focus-visible {
    ${focusRing}
  }

  &::-webkit-outer-spin-button,
  &::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  /* Firefox */
  &[type=number] {
    -moz-appearance: textfield;
  }
`
