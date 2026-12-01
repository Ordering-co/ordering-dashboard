import React from 'react'
import styled from 'styled-components'
import { IconButton } from '../../Shared/Product'
import { minWidth } from '../../../../../utils/breakpoints'

// 411 and 481 are the widths this row already changes layout at (the list also reads 410 in index.js).
const COMPACT_UP = minWidth(411)
const MEDIUM_UP = minWidth(481)

export const AccordionSection = styled.div`
  display: flex;
  flex-direction: column;
  inline-size: 100%;
  padding: var(--od-x-space-2-5) 0;
  min-width: 0;
  color: var(--od-text);
`

const AccordionStyled = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  transition: background-color var(--od-duration-base) var(--od-ease-standard);
  min-width: 0;

  @media ${COMPACT_UP} {
    flex-direction: row;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }

`

export const Accordion = (props) => {
  const style = props.isValid ? undefined : { opacity: '0.5' }
  return (
    <AccordionStyled
      {...props}
      style={style}
    >
      {props.children}
    </AccordionStyled>
  )
}

export const WrapperProductImage = styled.div`
  max-width: var(--od-x-profile-avatar);
  max-height: var(--od-x-profile-avatar);
  height: var(--od-x-profile-avatar);
  width: var(--od-x-profile-avatar);
  border-radius: var(--od-radius-component);
  flex: 0 0 auto;
`

const ProductImageStyled = styled.div`
  display: flex;
  inline-size: 100%;
  block-size: 100%;
  box-sizing: border-box;
  position: relative;
  background-repeat: no-repeat, repeat;
  background-size: contain;
  object-fit: cover;
  background-position: center;
  border-radius: var(--od-radius-panel);
`

export const ProductImage = (props) => {
  return (
    <ProductImageStyled
      {...props}
      style={{ backgroundImage: `url(${props.bgimage})` }}
    >
      {props.children}
    </ProductImageStyled>
  )
}

export const ContentInfo = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: center;
  text-transform: capitalize;
  margin-inline-start: var(--od-x-space-2-5);
  min-width: 0;
  inline-size: 100%;

  @media ${COMPACT_UP} {
    inline-size: 80%;
  }

  h3 {
    font-size: var(--od-type-content-size);
    margin: 0;
    font-weight: var(--od-font-weight-regular);
    color: var(--od-text);
    overflow-wrap: anywhere;
  }

  > .mobile-product-summary {
    display: flex;
    justify-content: space-between;
    margin: 0;

    p {
      margin: 0;
      font-size: var(--od-type-identifier-size);
      font-family: var(--od-type-identifier-font);
      font-variant-ligatures: var(--od-type-identifier-ligatures);
      direction: ltr;
      unicode-bidi: isolate;
    }

    > div {
      display: flex;
      gap: var(--od-space-3); /* Edit, Delete and Collapse: their 44px hit areas must not overlap */
    }
  }

`

export const AccordionContent = styled.div`
  overflow: hidden;
  transition: max-height var(--od-duration-base) var(--od-ease-standard);
  inline-size: 100%;
  margin: auto;
  min-width: 0;

  @media ${MEDIUM_UP} {
    inline-size: 80%;
  }

  @media print {
    margin-block-start: var(--od-space-4);
    max-height: none !important;
    overflow: visible;
    break-inside: avoid;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`

export const AccordionText = styled.div`
  font-weight: var(--od-font-weight-regular);
  font-size: var(--od-type-content-size);
  padding: var(--od-space-4);
`

export const ProductComment = styled.div`
  padding-inline-start: var(--od-space-6);
  p {
    font-weight: bold;
    margin: 0;
  }

  h3 {
    font-size: var(--od-type-content-size);
    font-weight: normal;
    text-transform: capitalize;
    margin-block: 0;
    margin-inline: var(--od-space-6) var(--od-space-4);
    display: -webkit-box;
    line-height: var(--od-x-leading-body);
    overflow-wrap: anywhere;
  }
`

