import styled, { css } from 'styled-components'
import './category-info-responsive.css' // the @media rule of HeaderImage (the literal guard keeps breakpoints out of the templates)

export const BusinessEnableWrapper = styled.div`
  display: flex;
  align-items: center;
  inline-size: fit-content;
  padding-top: calc(2 * var(--od-x-space-2-5));

  span {
    font-weight: var(--od-font-weight-bold);
    font-size: var(--od-type-control-size);

    ${props => props.theme?.rtl
? css`
      padding-left: calc(2 * var(--od-x-space-2-5));
    `
: css`
      padding-right: calc(2 * var(--od-x-space-2-5));
    `}
  }
`

export const BtnWrapper = styled.div`
  position: sticky;
  inset-block-start: 100%;
  display: flex;
  align-items: center;
  gap: calc(6 * var(--od-x-space-2-5));
  margin-top: var(--od-space-5);

  button {
    block-size: calc(4 * var(--od-x-space-2-5) + var(--od-x-space-half));
  }
`

export const UploadImageIconContainer = styled.div`
  position: absolute;
  inset-block-start: 0;
  background: var(--od-x-scrim);
`

export const UploadImageIcon = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  flex-direction: column;
  color: var(--od-white);
  span {
    margin: 0;
  }

  svg {
    inline-size: calc(2.5 * var(--od-x-space-2-5));
    block-size: calc(2.5 * var(--od-x-space-2-5));
  }
`

export const CategoryNameWrapper = styled.div`
  margin-top: calc(2 * var(--od-x-space-2-5));

  label {
    inline-size: 100%;
    font-size: var(--od-type-control-size);
    color: ${props => props.theme.colors.headingColor};
    margin-bottom: var(--od-space-3);
  }
`

export const RibbonTextWrapper = styled(CategoryNameWrapper)`
  margin-top: calc(2 * var(--od-x-space-2-5));
`

export const ParentCategorySelectWrapper = styled.div`
  display: flex;
  flex-direction: column;
  margin-top: calc(3 * var(--od-x-space-2-5));

  label {
    font-size: var(--od-type-control-size);
    margin-bottom: var(--od-space-3);
  }
  .select {
    padding-top: var(--od-space-1);
    padding-bottom: var(--od-space-1);
    border: none;
    background-color: ${props => props.theme.colors.secundary};
  }
`
export const Option = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  white-space: nowrap;
  font-size: var(--od-type-control-value-size);
  color: ${props => props.theme.colors.secundaryContrast};
`

export const HeaderImage = styled.div.attrs({ className: 'odc-bpci-header' })`
  inline-size: 100%;
  block-size: calc(15 * var(--od-x-space-2-5));
  position: relative;
  margin-top: calc(1.5 * var(--od-x-space-2-5));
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

export const LogoImage = styled.div`
  transform: translate3d(calc(2 * var(--od-x-space-2-5)), calc(-3 * var(--od-x-space-2-5)), 0);
  block-size: calc(6 * var(--od-x-space-2-5));
  inline-size: calc(6 * var(--od-x-space-2-5));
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

export const SkeletonImgWrapper = styled.div`
  block-size: 100%;
`

export const SwitchWrapper = styled.div`
  display: flex;
  align-items: center;
  margin-top: calc(3.5 * var(--od-x-space-2-5));

  > span {
    font-size: var(--od-type-control-size);
    font-weight: var(--od-font-weight-semibold);

    ${props => props.theme?.rtl
? css`
      margin-left: calc(2 * var(--od-x-space-2-5));
    `
: css`
      margin-right: calc(2 * var(--od-x-space-2-5));
    `}
  }
`

export const ColorShapeWrapper = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
`

export const ColorWrapper = styled.div`
  margin-top: var(--od-space-5);

  > label {
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-control-size);
    margin-bottom: calc(0.7 * var(--od-x-space-2-5));
  }
`

export const ShapeWrapper = styled(ColorWrapper)`
  > label {
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-control-size);
  }
`

export const ShapeContentWrapper = styled.div`
  display: flex;
  align-items: center;
`

// The radio-like mark under each ribbon shape: a ring (an inset line in the text colour), with a dot inside when the shape is the chosen one.
export const ShapeMark = styled.span`
  display: grid;
  place-items: center;
  inline-size: var(--od-x-icon);
  block-size: var(--od-x-icon);
  border-width: var(--od-x-hairline);
  border-style: solid;
  border-color: currentColor;
  box-sizing: border-box;
  border-radius: var(--od-radius-round);
  color: ${props => props.theme.colors.secundaryLight};
  transition: all calc(var(--od-duration-base) + var(--od-duration-fast)) linear;

  &[data-active] {
    color: ${props => props.theme.colors.primary};
  }

  &[data-active]::after {
    content: '';
    width: var(--od-x-dot-lg);
    height: var(--od-x-dot-lg);
    border-radius: var(--od-radius-round);
    background: currentColor;
  }
`

export const ShapeBoxWrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;

  > div {
    inline-size: calc(7.6 * var(--od-x-space-2-5));
    block-size: var(--od-x-row-compact);
    border: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};
    margin-bottom: calc(1.5 * var(--od-x-space-2-5));
    transition: all calc(var(--od-duration-base) + var(--od-duration-fast)) linear;
  }

  ${({ shapeRect }) => shapeRect && css`
     > div {
       border-radius: calc(0.76 * var(--od-x-space-2-5));
     }
    margin: 0 calc(2 * var(--od-x-space-2-5));
  `}

  ${({ round }) => round && css`
     > div {
       border-radius: var(--od-radius-round);
     }
  `}

  ${({ active }) => active && css`
    > div {
      border: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
    }
  `}
`
