import styled, { css } from 'styled-components'
import './product-desktop-preview.css' // the rules under a media query (the literal guard keeps breakpoints out of the templates)

export const Container = styled.div`
  margin-top: calc(2 * var(--od-x-space-2-5));
  ${({ isMobileView }) => !isMobileView && css`
    border-radius: var(--od-space-2);
    border: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};
  `}
`
export const DesktopHeader = styled.div`
  height: calc(2.5 * var(--od-x-space-2-5));
  padding: 0 var(--od-x-space-2-5);
  display: flex;
  align-items: center;
  div {
    background: ${props => props.theme.colors.gray};
    width: var(--od-x-space-1-5);
    height: var(--od-x-space-1-5);
    border-radius: 50%;
    margin: 0 calc(1.5 * var(--od-x-space-half));
  }
`
export const DesktopBackground = styled.div`
  ${({ isMobileView }) => !isMobileView && css`
    background: ${props => props.theme.colors.gray};
    border-radius: 0 0 var(--od-space-2) var(--od-space-2);
  `}
  display: flex;
  justify-content: center;
  padding: calc(2 * var(--od-x-space-2-5));
  max-height: calc(90vh - calc(15 * var(--od-x-space-2-5)));
  overflow: auto;
`
export const ProductInfoModalPreview = styled.div`
  max-inline-size: var(--od-x-pvw-modal-max);
  inline-size: 100%;
  block-size: 100%;
  border-radius: var(--od-space-2);
  position: relative;

  ${({ isMobileView }) => !isMobileView && css`
    background: ${props => props.theme.colors.backgroundPage};
  `}

  ${({ isMobileView }) => isMobileView && css`
    inline-size: var(--od-x-pvw-phone-width);
    block-size: var(--od-x-pvw-phone-height);
    background-image: url(${({ src }) => src});
    background-repeat: no-repeat;
    background-size: cover;
    background-position: center;
    padding: var(--od-space-3);
  `}
`
export const MobileContentMask = styled.div`
  ${({ isMobileView }) => isMobileView && css`
    -webkit-mask-image: url(${({ src }) => src});
    mask-image: url(${({ src }) => src});
    -webkit-mask-repeat: no-repeat;
    mask-repeat: no-repeat;
    -webkit-mask-position: center;
    mask-position: center;
    block-size: var(--od-x-pvw-phone-screen);
    overflow: auto;
    ::-webkit-scrollbar {
      width: 0;
    }
    background: ${props => props.theme.colors.backgroundPage};
  `}
`
export const ModalHeader = styled.div`
  padding: calc(2 * var(--od-x-space-2-5));
  svg {
    color: ${props => props.theme.colors.secundaryContrast};
    font-size: var(--od-font-size-3);
  }
`
export const WrapperImage = styled.div`
  position: relative;
`
export const SwiperWrapper = styled.div.attrs({ className: 'pdp-swiper' })`
  position: relative;
  inline-size: 100%;

  .mySwiper2 {
    height: calc(25 * var(--od-x-space-2-5));
    inline-size: 100%;
    .swiper-slide-active {
      border-radius: 0;
      img {
        border-radius: 0;
      }
    }
  }
  .swiper {
    inline-size: 100%;
    max-height: calc(50 * var(--od-x-space-2-5));
    margin-left: auto;
    margin-right: auto;
  }
  .swiper-slide {
    background-size: cover;
    background-position: center;
  }
  .product-thumb {
    box-sizing: border-box;
    padding: calc(1.5 * var(--od-x-space-2-5)) 0;
    margin: 0 var(--od-x-space-2-5);

    .swiper-slide {
      opacity: 0.8;
      border-radius: calc(3.8 * var(--od-x-space-half));
      height: calc(6 * var(--od-x-space-2-5));

      img {
        border-radius: calc(3.8 * var(--od-x-space-half));
      }
    }
    .swiper-slide-thumb-active {
      opacity: 1;
    }
  }
  .swiper-slide img {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }
  .swiper-button-next {
    background-image: url(${props => props.theme.images.icons.rightArrow});
    background-color: color-mix(in srgb, var(--od-ink-950) 20%, transparent);
    background-repeat: no-repeat;
    background-position: 55% center;
    width: var(--od-space-6);
    height: var(--od-space-6);
    border-radius: 50%;
  }
  .swiper-button-prev {
    background-image: url(${props => props.theme.images.icons.leftArrow});
    background-color: color-mix(in srgb, var(--od-ink-950) 20%, transparent);
    background-repeat: no-repeat;
    background-position: 45% center;
    width: var(--od-space-6);
    height: var(--od-space-6);
    border-radius: 50%;
  }
  .swiper-button-next::after, .swiper-button-prev::after {
    display: none;
  }
`
export const ProductInfo = styled.div`
  display: flex;
  flex-direction: column;
  inline-size: 100%;
  padding: 0;
  position: relative;

  h1 {
    font-weight: var(--od-font-weight-bold);
    font-size: calc(2 * var(--od-x-space-2-5));
    margin-top: 0;
    margin-bottom: calc(0.5 * var(--od-x-space-2-5));
  }

  .price-wrapper {
    display: flex;
    align-items: center;

    span {
      font-size: var(--od-font-size-2);
      margin-right: calc(0.5 * var(--od-x-space-2-5));
      ${props => props.theme?.rtl && css`
        margin-right: 0;
        margin-left: calc(0.5 * var(--od-x-space-2-5));
      `}
    }

    .price-discount {
      font-size: var(--od-font-size-1);
      color: ${props => props.theme.colors.lightGray};
    }
  }
  p {
    font-size: var(--od-x-type-ui-size);
    color: ${props => props.theme.colors.lightGray};
    margin-top: 0;
    margin-bottom: var(--od-x-space-2-5);
  }
`
export const ProductFormTitle = styled.div`
  overflow-wrap: break-word;
  margin: var(--od-x-space-2-5) calc(1.5 * var(--od-x-space-2-5));

  .price-discount {
    text-decoration: line-through;
  }
`
export const SkuContent = styled.div`
  display: flex;
  flex-direction: column;

  h2 {
    font-size: var(--od-font-size-3);
    font-weight: var(--od-font-weight-medium);
    margin-bottom: 0;
  }

  p {
    font-size: var(--od-font-size-2);
  }
`
export const Divider = styled.div`
  height: var(--od-x-space-1-5);
  background: ${props => props.theme.colors.secundary};
`
export const ProductEdition = styled.div`
  margin: var(--od-x-space-2-5) calc(1.5 * var(--od-x-space-2-5));
`
export const ProductTabContainer = styled.div.attrs({ className: 'pdp-tabs' })`
  border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};
  position: sticky;
  top: calc(5 * var(--od-x-space-2-5));
  background: ${props => props.theme.colors?.backgroundPage || 'var(--od-white)'};
  z-index: calc(var(--od-x-layer-chrome) - 100);

  /* from 769px its top is 20px above the scroller (product-desktop-preview.css) */
`
export const SectionTitle = styled.h3`
  text-transform: capitalize;
  font-size: var(--od-font-size-2);
  padding: calc(1.5 * var(--od-x-space-2-5)) 0;
  margin: 0;
  font-weight: var(--od-font-weight-semibold);
`
export const ProductComment = styled.div`
  display: flex;
  flex-direction: column;
  padding-bottom: calc(5 * var(--od-x-space-2-5));

  p {
    font-weight: var(--od-x-pvw-weight);
    margin-bottom: calc(0.5 * var(--od-x-space-2-5));
  }
`
export const Tabs = styled.div`
  display: flex;
`

