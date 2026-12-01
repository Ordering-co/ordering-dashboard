import React from 'react'
import styled, { css } from 'styled-components'
import { minWidth } from '../../../../../../utils/breakpoints'

// redesign tokens only (--od-* / --od-x-*), no theme.colors.* and no px. The card keeps its structure and its
// props; what changed is where each value comes from.
// The photo is two comfortable rows tall (88px, it was 86px) and the gutter between cards is two of the 10px steps (20px).
const MEDIA = 'calc(var(--od-x-row-comfortable) * 2)'
const GUTTER = 'calc(var(--od-x-space-2-5) * 2)'

export const CardContainer = styled.div`
  ${({ isShowAddButt }) => css`
    min-block-size: ${isShowAddButt
      ? `calc(${MEDIA} + var(--od-x-row-comfortable) + var(--od-space-5))`
      : `calc(${MEDIA} + var(--od-space-5))`};
  `}
  background: ${({ soldOut }) => soldOut ? 'var(--od-surface-subtle)' : 'var(--od-bg)'};
  border: var(--od-x-hairline) solid var(--od-border);
  padding: var(--od-x-space-2-5);
  border-radius: var(--od-radius-component);
  box-sizing: border-box;
  display: flex;
  align-items: center;
  flex-direction: column;
  cursor: pointer;
  position: relative;

  > div {
    display: flex;
    justify-content: space-between;
    ${({ theme }) => theme?.business_view?.components?.products?.components?.product?.components?.image?.position === 'right'
    ? css`
      flex-direction: row-reverse;
    `
    : css`
      flex-direction: row;
    `}
    align-items: center;
    inline-size: 100%;
  }

  button {
    inline-size: 100%;
    margin-block-start: var(--od-x-space-2-5);
    padding: var(--od-space-1);
  }
  ${({ productsRows }) => productsRows && css`
    inline-size: ${() => productsRows === 3 ? `calc(33% - ${GUTTER})` : `calc(50% - ${GUTTER})`};
    margin: var(--od-x-space-2-5) 0;

  `}
  ${({ productsRows }) => !productsRows && css`
    inline-size: 100%;
    margin: var(--od-x-space-2-5) 0;
    @media ${minWidth(576)} {
      margin: var(--od-x-space-2-5);
      inline-size: calc(100% - ${GUTTER});
    }

  ${({ isCartOnProductsList }) => isCartOnProductsList && css`
    @media ${minWidth(993)} {
      inline-size: calc(50% - ${GUTTER});
      margin: var(--od-x-space-2-5) ${GUTTER} var(--od-x-space-2-5) 0;
      ${props => props.theme?.rtl && css`
        margin: var(--od-x-space-2-5) 0 var(--od-x-space-2-5) ${GUTTER};
      `}
    }
  `}
  ${({ isCartOnProductsList }) => !isCartOnProductsList && css`
    @media ${minWidth(681)} {
      inline-size: calc(49% - ${GUTTER});
    }

    @media ${minWidth(1440)} {
      inline-size: calc(33% - ${GUTTER});
      margin: var(--od-x-space-2-5) ${GUTTER} var(--od-x-space-2-5) 0;
      ${props => props.theme?.rtl && css`
        margin: var(--od-x-space-2-5) 0 var(--od-x-space-2-5) ${GUTTER};
      `}
    }
  `}

  `}
`

export const SoldOut = styled.span`
  font-weight: var(--od-font-weight-bold);
  position: absolute;
  background: var(--od-surface-strong);
  padding: var(--od-x-space-1-5) var(--od-x-space-2-5);
  top: var(--od-space-2);
  border-radius: var(--od-radius-control) 0 0 var(--od-radius-control);
  right: 0;
  color: var(--od-text-inverse);
  font-size: var(--od-type-secondary-size);
  ${props => props.theme?.rtl && css`
    left: 0;
    right: initial;
  `}
  &:first-letter {
    text-transform: uppercase;
  }

  ${({ isBottom }) => isBottom && css`
    bottom: var(--od-space-2);
    top: initial;
  `}
`

export const CardInfo = styled.div`
  display: flex;
  flex-direction: column;
  min-block-size: ${MEDIA};
  ${({ isBgimage }) => css`
    inline-size: ${isBgimage ? `calc(100% - ${MEDIA} - var(--od-x-space-1-5))` : '100%'};
  `}
  > * {
    margin: var(--od-space-1);
  }
  p {
    color: var(--od-text-muted);
    text-align: left;
    font-size: var(--od-type-secondary-size);
    ${props => props.theme?.rtl && css`
      text-align: right;
    `}

    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    white-space: pre-wrap;
  }

  span {
    color: var(--od-text);
    font-size: var(--od-type-content-size);
  }

  ${({ oneLine }) => oneLine && css`
    p {
      -webkit-line-clamp: 1;
    }
  `}

`

