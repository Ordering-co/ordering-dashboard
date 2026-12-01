import styled, { css } from 'styled-components'

export const Container = styled.div`
  inline-size: 100%;
`
export const EditCategoryContent = styled.div`
  padding: calc(2 * var(--od-x-space-2-5));
  box-sizing: border-box;
  inline-size: 100%;
  block-size: 100%;
  overflow-x: hidden;
`

export const HeaderContainer = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-3);
`

export const BusinessEnableWrapper = styled.div`
  display: flex;
  align-items: center;
  inline-size: fit-content;
  min-inline-size: 0;
  span {
    font-weight: var(--od-font-weight-bold);
    font-size: var(--od-type-title-size);
    ${props => props.theme?.rtl
? css`
      padding-left: calc(2 * var(--od-x-space-2-5));
    `
: css`
      padding-right: calc(2 * var(--od-x-space-2-5));
    `}
  }
`

export const CategoryTypeImage = styled.div`
  margin-top: var(--od-space-7);
  block-size: calc(24 * var(--od-x-space-2-5));
  inline-size: calc(24 * var(--od-x-space-2-5));
  border-radius: var(--od-space-2);
  overflow: hidden;
  cursor: grab;
  box-shadow: var(--od-shadow-1);
  ${({ disabled }) => disabled && css`
    pointer-events: none;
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

export const BtnWrapper = styled.div`
  position: absolute;
  inset-block-end: calc(5 * var(--od-x-space-2-5));
  button {
    block-size: calc(4 * var(--od-x-space-2-5) + var(--od-x-space-half));
  }
`

export const CategoryNameWrapper = styled.div`
  margin-top: calc(5 * var(--od-x-space-2-5));
  label {
    inline-size: 100%;
    font-size: var(--od-type-control-size);
    color: ${props => props.theme.colors.headingColor};
    margin-bottom: var(--od-space-3);
  }
  input {
    font-size: var(--od-type-control-value-size);
    inline-size: 100%;
  }
`

export const RightHeader = styled.div`
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: var(--od-space-2);
`