export const Tab = styled.div`
  ${props => props.theme?.rtl
? css`
    padding: calc(0.5 * var(--od-x-space-2-5)) 0 calc(0.5 * var(--od-x-space-2-5)) var(--od-x-space-2-5);
  `
: css`
    padding: calc(0.5 * var(--od-x-space-2-5)) var(--od-x-space-2-5) calc(0.5 * var(--od-x-space-2-5)) 0;
  `}
  cursor: pointer;
  font-size: var(--od-font-size-1);
  ${({ active }) => active
? css`
    color: ${props => props.theme.colors.headingColor};
    font-weight: var(--od-font-weight-semibold);
    border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.headingColor};
  `
: css`
    color: ${props => props.theme.colors.lightGray};
  `}
`
export const WrapperIngredients = styled.div`
  ${({ isProductSoldout }) => isProductSoldout && css`
    border-radius: var(--od-x-space-2-5);
    pointer-events: none;
    background: var(--od-x-pvw-soldout);
  `}
`
export const IngredientContainer = styled.div`
  display: flex;
  align-items: center;

  input {
    transform: scale(0.9);
  }

  > span {
    color: ${props => props.theme.colors.lightGray};
    font-size: var(--od-font-size-1);
    ${props => props.theme.rtl
? css`
      margin-right: var(--od-space-2);
    `
: css`
      margin-left: var(--od-space-2);
    `}
  }
`
export const OptionContainer = styled.div`
  &.error {
    background-color: var(--od-x-pvw-warning-bg);
  }
`
export const OptionWrapHeader = styled.div`
  padding: calc(1.5 * var(--od-x-space-2-5)) 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: ${props => props.theme.colors?.backgroundPage || 'var(--od-white)'};
`
export const OptionTitleContainer = styled.div`
  margin: 0;
  text-overflow: ellipsis;
  overflow: hidden;
  white-space: nowrap;
  inline-size: 70%;
  display: flex;
  align-items: center;

  *:first-child {
    margin-right: var(--od-space-2);
  }
`
export const OptionTitle = styled.h3`
  font-size: var(--od-font-size-2);
  display: flex;
  flex-direction: column;
  margin-bottom: 0;

  span {
    &:not(:first-child) {
      color: ${props => props.theme.colors.grayTextColor};
      font-size: var(--od-font-size-1);
      font-weight: var(--od-font-weight-regular);
    }
  }
`
export const OptionFlag = styled.span`
  font-size: var(--od-font-size-1);
  margin: 0;
  text-transform: capitalize;
  color: var(--od-x-pvw-flag);
  font-weight: var(--od-font-weight-medium);
`
export const OptionThumbnail = styled.div`
  display: inline-block;
  border-radius: var(--od-space-2);
  background-image: url(${({ src }) => src});
  background-repeat: no-repeat, repeat;
  width: calc(4 * var(--od-x-space-2-5));
  height: calc(4 * var(--od-x-space-2-5));
  background-size: cover;
  object-fit: cover;
  background-position: center;
  justify-content: center;
  align-items: center;
`
export const WrapperSubOption = styled.div`
  border-radius: var(--od-x-space-2-5);
  &.error {
    background-color: var(--od-x-pvw-flag-soft);
  }
  &.soldout {
    pointer-events: none;
    background-color: var(--od-x-pvw-soldout);
  }
`
export const ProductSuboptionContainer = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: calc(0.5 * var(--od-x-space-2-5));
  cursor: pointer;

  -webkit-touch-callout: none;
    -webkit-user-select: none;
     -khtml-user-select: none;
       -moz-user-select: none;
        -ms-user-select: none;
            user-select: none;