export const ProductInfo = styled.div`
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;

  h1,
  h3 {
    font-size: var(--od-type-content-size);
  }

  p {
    font-size: var(--od-type-identifier-size);
    font-family: var(--od-type-identifier-font);
    font-variant-ligatures: var(--od-type-identifier-ligatures);
    direction: ltr;
    unicode-bidi: isolate;
    margin: 0 var(--od-x-space-1-5);
  }

  @media ${COMPACT_UP} {
    inline-size: 80%;
  }

  @media ${MEDIUM_UP} {
    inline-size: 70%;
  }
`

export const ProductError = styled.div`
  inline-size: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;

  span {
    font-size: var(--od-type-content-size);
    text-align: center;
  }

  @media ${COMPACT_UP} {
    inline-size: 35%;

    span {
      text-align: end;
    }
  }
`

export const ProductActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: var(--od-space-1);
  position: relative;
  z-index: var(--od-x-layer-raised);
`

export const ProductActionsEdit = styled(IconButton)``

export const ProductActionsDelete = styled(IconButton)`
  .odc-icon {
    color: var(--od-danger-functional);
  }
`

export const ProductPriceSection = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  min-width: 0;
`

export const ProductPrice = styled.div`
  inline-size: 100%;
  display: flex;
  justify-content: flex-end;

  span {
    font-size: var(--od-type-identifier-size);
    color: var(--od-text);
    font-weight: var(--od-font-weight-medium);
    font-family: var(--od-type-identifier-font);
    font-variant-ligatures: var(--od-type-identifier-ligatures);
    direction: ltr;
    unicode-bidi: isolate;
  }
`

// The chevron points up while the row is open and turns when it closes (it was the .rotate class on the glyph).
export const ProductAccordionToggle = styled(IconButton)`
  .odc-icon {
    color: var(--od-text-muted);
    transition: transform var(--od-duration-base) var(--od-ease-standard);
  }

  &[aria-expanded='false'] .odc-icon {
    transform: rotate(180deg);
  }

  @media (prefers-reduced-motion: reduce) {
    .odc-icon {
      transition: none;
    }
  }
`

export const ProductSelect = styled.select`
  max-width: var(--od-x-profile-avatar);
  height: var(--od-x-target-coarse);
  border: 0;
  background-color: transparent;
  font-size: var(--od-type-control-value-size);
  outline: none;
  margin-inline-start: var(--od-x-space-1-5);
  color: var(--od-text);

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }
`

export const ProductNotAvailable = styled.span`
  color: var(--od-danger-functional);
`

export const ProductOptionsList = styled.ul`
  list-style-type: none;

  .suboption {
    margin-inline-start: calc(var(--od-space-5) * -1);
  }

  p:nth-child(1) {
    margin-bottom: 0;
  }

  p {
    font-weight: var(--od-font-weight-regular);
    margin: 0;
    color: var(--od-text-muted);
    font-size: var(--od-type-secondary-size);
  }

  li span {
    color: var(--od-text-muted);
    font-size: var(--od-type-secondary-size);
    overflow-wrap: anywhere;
  }

  li.ingredient {
    padding-inline-start: var(--od-space-3);
  }
`

export const ProductQuantity = styled.span`
  display: flex;
  font-size: var(--od-type-identifier-size);
  font-family: var(--od-type-identifier-font);
  font-variant-ligatures: var(--od-type-identifier-ligatures);
  direction: ltr;
  unicode-bidi: isolate;
  p {
    margin: 0 var(--od-x-space-1-5);
  }
  margin-block: 0;
  margin-inline: var(--od-space-4) var(--od-x-space-2-5);
`
export const ScheduleInfoWrapper = styled.div`
  width: calc(100% - var(--od-x-profile-avatar) - var(--od-x-space-half));
  box-sizing: border-box;
  h3 {
    margin: 0;
    font-size: var(--od-type-content-size);
    overflow-wrap: anywhere;
    white-space: normal;
    color: var(--od-text);
  }
  padding-inline-start: var(--od-x-space-2-5);
`

export const ScheduleInfo = styled.div`
  span {
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-identifier-size);
    font-family: var(--od-type-identifier-font);
    font-variant-ligatures: var(--od-type-identifier-ligatures);
    direction: ltr;
    unicode-bidi: isolate;
    line-height: var(--od-x-leading-ui);
  }
`