export const WrapLogo = styled.div`
  position: relative;
  max-inline-size: ${MEDIA};
  max-block-size: ${MEDIA};
  block-size: ${MEDIA};
  ${({ isBgimage }) => isBgimage && css`
    inline-size: ${MEDIA};
  `}
  ${({ theme }) => theme?.business_view?.components?.products?.components?.product?.components?.image?.position === 'right'
    ? css`
    margin-left: var(--od-x-space-1-5);
  `
    : css`
    margin-right: var(--od-x-space-1-5);
  `}
  ${props => props.theme?.rtl && css`
    margin-right: var(--od-x-space-1-5);
    margin-left: 0;
  `}
`

export const WrapTags = styled.div`
  display: flex;
  margin-left: var(--od-x-space-2-5);
  margin-right: var(--od-x-space-2-5);
  overflow-x: auto;

  ${({ isBgimage }) => isBgimage && css`
    inline-size: calc(var(--od-x-avatar-lg) * 1.5);
  `}
  ${props => props.theme?.rtl && css`
    margin-right: var(--od-x-space-1-5);
    margin-left: 0;
  `}

  div {
    display: flex;
    margin: auto;
  }
  ::-webkit-scrollbar {
    display: none;
  }

  img {
    inline-size: var(--od-x-avatar-lg);
    block-size: var(--od-x-avatar-lg);
    margin-right: var(--od-x-space-1-5);
  }
`

const CardLogoStyled = styled.div`
  box-sizing: border-box;
  position: relative;
  background-repeat: no-repeat, repeat;
  background-size: cover;
  background-position: center;
  object-fit: cover;
  min-block-size: ${MEDIA};
  border-radius: var(--od-radius-panel);

  ${({ bgimage }) => bgimage && css`
    background-image: url(${bgimage});
  `}

  ${({ soldOut }) => soldOut && css`
    filter: brightness(70%);
  `}
`
export const CardLogo = (props) => {
  return (
    <CardLogoStyled {...props}>
      {props.children}
    </CardLogoStyled>
  )
}

export const PriceWrapper = styled.div`
  display: flex;
  align-items: center;

  .current-price {
    min-inline-size: calc(var(--od-x-avatar-lg) * 2);
  }
  .off-price {
    font-size: var(--od-type-secondary-size);
    color: var(--od-text-muted);
    margin-left: var(--od-x-space-1-5);
    text-decoration: line-through;
    ${({ isOffPrice }) => isOffPrice && css`
      min-inline-size: calc(var(--od-x-avatar-lg) * 1.5);
    `}
    ${props => props.theme.rtl && css`
      margin-right: var(--od-x-space-1-5);
      margin-left: 0;
    `}

    @media ${minWidth(1024)} {
      ${({ isOffPrice }) => isOffPrice && css`
        min-inline-size: calc(var(--od-x-avatar-lg) * 2);
      `}
    }
  }
`

export const RibbonBox = styled.div`
  position: absolute;
  padding: var(--od-x-space-half) var(--od-space-2);
  box-sizing: border-box;
  z-index: var(--od-x-layer-raised);
  color: var(--od-action-foreground);
  font-weight: var(--od-font-weight-regular);
  font-size: var(--od-type-secondary-size);
  line-height: var(--od-line-tight);
  top: calc(var(--od-space-1) * -1);
  right: calc(var(--od-space-1) * -1);
  background-color: var(--od-action);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  max-inline-size: calc(var(--od-x-row-comfortable) * 1.5);
  word-break: break-all;

  ${props => props.theme.rtl && css`
    left: calc(var(--od-space-1) * -1);
    right: initial;
  `}

  ${({ bgColor }) => bgColor && css`
    background-color: ${bgColor};
  `}

  ${({ isRoundRect }) => isRoundRect && css`
    border-radius: var(--od-radius-component);
  `}

  ${({ isCapsule }) => isCapsule && css`
    border-radius: var(--od-radius-round);
  `}
`

export const TitleWrapper = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;

  h3 {
    font-size: var(--od-type-content-size);
    font-weight: var(--od-font-weight-medium);
    text-align: left;
    color: var(--od-text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    margin: 0;
  }

  > span {
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    svg {
      color: var(--od-danger-functional);
      font-size: var(--od-x-icon);
    }
  }
`
