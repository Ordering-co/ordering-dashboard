import React from 'react'
import styled, { css } from 'styled-components'
import './product-item-accordion.css'

// redesign every value reads --od-*. The @media blocks are in product-item-accordion.css (a breakpoint is a literal only CSS may
// hold). Logical properties replace the RTL blocks that held px (RTL comes from the root `dir`, the same source as theme.rtl). Sizes the scale
// has no step for are written from its steps, so the pixels do not move: 20 = 16 + 4, 40 = 32 + 8; the product image goes from 55 to 56
// (24 + 32), and 62 to 64. The 20px glyph sizes use the release steps, not --od-x-icon-md: they are fixed sizes that the harness of
// the batch (release tokens only) has to measure.
const SPACE_20 = 'calc(var(--od-space-4) + var(--od-space-1))'
const SPACE_40 = 'calc(var(--od-space-6) + var(--od-space-2))'
const THUMB = 'calc(var(--od-space-5) + var(--od-space-6))'

export const AccordionSection = styled.div`
  display: flex;
  flex-direction: column;
  inline-size: 100%;
  padding-block: var(--od-x-space-2-5);
  color: var(--od-text);
`

const AccordionStyled = styled.div.attrs({ className: 'odc-pia-accordion' })`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  transition: background-color var(--od-duration-slow) var(--od-ease-standard);

  .rotate {
    transform: rotate(180deg);
  }

  .accordion__icon {
    margin-left: auto;
    transition: transform var(--od-duration-slow) var(--od-ease-standard);
    ${props => props.theme?.rtl && css`
      margin-right: auto;
      margin-left: initial;
    `}
  }

`

