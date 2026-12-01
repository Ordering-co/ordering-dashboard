import styled from 'styled-components'
// redesign the rules under a media query (a breakpoint is a length the template cannot hold) live in this sheet
import './option-form-responsive.css'

export const OptionContainer = styled.form.attrs({ className: 'od-extra-option-form' })`
  display: flex;
  flex-direction: column;
  inline-size: 100%;
`

export const OptionImage = styled.div`
  inline-size: calc(9.5 * var(--od-x-space-2-5));
  block-size: calc(9.5 * var(--od-x-space-2-5));
  position: relative;
  border-radius: var(--od-space-2);
  overflow: hidden;
  cursor: -webkit-grab;
  cursor: grab;
  filter: drop-shadow(0 var(--od-x-hairline) var(--od-space-1) color-mix(in srgb, var(--od-text) 10%, transparent));
  margin: 0 auto calc(1.5 * var(--od-x-space-2-5)) auto;

  img,
  div {
    inline-size: 100%;
    border-radius: var(--od-space-2);
    block-size: 100%;
    overflow: hidden;
  };

  img{
    object-fit: cover;
  }
`

export const UploadImageIconContainer = styled.div`
  position: absolute;
  inset-block-start: 0;
  background: var(--od-x-scrim);
  padding: var(--od-space-1);
`

export const UploadImageIcon = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  flex-direction: column;
  color: var(--od-white);
  border: var(--od-x-hairline) dashed var(--od-white);
  span {
    margin: 0;
  }

  svg {
    inline-size: ${({ small }) => small ? 'var(--od-x-icon)' : 'calc(2 * var(--od-x-icon))'};
    block-size: ${({ small }) => small ? 'var(--od-x-icon)' : 'calc(2 * var(--od-x-icon))'};
  }
`

export const OptionInfoContainer = styled.div.attrs({ className: 'od-extra-option-info' })`
  flex: 1;
`

export const OptionContent = styled.div.attrs({ className: 'od-extra-option-content' })`
  display: flex;
  flex-direction: column;
`

export const RightOptionContent = styled.div.attrs({ className: 'od-extra-option-right' })`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: var(--od-x-space-2-5);
  > div:not(:last-child) {
    inline-size: calc(8.5 * var(--od-x-space-2-5));
  }
`

export const InputWrapper = styled.div.attrs(({ noMargin }) => ({
  className: 'od-extra-option-field',
  'data-no-margin': noMargin ? '' : undefined
}))`
  flex: 1;
  display: flex;
  flex-direction: column;
  margin-inline-end: calc(2 * var(--od-x-space-2-5));
`

export const ActionsContainer = styled.div`
  display: flex;
  align-items: center;
  margin-top: calc(3 * var(--od-x-space-2-5));
  padding-top: var(--od-x-space-1-5);
  padding-bottom: var(--od-x-space-1-5);
  border-inline-start-width: var(--od-x-hairline);
  border-inline-start-style: solid;
  border-inline-start-color: var(--od-border);
  padding-inline-start: calc(2 * var(--od-x-space-2-5));
`

export const EnableWrapper = styled.div`
  display: flex;
  align-items: center;
  inline-size: fit-content;

  column-gap: var(--od-x-space-2-5);

  span {
    font-size: var(--od-type-control-size);
    color: ${props => props.theme.colors.headingColor};
  }
`

export const OptionSettings = styled.div.attrs({ className: 'od-extra-option-settings' })`
  display: flex;
  margin: calc(2 * var(--od-x-space-2-5)) 0;
  flex-direction: column;
`

export const OptionSettingItem = styled.div`
  flex: 1;
`
export const CheckboxWrapper = styled.div`
  display: flex;
  align-items: center;
  margin-bottom: calc(2 * var(--od-x-space-2-5));
`
export const SelectboxGroup = styled.div.attrs({ className: 'od-extra-option-select-group' })`
  display: flex;
  flex-direction: column;
  max-inline-size: 50%;

  > div {
    background: var(--od-surface-subtle);
    &:first-child {
      margin-bottom: calc(2 * var(--od-x-space-2-5));
    }
  }

  > p {
    font-size: var(--od-type-content-size);
    margin: 0;
  }
`
