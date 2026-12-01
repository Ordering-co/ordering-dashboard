import styled from 'styled-components'

// redesign tokens only. The holder and the email are Product TextFields, the action a Product Button; the native
// select keeps its react-hook-form ref (it takes the field look from the tokens here).
const fieldBox = `
  display: block;
  box-sizing: border-box;
  inline-size: 100%;
  padding-inline: var(--od-x-space-2-5);
  border: var(--od-x-hairline) solid var(--od-x-field-border);
  border-radius: var(--od-radius-component);
  background: var(--od-bg);
  color: var(--od-text);
`

export const FormRedirect = styled.form`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-3);
  padding-inline-start: var(--od-x-space-2-5);

  button[type='submit'] {
    inline-size: 100%;
  }

  .StripeElement,
  .StripeElementIdeal {
    ${fieldBox}
    margin-inline: var(--od-x-space-2-5);
    padding-block: var(--od-x-space-2-5);
    padding-inline: var(--od-x-space-3-5);
  }

  .StripeElement--focus,
  .StripeElementIdeal--focus {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }

  .StripeElement.loading {
    block-size: var(--od-x-control-height-lg);
    opacity: 0.6;
  }

  .StripeElementIdeal {
    padding: 0;
  }
`

export const FormGroup = styled.div`
  display: flex;
  flex-direction: column;

  label {
    margin: 0 0 var(--od-x-space-1-5);
    color: var(--od-text);
    font-size: var(--od-type-control-size);
    font-weight: var(--od-font-weight-medium);
  }

  select {
    ${fieldBox}
    min-block-size: var(--od-touch-target-minimum);
    padding-block: var(--od-x-space-1-5);
    font-size: var(--od-type-control-size);
  }

  select:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }
`

export const ErrorMessage = styled.p`
  color: var(--od-danger-functional);
  margin: var(--od-x-space-1-5) 0 0;
  font-weight: var(--od-font-weight-semibold);
`
