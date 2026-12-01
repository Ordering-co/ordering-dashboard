import styled, { css } from 'styled-components'

// The lengths this form always had, exact over the scale: 20 = 24 - 4, 30 = 24 + 6, 15 = 16 - 1, 13 = 12 + 1, 27 = 24 + 4 - 1,
// 35 = 24 + 12 - 1, 37 = 24 + 12 + 1, 8 = 6 + 2.
const px20 = 'calc(var(--od-space-5) - var(--od-space-1))'
const px30 = 'calc(var(--od-space-5) + var(--od-x-space-1-5))'
const px15 = 'calc(var(--od-space-4) - var(--od-x-hairline))'
const px13 = 'calc(var(--od-space-3) + var(--od-x-hairline))'
const px27 = 'calc(var(--od-space-5) + var(--od-space-1) - var(--od-x-hairline))'
const px35 = 'calc(var(--od-space-5) + var(--od-space-3) - var(--od-x-hairline))'
const px37 = 'calc(var(--od-space-5) + var(--od-space-3) + var(--od-x-hairline))'
const radius8 = 'calc(var(--od-radius-component) + var(--od-x-space-half))'

export const MainContainer = styled.div`
`
export const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  margin-bottom: ${px20};
`
export const ActionSelectorWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-2);
`

export const UploadImageIconContainer = styled.div`
  position: absolute;
  top: 0;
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
    inline-size: ${({ small }) => small ? 'var(--od-x-icon)' : 'var(--od-space-6)'};
    block-size: ${({ small }) => small ? 'var(--od-x-icon)' : 'var(--od-space-6)'};
  }
`

export const InputWrapper = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  label {
    color: ${props => props.theme.colors.headingColor};
    font-size: var(--od-type-control-size);
    margin-bottom: var(--od-x-space-2-5);
  }
  .default {
    min-width: var(--od-x-extra-preselect-min);
    width: var(--od-x-extra-preselect);
    text-align: center;
    svg {
      color: ${props => props.theme.colors.secundaryLight};
    }
  }
  ${({ header }) => header && css`
    label {
      margin-bottom: 0;
    }
  `}
  margin-inline-end: ${px20};

  ${props => props.disabled && css`
    div{
      pointer-events: none;
    }
  `}

  ${props => props.maxHeight && css`
    block-size: 100%;
    div {
      margin-top: var(--od-x-space-2-5);
    }
  `}

  .checked {
    svg {
      color: ${props => props.theme.colors.primary};
    }
  }
`

export const ActionsContainer = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: ${px27};
  padding-top: var(--od-x-space-1-5);
  padding-bottom: var(--od-x-space-1-5);
  width: var(--od-x-extra-actions);

  ${({ primary }) => !primary && css`
    margin-top: 0;
  `}

  ${({ top }) => top && css`
    margin-top: ${px30};
  `}

  border-inline-start: var(--od-x-hairline) solid var(--od-border);
  padding-inline-start: ${px20};

  > svg {
    cursor: pointer;
    margin-inline-start: ${px35};
  }
  ${({ header }) => header && css`
    border-inline: none;
  `}
`
export const Dvider = styled.div`
  height: ${px13};
  background: var(--od-surface-subtle);
  margin: var(--od-x-space-2-5) 0 ${px30};
`

export const ModifierOptionsContainer = styled.div`
  overflow: auto;
  inline-size: 100%;
  margin-bottom: ${px20};
  h2 {
    font-size: var(--od-type-section-title-size);
    font-weight: var(--od-font-weight-semibold);
    color: ${props => props.theme.colors.headingColor};
    margin-bottom: ${px30};
  }
`

export const SubOptionContainer = styled.div`
  display: flex;
  inline-size: 100%;
  margin-top: ${px15};
`

export const SubOptionImage = styled.div`
  width: var(--od-x-row-comfortable);
  height: var(--od-x-row-comfortable);
  position: relative;
  border-radius: ${radius8};
  overflow: hidden;
  cursor: -webkit-grab;
  cursor: grab;
  filter: drop-shadow(var(--od-shadow-1));

  ${({ primary }) => primary && css`
    margin-top: ${px27};
  `}
  margin-inline-end: ${px20};

  img,
  div {
    inline-size: 100%;
    border-radius: ${radius8};
    block-size: 100%;
    overflow: hidden;
  };

  img{
    object-fit: cover;
  }
`

export const LeftSubOptionContent = styled.div`
  flex: 1;
  display: flex;
  align-items: center;

  ${({ header }) => header && css`
    margin-inline-start: ${px37};
  `}
`

export const RightSubOptionContent = styled.div`
  display: flex;
  align-items: center;
  input {
    max-width: var(--od-x-extra-input-max);
  }
  .odc-field {
    margin-inline-end: ${px15};
  }
`
export const AdddSubOptionForm = styled.form`
  display: flex;
  inline-size: 100%;
  margin-top: ${px15};
`

export const AddNewOptionButton = styled.div`
  margin-top: ${px15};
`
