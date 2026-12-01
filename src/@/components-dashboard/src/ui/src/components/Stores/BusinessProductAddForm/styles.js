import styled, { css } from 'styled-components'

export const FormInput = styled.div`
  overflow: auto;
  inline-size: 100%;
  padding: calc(2 * var(--od-x-space-2-5));
  box-sizing: border-box;

  > h1 {
    font-size: var(--od-type-title-size);
    font-weight: var(--od-font-weight-bold);
    margin-top: var(--od-x-space-2-5);
    margin-bottom: calc(5 * var(--od-x-space-2-5));
  }
`

export const ProductImage = styled.div`
  inline-size: calc(20 * var(--od-x-space-2-5));
  block-size: calc(20 * var(--od-x-space-2-5));
  position: relative;
  border-radius: var(--od-space-2);
  overflow: hidden;
  cursor: grab;
  box-shadow: var(--od-shadow-1);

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

export const SkeletonWrapper = styled.div`
  block-size: 100%;
`

export const FieldRow = styled.div`
  display: flex;
  justify-content: space-between;

  > div {
    inline-size: calc(50% - var(--od-x-space-2-5));
  }
`

export const Option = styled.div`
  font-weight: var(--od-font-weight-regular);
  font-size: var(--od-type-control-value-size);
  line-height: var(--od-space-5);
  color: ${props => props.theme.colors.secundaryContrast};
  span {
    text-transform: lowercase;
  }
`

export const OptionText = styled.span`
  margin-left: var(--od-space-2);
`

export const SelectWrapper = styled.div`
  margin-top: calc(2.5 * var(--od-x-space-2-5));

  label {
    color: ${props => props.theme.colors.headingColor};
    margin-bottom: var(--od-x-space-2-5);
    font-size: var(--od-type-control-size);
  }

  > div {
    inline-size: 100%;
    border: none;

    > div:first-child {
      background-color: ${props => props.theme.colors.secundary};
      block-size: calc(4.3 * var(--od-x-space-2-5));
      border: none;
      border-radius: calc(0.76 * var(--od-x-space-2-5));
      font-weight: var(--od-font-weight-regular);
      font-size: var(--od-type-control-value-size);
      line-height: var(--od-space-5);
      color: ${props => props.theme.colors.secundaryContrast};
    }
    .list {
      background-color: ${props => props.theme.colors.secundary};
      border: none;
      
      .search-bar-container {
        padding: var(--od-x-space-2-5);
        input {
          background-color: transparent;
          block-size: var(--od-x-row-comfortable);
        }
      }

      .list-wrapper {
        > div {
          padding: var(--od-x-space-1-5) var(--od-x-space-2-5);
          &:hover {
            background-color: var(--od-x-hover);
          }
        }
      }
    }
  }
`

export const UploadImageIconContainer = styled.div`
  position: absolute;
  inset-block-start: 0;
  background: var(--od-x-scrim);
  ${({ small }) => small
? css`
    padding: var(--od-space-1);
  `
: css`
    padding: var(--od-space-2);
  `}
`

export const UploadImageIcon = styled.div.attrs(({ small }) => ({ 'data-small': small ? '' : undefined }))`
  display: flex;
  justify-content: center;
  align-items: center;
  flex-direction: column;
  color: var(--od-white);
  border-width: var(--od-x-hairline);
  border-style: dashed;
  border-color: var(--od-white);
  span {
    margin: 0;
    text-align: center;
    font-size: var(--od-type-control-size);
  }

  svg {
    width: calc(4.5 * var(--od-x-space-2-5));
    height: calc(4.5 * var(--od-x-space-2-5));
  }

  &[data-small] svg {
    width: calc(2.5 * var(--od-x-space-2-5));
    height: calc(2.5 * var(--od-x-space-2-5));
  }
`

export const InputWrapper = styled.div`
  display: flex;
  flex-direction: column;
  margin-top: var(--od-space-5);

  label {
    color: ${props => props.theme.colors.headingColor};
    margin-bottom: var(--od-x-space-2-5);
    font-size: var(--od-type-control-size);
  }

  input,
  textarea {
    color: ${props => props.theme.colors.headingColor};
  }

  input::-webkit-outer-spin-button,
  input::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  input[type=number] {
    -moz-appearance: textfield;
  }
`

export const ActionsForm = styled.div`
  margin: calc(3 * var(--od-x-space-2-5)) 0;
  position: sticky;
  inset-block-start: 100%;
  display: flex;
  align-items: center;
  gap: calc(6 * var(--od-x-space-2-5));
  > button {
    block-size: calc(4 * var(--od-x-space-2-5) + var(--od-x-space-half));
  }
`

export const TimeBlock = styled.div`
  display: flex;
  border: var(--od-x-hairline) solid ${props => props.theme.colors.gray};
  box-sizing: border-box;
  border-radius: calc(0.76 * var(--od-x-space-2-5));
  inline-size: fit-content;
  align-items: center;
  overflow: hidden;

  > span {
    color: ${props => props.theme?.colors.secundaryLight};
  }
  
  > select {
    block-size: var(--od-x-control-height-lg);
    padding: 0 var(--od-x-space-2-5);
    border: none;
    outline: none;
    font-size: var(--od-type-control-value-size);
    color: ${props => props.theme?.colors.secundaryLight};
    appearance: none;
  }
`

export const TimeContent = styled.div``