export const Accordion = (props) => {
  // Same shape as the already-migrated twin in Orders/ProductItemAccordion, and
  // for the reason section 4.1 gives: where the declaration is the same, the two
  // copies take the same treatment. A mutated `const style = {}` is a binding the
  // engine cannot resolve, so the expression stays ungoverned and no guard can
  // pin it; a constant one is pinned like its twin. Behaviour is unchanged —
  // `style={{}}` and `style={undefined}` render identically, and the invalid
  // branch still sets the same opacity.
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

export const WrapperProductImage = styled.div.attrs({ className: 'odc-pia-image' })`
  max-inline-size: ${THUMB};
  max-block-size: ${THUMB};
  block-size: ${THUMB};
  inline-size: ${THUMB};
  border-radius: var(--od-radius-component);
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

export const ContentInfo = styled.div.attrs({ className: 'odc-pia-content-info' })`
  display: flex;
  flex-direction: column;
  justify-content: center;
  /* : no text-transform: the product reads as in the queue row («10 ct Chick-fil-A»), as the business wrote it */
  margin-inline-start: var(--od-x-space-2-5);
  inline-size: 100%;

  h3 {
    font-size: var(--od-type-content-size);
    margin: 0;
    font-weight: var(--od-font-weight-regular);
    color: ${props => props.theme.colors.headingColor};
  }

  /* redesign  (row 15): the price under the name at <= 410px starts where the name does */
  .mobile-product-price {
    justify-content: flex-start;
  }

  span {
    display: flex;
    justify-content: space-between;
    margin: 0;

    p {
      margin: 0;
      font-size: var(--od-font-size-2);
    }

    div {
      display: flex;

      span {
        block-size: calc(var(--od-space-4) + var(--od-space-1));
        svg {
          font-size: calc(var(--od-space-4) + var(--od-space-1));
          &:nth-child(1) {
            margin-inline-end: var(--od-space-1);
          }
        }
      }
    }
  }
`

export const AccordionContent = styled.div.attrs({ className: 'odc-pia-accordion-content' })`
  overflow: hidden;
  transition: max-height var(--od-duration-slow) var(--od-ease-standard);
  inline-size: 100%;
  margin: auto;

  @media print {
    margin-block-start: var(--od-space-5);
  }
`

export const AccordionText = styled.div`
  font-weight: var(--od-font-weight-regular);
  font-size: var(--od-type-content-size);
  padding: var(--od-space-4);
`

export const ProductComment = styled.div`
  padding-inline-start: ${SPACE_40};
  p {
    font-weight: var(--od-font-weight-bold);
    margin: 0;
  }

  h3 {
    font-size: var(--od-type-content-size);
    font-weight: var(--od-font-weight-regular);
    /* : as written (no text-transform), as in the queue row */
    margin: 0;
    margin-inline-start: ${SPACE_40};
    margin-inline-end: ${SPACE_20};
    display: -webkit-box;
    line-height: var(--od-x-leading-body);
  }
`

export const ProductInfo = styled.div.attrs({ className: 'odc-pia-product-info' })`
  display: flex;
  align-items: center;
  flex: 1;

  h1,
  h3 {
    font-size: var(--od-type-content-size);
  }

  p {
    font-size: var(--od-type-identifier-size);
    margin: 0 var(--od-space-1);
  }
`

export const ProductError = styled.div.attrs({ className: 'odc-pia-product-error' })`
  inline-size: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;

  span {
    font-size: var(--od-type-content-size);
    text-align: center;
  }
`

export const ProductActions = styled.div`
  display: flex;
  justify-content: flex-end;
`

export const ProductActionsEdit = styled.span`
  svg {
    font-size: calc(var(--od-space-4) + var(--od-space-1));
    margin-inline-end: var(--od-space-1);
    cursor: pointer;
  }
`

export const ProductActionsDelete = styled(ProductActionsEdit).attrs({ className: 'odc-pia-actions-delete' })`
  display: none;
  svg {
    margin-inline-end: 0;
  }
`

export const ProductPriceSection = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
`

export const ProductPrice = styled.div`
  inline-size: 100%;
  display: flex;
  justify-content: flex-end;

  p,
  span {
    font-size: var(--od-type-identifier-size);
    color: ${props => props.theme.colors.headingColor};
  }

  span {
    font-weight: var(--od-font-weight-medium);
  }

  p {
    margin: 0 var(--od-space-1);
  }

  svg {
    cursor: pointer;
  }
`

export const ProductSelect = styled.select`
  max-inline-size: ${THUMB};
  block-size: var(--od-space-7);
  border: 0;
  background-color: transparent;
  font-size: var(--od-type-control-value-size);
  outline: none;
  margin-inline-start: var(--od-space-1);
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
    color: ${props => props.theme.colors.lightGray};
    font-size: var(--od-type-secondary-size);
  }

  li span {
    color: ${props => props.theme.colors.lightGray};
    font-size: var(--od-type-secondary-size);
  }

  li.ingredient {
    padding-inline-start: var(--od-space-4);
  }
`

export const ProductQuantity = styled.span`
  display: flex;
  p {
    margin: 0 var(--od-space-1);
  }
  margin-block: 0;
  margin-inline-start: ${SPACE_20};
  margin-inline-end: var(--od-x-space-2-5);
`
export const ScheduleInfoWrapper = styled.div`
  inline-size: calc(100% - ${THUMB} - var(--od-x-space-2-5));
  box-sizing: border-box;
  h3 {
    margin: 0;
    font-size: var(--od-type-content-size);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: ${props => props.theme.colors.headingColor};
  }
  padding-inline-start: var(--od-x-space-2-5);
`

export const ScheduleInfo = styled.div`
  span {
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-identifier-size);
    line-height: var(--od-x-leading-ui);
  }
`

// redesign (row 77): reason line under a dimmed unavailable row
// (no font-size of its own: it reads at the size of the line it sits under, like the Orders twin's ProductNotAvailable; the type roles are the coordinator's)
export const ProductUnavailableNote = styled(ProductNotAvailable)`
  padding-block-start: var(--od-x-space-half);
`
