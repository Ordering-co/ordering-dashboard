import React from 'react'
import styled, { css } from 'styled-components'
import { brandFocusRing, coarseHitArea } from '../../../styles/touchTarget'

export const AccordionSection = styled.div`
`

const AccordionStyled = styled.div`
  cursor: pointer;
  transition: background-color calc(var(--od-duration-slow) + var(--od-duration-base)) ease;

  .rotate {
    transform: rotate(180deg);
  }

  .accordion__icon {
    margin-left: auto;
    transition: transform calc(var(--od-duration-slow) + var(--od-duration-base)) ease;
    ${props => props.theme?.rtl && css`
      margin-right: auto;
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
  justify-content: space-between;
  padding: var(--od-x-space-1-5) 0;

  > div {
    display: flex;
    align-items: center;

    > span {
      font-size: var(--od-type-control-size);
      font-weight: var(--od-font-weight-semibold);
      margin: 0 var(--od-space-3);
    }
  }

  ${({ isProduct }) => isProduct && css`
    > div {
      > span {
        font-weight: var(--od-font-weight-regular);
      }
    }
  `}

  ${props => props.theme?.rtl
? css`
    margin-right: calc(${({ level }) => level} * (var(--od-space-4) + var(--od-space-1)));
  `
: css`
    margin-left: calc(${({ level }) => level} * (var(--od-space-4) + var(--od-space-1)));
  `}
`

// The category expander: a native button wrapping only the chevron, a sibling of the
// category checkbox (never nested in it). It resets to the bare glyph it replaced, so the
// row keeps its box: `display: flex` leaves no line box around the svg, and the font and
// colour are inherited like the bare svg's were.
export const AccordionToggle = styled.button.attrs({ type: 'button' })`
  appearance: none;
  display: flex;
  align-items: center;
  background: none;
  border: 0;
  padding: 0;
  margin: 0;
  color: inherit;
  font-family: inherit;
  font-size: inherit;
  line-height: inherit;
  text-align: inherit;
  cursor: pointer;
  ${brandFocusRing}
  ${coarseHitArea}
`

export const AccordionContent = styled.div`
  overflow: hidden;
  transition: max-height calc(var(--od-duration-slow) + var(--od-duration-base)) ease;
  inline-size: 100%;
`