`
// the facsimile's single choice: a native radio (it was a checkbox dressed as one), in the tenant's primary colour
export const PreviewRadio = styled.input.attrs({ type: 'radio' })`
  inline-size: var(--od-x-checkbox-box);
  block-size: var(--od-x-checkbox-box);
  margin: 0;
  accent-color: ${props => props.theme.colors.primary};
`
// the half / whole marks of a pizza-style option (they were BsCircleHalf and BsCircleFill icons): a ring, filled on its right half
// (data-half) or all over; `.reverse` turns the half to the left
export const PositionMark = styled.span`
  display: inline-flex;
  justify-content: flex-end;
  overflow: hidden;
  box-sizing: border-box;
  inline-size: var(--od-x-icon);
  block-size: var(--od-x-icon);
  border-width: var(--od-x-hairline);
  border-style: solid;
  border-color: var(--od-x-pvw-muted);
  border-radius: var(--od-radius-round);
  background: var(--od-x-pvw-muted);

  /* the half mark: the ring, and a fill over its right half */
  &[data-half] {
    background: transparent;
  }

  &[data-half]::after {
    content: '';
    inline-size: 50%;
    block-size: 100%;
    background: var(--od-x-pvw-muted);
  }

  &.selected {
    border-color: var(--od-action);
    background: var(--od-action);
  }

  &.selected[data-half] {
    background: transparent;
  }

  &.selected[data-half]::after {
    background: var(--od-action);
  }
`
export const IconControl = styled.div`
  transform: scale(0.9);
  display: flex;
  color: ${props => props.theme.colors.primary};
  margin-right: calc(0.5 * var(--od-x-space-2-5));
  ${props => props.theme?.rtl && css`
    margin-left: calc(0.5 * var(--od-x-space-2-5));
    margin-right: 0;
  `}
`
export const SubOptionThumbnail = styled.div`
  display: inline-block;
  border-radius: var(--od-space-2);
  background-image: url(${({ src }) => src});
  background-repeat: no-repeat, repeat;
  width: calc(3 * var(--od-x-space-2-5));
  height: calc(3 * var(--od-x-space-2-5));
  background-size: cover;
  object-fit: cover;
  background-position: center;
  justify-content: center;
  align-items: center;
