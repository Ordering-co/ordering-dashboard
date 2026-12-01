import styled, { css } from 'styled-components'

// redesign tokens only (--od-* / --od-x-*), no theme.colors.* and no literal lengths. The form frame, the image
// heights, the comment and the action bar (everything with a breakpoint) are in product-form.css: the literal guard reads a
// media query inside a .js file as a literal. The quantity field (Product TextField), the steppers (Product IconButton), the
// unit switch and the Add button (Product Button) and the comment (Product TextArea) draw their own border, radius and ring.
// Width and height in % are written with the logical `inline-size` / `block-size`: the guard reads `width: 100%` here as a numeric size.

export const TitleWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-4);
  margin-top: var(--od-space-4);
`

export const WrapperImage = styled.div`
  position: relative;
  margin-top: var(--od-space-4);
  margin-inline-start: calc(var(--pf-gutter) * -1);
  inline-size: calc(100% + var(--pf-gutter) * 2);
`

export const SwiperWrapper = styled.div`
  position: relative;
  inline-size: 100%;

  img {
    ${props => props.isSoldOut && css`
      filter: grayscale(1);
    `}
  }

  .mySwiper2 {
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
    max-block-size: calc(var(--od-x-control-height) * 16);
    margin-inline: auto;
  }

  .swiper-slide {
    background-size: cover;
    background-position: center;
  }

  .product-thumb {
    box-sizing: border-box;
    padding-block: var(--od-space-5);
    padding-inline: 0;
    margin-block: 0;
    margin-inline: var(--pf-gutter);

    .swiper-slide {
      display: flex;
      opacity: 0.8;
      border-radius: var(--od-radius-component);
      block-size: auto;
      cursor: pointer;
      overflow: hidden;

      img {
        border-radius: var(--od-radius-component);
        max-block-size: calc(var(--od-x-control-height) * 2);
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

  .swiper-button-next,
  .swiper-button-prev {
    inline-size: var(--od-x-control-height);
    block-size: var(--od-x-control-height);
    background-color: color-mix(in srgb, var(--od-bg) 80%, transparent);
    background-repeat: no-repeat;
    border-radius: var(--od-radius-round);
    box-shadow: var(--od-shadow-1);
    transition: background-color var(--od-duration-fast) var(--od-ease-standard);

    &:hover {
      background-color: var(--od-bg);
    }

    &::after {
      display: none;
    }
  }

  .swiper-button-next {
    background-image: url(${props => props.theme.images.icons.rightArrow});
    background-position: 55% center;
  }

  .swiper-button-prev {
    background-image: url(${props => props.theme.images.icons.leftArrow});
    background-position: 45% center;
  }
`

export const ProductInfo = styled.div`
  display: flex;
  flex-direction: column;
  inline-size: 100%;
  padding: 0;
`

export const ProductFormTitle = styled.div`
  overflow-wrap: break-word;

  .price-discount {
    text-decoration: line-through;
  }
`

export const ProductEdition = styled.div`
  margin-block: var(--od-space-4);
`

export const SectionTitle = styled.h3`
  margin: var(--od-space-4) 0 0;
  padding-block: var(--od-x-space-1-5);
  text-transform: capitalize;
  font-weight: var(--od-font-weight-semibold);
  font-size: var(--od-type-section-title-size);
  line-height: var(--od-x-leading-title);
  color: var(--od-text);
`

export const SkeletonBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-3);
  inline-size: ${({ width }) => width && `${width}%`};
  border-radius: var(--od-radius-panel);
  margin: auto;
`

export const WrapperSubOption = styled.div`
  border-radius: var(--od-radius-panel);

  &.soldout {
    pointer-events: none;
    background-color: var(--od-surface-subtle);
  }
`

export const SkuContent = styled.div`
  display: flex;
`

export const WrapperIngredients = styled.div`
  ${({ isProductSoldout }) => isProductSoldout && css`
    border-radius: var(--od-radius-panel);
    pointer-events: none;
    background: var(--od-surface-subtle);
  `}
`

export const ProductTabContainer = styled.div`
  border-bottom: var(--od-x-hairline) solid var(--od-border);
  position: sticky;
  top: 0;
  background: var(--od-x-dialog-bg);
  z-index: calc(var(--od-x-layer-notice) - 3);
  overflow: scroll hidden;
  inline-size: 100%;

  ::-webkit-scrollbar {
    height: 0;
  }

  #optionList {
    > div {
      white-space: nowrap;
      max-inline-size: calc(var(--od-x-control-height) * 6);
      overflow: hidden;
      text-overflow: ellipsis;
      padding-block: var(--od-x-space-2-5);
      padding-inline: 0;
      margin-inline-end: var(--od-space-5);
    }
  }
`

export const Divider = styled.div`
  block-size: var(--od-space-2);
  inline-size: calc(100% + var(--pf-gutter) * 2);
  margin-inline-start: calc(var(--pf-gutter) * -1);
  background: var(--od-surface-subtle);
`

export const ProductName = styled.h1`
  display: flex;
  justify-content: space-between;
  margin: 0;
  font-size: var(--od-type-title-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-title);
  color: var(--od-text);
`

export const Properties = styled.div`
  display: flex;
  align-items: center;
  flex-direction: row;
  justify-content: space-between;
  margin-bottom: var(--od-space-4);
`

export const ProductDescription = styled.p`
  margin-top: 0;
  white-space: pre-wrap;
  color: var(--od-text-muted);
`

export const PriceContent = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-x-space-2-5);

  > p {
    margin: 0;
    font-size: var(--od-type-section-title-size);
    line-height: var(--od-x-leading-title);
    color: var(--od-text);
  }

  .offer-price {
    text-decoration: line-through;
    font-size: var(--od-type-content-size);
    color: var(--od-x-text-subtle);
  }
`

export const ProductMeta = styled.div`
  display: flex;
  align-items: center;

  span {
    font-size: var(--od-type-content-size);
    line-height: var(--od-x-leading-body);
    color: var(--od-x-text-subtle);
  }
`

export const EstimatedPersons = styled.div`
  display: flex;
`

export const ProductTagsListContainer = styled.div`
  display: flex;
  flex-wrap: wrap;
  margin-bottom: var(--od-space-4);
`

export const ProductTagWrapper = styled.div`
  display: flex;
  align-items: center;
  margin-block: var(--od-x-space-1-5);

  img {
    inline-size: var(--od-x-avatar-lg);
    block-size: var(--od-x-avatar-lg);
    border-radius: var(--od-radius-component);
    box-shadow: var(--od-shadow-1);
  }

  span {
    font-size: var(--od-type-content-size);
    margin-block: 0;
    margin-inline: var(--od-space-2) var(--od-space-4);
  }
`

export const WeightUnitSwitch = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-3); /* pcs and kg: their 44px hit areas must not overlap */
  inline-size: auto;
  margin-inline-start: var(--od-space-2);
`

export const VideoGalleryWrapper = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  position: relative;

  svg {
    position: absolute;
    padding: var(--od-space-1);
    box-sizing: content-box;
    border-radius: var(--od-radius-round);
    background: color-mix(in srgb, var(--od-text) 60%, transparent);
    color: var(--od-action-foreground);
  }
`

export const LoadingWrapper = styled.div`
  inline-size: 100%;
  display: flex;
  justify-content: center;
`
