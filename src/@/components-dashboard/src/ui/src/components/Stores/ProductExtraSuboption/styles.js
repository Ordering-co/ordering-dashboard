import styled, { css } from 'styled-components'

export const SubOptionContainer = styled.form`
  display: flex;
  inline-size: 100%;
  padding: var(--od-x-space-2-5) 0;
  border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};

  ${({ isDragOver }) => isDragOver && css`
    border-top: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
  `}

  ${({ isBorderBottom }) => isBorderBottom && css`
    border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
  `}
`
export const LeftSubOptionContent = styled.div`
  flex: 1;
  display: flex;
  align-items: center;
`

export const RightSubOptionContent = styled.div`
  display: flex;
  align-items: center;
  input {
    max-inline-size: calc(10 * var(--od-x-space-2-5));
    margin-inline-end: calc(1.5 * var(--od-x-space-2-5));
  }
`

export const SubOptionImage = styled.div`
  inline-size: var(--od-touch-target-minimum);
  block-size: var(--od-touch-target-minimum);
  position: relative;
  border-radius: var(--od-space-2);
  overflow: hidden;
  cursor: -webkit-grab;
  cursor: grab;
  filter: drop-shadow(0 var(--od-x-hairline) var(--od-space-1) color-mix(in srgb, var(--od-text) 10%, transparent));
  margin-inline-end: calc(2 * var(--od-x-space-2-5));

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

export const InputWrapper = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  input {
    border-color: ${({ isMaxError, theme }) => isMaxError ? `${theme.colors.danger} !important` : 'var(--od-border)'};
  }
  .default {
    min-inline-size: calc(5 * var(--od-x-space-2-5));
    inline-size: calc(6.5 * var(--od-x-space-2-5));
    text-align: center;
    color: ${props => props.theme.colors.secundaryLight};
  }
  margin-inline-end: calc(2 * var(--od-x-space-2-5));

  ${props => props.maxHeight && css`
    block-size: 100%;
    div {
      margin-top: var(--od-x-space-2-5);
    }
  `}

  .checked {
    color: ${props => props.theme.colors.primary};
  }
`

// redesign the preselected mark (it was a clickable react-bootstrap-icons glyph): a button with a ring, filled when it is the default
export const PreselectButton = styled.button`
  display: inline-grid;
  place-items: center;
  appearance: none;
  background: transparent;
  border: 0;
  padding: var(--od-x-space-half);
  color: inherit;
  cursor: pointer;

  &:disabled {
    cursor: default;
  }

  &:focus-visible {
    outline-width: var(--od-focus-ring-width);
    outline-style: solid;
    outline-color: var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }

  > span {
    display: grid;
    place-items: center;
    box-sizing: border-box;
    inline-size: var(--od-x-icon);
    block-size: var(--od-x-icon);
    border-width: var(--od-x-hairline);
    border-style: solid;
    border-color: currentColor;
    border-radius: var(--od-radius-round);
  }

  &[aria-pressed='true'] > span::after {
    content: '';
    inline-size: calc(var(--od-x-icon) / 2);
    block-size: calc(var(--od-x-icon) / 2);
    border-radius: var(--od-radius-round);
    background: currentColor;
  }
`

export const ActionsContainer = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: var(--od-x-space-1-5);
  padding-bottom: var(--od-x-space-1-5);
  inline-size: calc(15 * var(--od-x-space-2-5));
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

export const DragImageWrapper = styled.div`
  img {
    margin-inline-end: calc(2 * var(--od-x-space-2-5));
    &:hover {
      cursor: grab;
    }
  }
`
