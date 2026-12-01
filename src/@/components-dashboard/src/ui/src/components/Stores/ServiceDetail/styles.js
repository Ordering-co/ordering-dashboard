import styled, { css } from 'styled-components'
import './service-detail.css'

// from 1000px it takes a 20px padding (service-detail.css: a media query cannot live in this template)
export const Container = styled.div.attrs({ className: 'od-service-detail' })`
  block-size: 100%;
  overflow-x: hidden;

  > h1 {
    font-size: var(--od-type-title-size);
    font-weight: var(--od-font-weight-bold);
    margin-top: 0;
    margin-bottom: calc(3 * var(--od-x-space-2-5));
  }

  ${({ maxLimit }) => maxLimit && css`
    max-inline-size: calc(50 * var(--od-x-space-2-5));
  `}
`

export const FormInput = styled.form`
`

export const ProductImage = styled.div`
  inline-size: var(--od-x-service-image);
  block-size: var(--od-x-service-image);
  position: relative;
  border-radius: var(--od-space-2);
  overflow: hidden;
  cursor: -webkit-grab;
  cursor: grab;
  filter: drop-shadow(var(--od-x-image-shadow));

  ${({ isEdit }) => !isEdit && css`
    pointer-event: none;
  `}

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
  span{
    block-size: 100%;
  }
`
export const UploadImageIconContainer = styled.div`
  position: absolute;
  top: 0;
  background: var(--od-x-image-overlay);
  ${({ small }) => small
? css`
    padding: var(--od-space-1);
  `
: css`
    padding: var(--od-space-2);
  `}
`

export const UploadImageIcon = styled.div`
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
    ${({ small }) => small
? css`
      width: calc(2.5 * var(--od-x-space-2-5));
      height: calc(2.5 * var(--od-x-space-2-5));
    `
: css`
      width: calc(4.5 * var(--od-x-space-2-5));
      height: calc(4.5 * var(--od-x-space-2-5));
    `}
  }
`

// the custom duration: a label and the two native selects of TimeBlock
export const InputWrapper = styled.div`
  display: flex;
  flex-direction: column;
  margin-top: var(--od-space-5);
  justify-content: flex-end;

  label {
    color: ${props => props.theme.colors.headingColor};
    margin-bottom: var(--od-x-space-2-5);
    font-size: var(--od-type-control-size);
  }
`

// a Product field (name, price, description) with the label it draws itself
export const FieldBlock = styled.div`
  margin-top: var(--od-space-5);
`

export const ActionsForm = styled.div`
  margin-top: calc(3 * var(--od-x-space-2-5));
  position: sticky;
  inset-block-start: 100%;
  > button {
    block-size: calc(var(--od-x-control-height-lg) + var(--od-x-space-half));
    &:first-child {
      ${props => props.theme?.rtl
? css`
        margin-left: var(--od-x-space-2-5);
      `
: css`
        margin-right: var(--od-x-space-2-5);
      `}
    }
  }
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

export const SelectWrapper = styled.div`
  margin-top: calc(var(--od-space-5) + var(--od-x-hairline));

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
      block-size: calc(var(--od-x-control-height-lg) + var(--od-x-space-1-5) / 2);
      border: none;
      border-radius: var(--od-x-radius-block);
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

  ${({ notAllow }) => notAllow && css`
    cursor: not-allowed;
    > div {
      pointer-events: none;
    }
  `}
`

export const TimeBlock = styled.div`
  display: flex;
  border: var(--od-x-hairline) solid ${props => props.theme.colors.gray};
  box-sizing: border-box;
  border-radius: var(--od-x-radius-block);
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

export const PropertyOptionWrapper = styled.div`
  margin-top: calc(3.5 * var(--od-x-space-2-5));
`

export const PropertyOption = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: calc(2 * var(--od-x-space-2-5));
  max-inline-size: calc(25 * var(--od-x-space-2-5));

  label {
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-control-size);
    margin: 0;
  }
`