`
export const SuoptionText = styled.div`
  flex: 1 1 auto;
  display: flex;
  font-weight: var(--od-x-pvw-weight);
  color: var(--od-x-pvw-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin: 0 calc(0.5 * var(--od-x-space-2-5));
  font-size: var(--od-font-size-1);

  div {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  span {
    margin-left: var(--od-x-space-2-5);
    font-weight: var(--od-font-weight-medium);
    color: ${props => props.theme.colors.primary};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    ${props => props.theme?.rtl && css`
      margin-left: 0;
      margin-right: var(--od-x-space-2-5);
    `}
  }
  label {
    margin: 0;
  }
`

export const QuantityControl = styled.div`
  display: flex;
  color: var(--od-x-pvw-text);
  align-items: center;
  font-weight: var(--od-x-pvw-weight);
  font-size: var(--od-font-size-1);
  margin: 0 calc(0.5 * var(--od-x-space-2-5));

  svg {
    color: ${props => props.theme.colors.primary};
    font-size: var(--od-font-size-3);
    margin-right: calc(1.5 * var(--od-x-space-half));
    ${props => props.theme?.rtl && css`
      margin-left: calc(1.5 * var(--od-x-space-half));
      margin-right: 0;
    `}
  }

  svg[disabled] {
    color: var(--od-x-pvw-muted);
  }

  svg:last-child {
    margin-left: calc(1.5 * var(--od-x-space-half));
    margin-right: 0;
    ${props => props.theme?.rtl && css`
      margin-right: calc(1.5 * var(--od-x-space-half));
      margin-left: 0;
  `}
  }
`

export const PositionControl = styled.div`
  display: flex;
  align-items: center;
  color: var(--od-x-pvw-muted);
  font-weight: var(--od-x-pvw-weight);
  font-size: var(--od-font-size-4);
  margin: 0 calc(0.5 * var(--od-x-space-2-5));

  span {
    margin-right: calc(1.5 * var(--od-x-space-half));
    ${props => props.theme?.rtl && css`
      margin-left: calc(1.5 * var(--od-x-space-half));
      margin-right: 0;
    `}
    &.reverse {
      transform: rotate(180deg);
    }

    &:last-child {
      margin-right: 0;
      ${props => props.theme?.rtl && css`
        margin-left: 0;
      `}
    }
  }
`
export const SuboptionPrice = styled.div`
  display: flex;
  white-space: nowrap;
  font-weight: var(--od-x-pvw-weight);
  font-size: var(--od-font-size-2);
  color: var(--od-x-pvw-text);
  margin-left: calc(0.5 * var(--od-x-space-2-5));
  ${props => props.theme?.rtl && css`
    margin-right: calc(0.5 * var(--od-x-space-2-5));
    margin-left: 0;
  `}
`
export const ProductActions = styled.div.attrs(({ isMobileView }) => ({ className: isMobileView ? 'pdp-actions pdp-actions-mobile' : 'pdp-actions' }))`
  display: flex;
  flex-direction: column;
  align-items: center;
  ${({ isMobileView }) => isMobileView
? css`
    padding: calc(1.5 * var(--od-x-space-2-5));
    button.add {
      padding: 0 calc(0.5 * var(--od-x-space-2-5));
    }
  `
: css`
    padding: var(--od-x-space-2-5) calc(1.5 * var(--od-x-space-2-5));
    button.add {
      padding: calc(0.5 * var(--od-x-space-2-5)) var(--od-x-space-2-5);
    }
  `}
  inline-size: 100%;
  z-index: calc(var(--od-x-layer-chrome) - 1);
  border-top: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};
  border-radius: 0 0 var(--od-space-2) var(--od-space-2);
  position: fixed;
  bottom: 0;
  right: 0;
  inline-size: 100%;
  background: ${props => props.theme.colors?.backgroundPage || 'var(--od-white)'};

  div.price {
    font-weight: var(--od-font-weight-semibold);
    font-size: var(--od-font-size-2);
  }

  div.incdec-control {
    inline-size: 50%;
    display: flex;
    justify-content: space-around;
    align-items: center;

    svg {
      width: calc(11 * var(--od-x-space-half));
      height: calc(11 * var(--od-x-space-half));
      cursor: pointer;
    }
  }
  div:last-child {
    inline-size: 100%;
    display: flex;
    align-items: center;
  }

  button:disabled,
  button.disabled,
  svg.disabled {
    opacity: 0.5;
  }

  svg.disabled {
    pointer-events: none;
  }

  button.add {
    inline-size: 90%;
    margin-top: var(--od-x-space-2-5);
    position: relative;
    font-size: var(--od-font-size-1);

    &.soldout {
      inline-size: 100%;
      pointer-events: none;
    }
  }

  /* from 577px it sticks, and from 1200px it is one row (product-desktop-preview.css) */
`
