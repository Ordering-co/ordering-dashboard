import React from 'react'
import styled, { css } from 'styled-components'

export const AccordionSection = styled.div`
  inline-size: 100%;
`

const AccordionStyled = styled.div`
  cursor: pointer;
  inline-size: 100%;
  transition: background-color calc(var(--od-duration-base) + var(--od-duration-fast)) ease;

  .rotate {
    transform: rotate(90deg);
  }

  .accordion__icon {
    min-width: var(--od-x-icon);
    margin-right: var(--od-x-space-2-5);
    transition: transform calc(var(--od-duration-base) + var(--od-duration-fast)) ease;
    ${props => props.theme?.rtl && css`
      margin-left: var(--od-x-space-2-5);
      margin-left: initial;
    `}
  }
`

export const Accordion = (props) => {
  const style = {}
  return (
    <AccordionStyled
      {...props}
      style={style}
    >
      {props.children}
    </AccordionStyled>
  )
}

export const AccordionItem = styled.div`
  display: flex;
  align-items: center;
  padding: calc(var(--od-x-space-3-5) + var(--od-x-hairline)) var(--od-x-space-2-5);

  > div {
    display: flex;
    align-items: center;
    svg,
    img {
      ${props => props.theme?.rtl
? css`
        margin-left: var(--od-x-space-2-5);
      `
: css`
        margin-right: var(--od-x-space-2-5);
      `}
    }

    span {
      font-size: var(--od-type-control-size);
      font-weight: var(--od-font-weight-medium);
    }
  }

  ${({ isProduct }) => isProduct && css`
    > div {
      span {
        font-weight: var(--od-font-weight-regular);
      }
    }
  `}

  ${props => props.theme?.rtl
? css`
    margin-right: calc(${({ depth = 0 }) => depth} * 2 * var(--od-x-space-2-5));
  `
: css`
    margin-left: calc(${({ depth = 0 }) => depth} * 2 * var(--od-x-space-2-5));
  `}

  border-radius: var(--od-space-2);
  &:hover {
    background-color: ${props => props.theme.colors.secundary};
  }

  ${({ active }) => active && css`
    background-color: ${props => props.theme.colors.lightPrimary} !important;
    border: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
  `}
  ${({ isAccept }) => isAccept && css`
    border-radius: unset;
    border: var(--od-x-hairline) solid ${props => props.theme.colors.backgroundPage};
    border-top: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
  `}
  ${({ isBorderBottom }) => isBorderBottom && css`
    border-radius: unset;
    border: var(--od-x-hairline) solid ${props => props.theme.colors.backgroundPage};
    border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
  `}

  ${({ hasNotSubcategoriesAndPrincipal }) => hasNotSubcategoriesAndPrincipal && css`
    > div {
      position: relative;
      right: calc(2 * var(--od-x-space-2-5));
    }
  `}
  ${({ isLastCategory }) => isLastCategory && css`
    > div {
        position: relative;
        left: calc(var(--od-x-space-1-5) + var(--od-x-hairline));
      }
  `}
`

export const AccordionContent = styled.div`
  overflow: hidden;
  transition: max-height calc(var(--od-duration-slow) + var(--od-duration-base)) ease;
  inline-size: 100%;
`

export const CheckWrapper = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  .default {
    min-width: calc(5 * var(--od-x-space-2-5));
    inline-size: calc(6.5 * var(--od-x-space-2-5));
    text-align: center;
    > span.radio {
      cursor: pointer;
    }
    svg {
      inline-size: var(--od-x-icon);
      block-size: var(--od-x-icon);
      color: ${props => props.theme.colors.secundaryLight};
    }
  }
  ${props => props.disabled && css`
    div{
      pointer-events: none;
    }
  `}

  .checked {
    svg {
      color: ${props => props.theme.colors.primary};
    }
  }

`
