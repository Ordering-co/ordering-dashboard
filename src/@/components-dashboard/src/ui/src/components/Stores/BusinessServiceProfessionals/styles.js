import styled, { css } from 'styled-components'
import React from 'react'
import './business-service-professionals.css'

export const Container = styled.div`
  display: flex;
  block-size: 100%;
`

// from 576px it has a 20px padding, or none when hidden (business-service-professionals.css: a media query cannot live in this template)
export const InnerContainer = styled.div.attrs(({ isHide }) => ({
  className: isHide ? 'od-bsp-inner od-bsp-inner-hidden' : 'od-bsp-inner'
}))`
  ${({ isHide }) => isHide
? css`
    width: 0;
    overflow: hidden;
    flex: initial;
  `
: css`
    flex: 1;
  `}
  transition: calc(var(--od-duration-base) + var(--od-duration-fast));
`

export const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;

  h1 {
    font-size: var(--od-type-title-size);
    font-weight: var(--od-font-weight-bold);
    margin-top: 0;
    margin-bottom: calc(var(--od-x-space-3-5) + var(--od-space-1));
  }

  button {
    margin-bottom: calc(var(--od-x-space-3-5) + var(--od-space-1));
    block-size: var(--od-x-row-comfortable);
    margin-right: calc(4 * var(--od-x-space-2-5));

    ${props => props.theme.rtl && css`
      margin-left: calc(4 * var(--od-x-space-2-5));
      margin-right: 0;
    `}
  }
`

export const SearchWrapper = styled.div`
  margin-bottom: calc(3 * var(--od-x-space-2-5));
`

export const ProfessionalListWrapper = styled.div`
  margin-bottom: calc(2 * var(--od-x-space-2-5));

  #not-found-source {
    block-size: 100%;
  }
`

export const ProfessionalItemContainer = styled.div`
  display: flex;
  align-items: center;
  padding: var(--od-x-space-2-5) 0;
  border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};
  justify-content: space-between;
  transition: all calc(var(--od-duration-base) + var(--od-duration-fast)) linear;
  cursor: pointer;

  &:hover {
    background: ${props => props.theme.colors.secundary};
  }

  ${({ active }) => active && css`
    background: ${props => props.theme.colors.backgroundInfo};
    border-top: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
    border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
  `}

  > svg {
    inline-size: calc(var(--od-x-icon) + var(--od-x-space-half));
    block-size: calc(var(--od-x-icon) + var(--od-x-space-half));
    color: ${props => props.theme.colors.secundaryLight};
  }
`

export const CheckWrapper = styled.div`
  display: flex;
  align-items: center;

  span {
    svg {
      cursor: default !important;
      font-size: var(--od-x-icon);
      color: ${props => props.theme.colors.secundaryLight};

      &.active {
        color: ${props => props.theme.colors.primary};
      }
    }
  }

  > label {
    margin: 0;
    display: flex;
    align-items: center;
  }
`

export const WrapperImage = styled.div`
  max-inline-size: var(--od-x-row-image);
  max-block-size: var(--od-x-row-image);
  block-size: var(--od-x-row-image);
  inline-size: var(--od-x-row-image);
  ${({ isSkeleton }) => !isSkeleton && css`
    box-shadow: var(--od-x-image-shadow);
  `}
  border-radius: var(--od-x-radius-block);

  ${props => props.theme?.rtl
? css`
    margin-right: var(--od-x-hairline);
  `
: css`
    margin-left: var(--od-x-hairline);
  `}
`

const ImageStyled = styled.div`
  display: flex;
  inline-size: 100%;
  block-size: 100%;
  box-sizing: border-box;
  position: relative;
  background-repeat: no-repeat, repeat;
  background-size: cover;
  object-fit: cover;
  background-position: center;
  border-radius: var(--od-x-radius-block);
`
export const Image = (props) => {
  return (
    <ImageStyled
      {...props}
      style={{ backgroundImage: `url(${props.bgimage})` }}
    >
      {props.children}
    </ImageStyled>
  )
}

export const UserInfo = styled.div`
  margin-left: calc(var(--od-x-space-3-5) + var(--od-x-hairline));
  ${props => props.theme.rtl && css`
    margin-left: 0;
    margin-right: calc(var(--od-x-space-3-5) + var(--od-x-hairline));
  `}

  h3 {
    font-weight: var(--od-font-weight-medium);
    font-size: var(--od-type-content-size);
    line-height: calc(1.5 * var(--od-x-space-3-5));
    margin-top: 0;
    margin-bottom: var(--od-x-hairline);
  }
  p {
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-secondary-size);
    line-height: calc(1.5 * var(--od-x-space-2-5));
    margin: 0;
  }
`

export const AddBtn = styled.span`
  appearance: none;
  background: none;
  border: 0;
  font-family: inherit;
  text-align: inherit;
  font-weight: var(--od-font-weight-regular);
  font-size: var(--od-type-control-size);
  display: block;
  margin-top: calc(var(--od-x-space-3-5) + var(--od-x-hairline));
  cursor: pointer;
  user-select: none;
  color: ${props => props.theme.colors.lightGray};
  transition: color var(--od-duration-base) ease;

  &:hover {
    color: ${props => props.theme.colors.primary};
  }

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid ${props => props.theme?.ordering?.semantic?.action?.focus ?? props.theme.colors.primary};
    outline-offset: var(--od-focus-ring-offset);
    border-radius: ${props => props.theme?.ordering?.radius?.control ?? 'var(--od-radius-control)'};
  }

  @media (pointer: coarse) {
    min-height: ${props => props.theme?.ordering?.component?.density?.touchTargetMinimum ?? 'var(--od-touch-target-minimum)'};
    min-width: ${props => props.theme?.ordering?.component?.density?.touchTargetMinimum ?? 'var(--od-touch-target-minimum)'};
  }
`

export const BottomWrapper = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
`

export const WrapperPagination = styled.div`
  display: flex;
  align-items: center;
  margin-top: calc(var(--od-x-space-3-5) + var(--od-x-hairline));
`
