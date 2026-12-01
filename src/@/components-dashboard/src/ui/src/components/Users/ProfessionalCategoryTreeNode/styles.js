import React from 'react'
import styled, { css } from 'styled-components'

// every value is a --od-* / --od-x-* token (the literal guard fails on anything else).
// The service checkbox is the Product Checkbox, so it has no styled wrapper here.
export const AccordionSection = styled.div`
${({ isParent }) => isParent && css`
  border-top-width: var(--od-x-hairline);
  border-top-style: solid;
  border-top-color: var(--od-border);
`}
`

const AccordionStyled = styled.div`
  appearance: none;
  background: none;
  border: 0;
  font-family: inherit;
  text-align: inherit;
  inline-size: 100%;
  cursor: pointer;
  transition: background-color var(--od-duration-slow) ease;

  .rotate {
    transform: rotate(180deg);
  }

  .accordion__icon {
    margin-inline-start: auto;
    transition: transform var(--od-duration-slow) ease;
  }

  &:focus-visible {
    outline-width: var(--od-focus-ring-width);
    outline-style: solid;
    outline-color: var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
    border-radius: var(--od-radius-control);
  }

  @media (pointer: coarse) {
    min-height: var(--od-x-target-coarse);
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

// `level` is the depth of the node: each level indents by one --od-space-5 step (start side, so RTL follows)
export const AccordionItem = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--od-x-space-1-5) 0;
  margin-inline-start: calc(var(--od-space-5) * ${({ level }) => level || 0});

  > div {
    display: flex;
    align-items: center;

    /* direct child only: the Product Checkbox draws its box with spans of its own */
    > span {
      font-size: var(--od-type-control-size);
      font-weight: var(--od-font-weight-semibold);
      margin: 0 var(--od-space-3);
    }
  }

  ${({ isProduct }) => isProduct && css`
    > div > span {
      font-weight: var(--od-font-weight-regular);
    }
  `}
`

export const AccordionContent = styled.div`
  overflow: hidden;
  transition: max-height var(--od-duration-slow) ease;
  inline-size: 100%;
`
