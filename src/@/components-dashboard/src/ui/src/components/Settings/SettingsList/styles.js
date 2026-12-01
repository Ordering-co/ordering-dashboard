import styled from 'styled-components'

export const SettingsListContainer = styled.div``

export const GeneralContainer = styled.div``

export const GeneralTitle = styled.div`
  display: flex;
  align-items: center;

  p {
    font-weight: var(--od-font-weight-bold);
    font-size: var(--od-type-section-title-size);
    color: var(--od-text);
    margin-bottom: var(--od-x-space-1-5);
  }
`

export const FormContainer = styled.div`
  margin-top: var(--od-space-5);
`

export const ConfigRow = styled.div`
  &[data-focused] {
    /* the start mark drawn as a border (the engine only reads a colour as a lone token): the padding gives the border back, so the content stays 12px in */
    border-left-width: var(--od-x-indicator);
    border-left-style: solid;
    border-left-color: var(--od-action);
    padding-left: calc(var(--od-space-3) - var(--od-x-indicator));
  }
`

export const OptionsError = styled.span`
  font-size: var(--od-type-secondary-size);
  color: var(--od-danger-functional);
`

export const FormGroupText = styled.div`
  margin-bottom: var(--od-space-6);

  label {
    font-weight: var(--od-font-weight-semibold);
    margin-bottom: var(--od-x-space-2-5);
    font-size: var(--od-type-control-size);
    color: var(--od-text);
  }

  input[type='text'],
  input[type='password'] {
    font-size: var(--od-type-control-value-size);
    height: var(--od-touch-target-minimum);
    border: var(--od-x-hairline) solid var(--od-border);
    box-sizing: border-box;
    border-radius: var(--od-radius-component);
  }
`

export const FormGroupCheck = styled.div`
  padding-bottom: var(--od-x-space-2-5);
  border-bottom: var(--od-x-hairline) solid var(--od-border);
  margin-bottom: var(--od-x-space-2-5);

  input {
    margin-right: var(--od-x-space-2-5);
  }
  /* : the shared od-checkbox draws its own box; this legacy sizing is for the plain
     native inputs that still exist in this wrapper, if any are ever added back. */
  input:not(.od-checkbox) {
    width: var(--od-x-checkbox-box);
    height: var(--od-x-checkbox-box);
    box-sizing: border-box;
    border-radius: var(--od-radius-control);
  }
  label {
    font-size: var(--od-type-control-size);
    display: flex;
    align-items: center;
    color: var(--od-text);
    text-transform: capitalize;
  }
`

export const FormGroupWrapper = styled.div`
  padding-top: var(--od-x-space-2-5);
`

export const Required = styled.span`
  font-weight: var(--od-font-weight-semibold);
  font-size: var(--od-type-secondary-size);
  color: var(--od-danger-functional);
`

export const SkeletonWrapper = styled.div`
  margin-top: var(--od-space-7);

  div {
    margin-bottom: var(--od-space-4);
  }
`

export const CheckBoxWrapper = styled.div`
  margin-bottom: var(--od-space-5);

  > label {
    font-weight: var(--od-font-weight-semibold);
    margin: 0;
    font-size: var(--od-type-control-size);
    color: var(--od-text);
  }
  > p {
    font-size: var(--od-type-content-size);
    margin-bottom: 0;
    margin-top: var(--od-x-space-2-5);
  }
`

export const SubmitBtnWrapper = styled.div`
  position: sticky;
  inset-block-start: 100%;

  button {
    height: var(--od-touch-target-minimum);
    background: var(--od-action);
    color: var(--od-action-foreground);
    border-radius: var(--od-radius-component);
    font-size: var(--od-type-control-size);
    margin: var(--od-space-5) 0 var(--od-x-space-2-5) 0;
  }
`

export const Description = styled.p`
  font-size: var(--od-type-content-size);
  margin-top: ${({ typeSix }) => typeSix ? 'var(--od-space-5)' : '0'};
  margin-bottom: var(--od-space-1);
`

export const PasswordInputWrapper = styled.div`
  position: relative;
  inline-size: 100%;

  input {
    inline-size: 100%;
    block-size: var(--od-touch-target-minimum);
    padding-inline-end: var(--od-x-control-height-lg);
  }

  button {
    position: absolute;
    ${props => props.theme?.rtl ? 'left: var(--od-x-space-2-5);' : 'right: var(--od-x-space-2-5);'}
    inset-block-start: 50%;
    transform: translateY(-50%);
    background: transparent;
    border: none;
    cursor: pointer;
    padding: var(--od-x-space-1-5);
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--od-text);
    opacity: 0.7;
    transition: opacity var(--od-duration-slow);

    &:hover {
      opacity: 1;
    }

    svg {
      inline-size: var(--od-x-icon-md);
      block-size: var(--od-x-icon-md);
    }
  }
`
