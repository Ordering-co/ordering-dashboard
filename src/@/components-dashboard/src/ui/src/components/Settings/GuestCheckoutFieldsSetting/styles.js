import styled, { css } from 'styled-components'

// every value is a --od-* / --od-x-* token (the literal guard fails on anything else). The order type is the Product
// SelectField and the information note is the Product Tooltip, so neither has a styled frame here.
export const CheckoutFieldsDetailsContainer = styled.div`
  padding: 0 var(--od-space-4);
  box-sizing: border-box;
  inline-size: 100%;
  overflow-x: hidden;
  ${({ avoidPadding }) => avoidPadding && css`
    padding: 0;
  `}
`

export const SelectWrapper = styled.div`
  margin-block-start: var(--od-space-5);
  margin-block-end: var(--od-space-4);
  inline-size: 100%;
`

export const Option = styled.span`
  text-transform: lowercase;
  &::first-letter {
    text-transform: uppercase;
  }
`

export const FieldContainer = styled.div`
  /* the Required, Status and Required with guest columns: 5rem (80 px at the root size), from the spacing steps */
  --odc-fields-col: calc(var(--od-space-7) + var(--od-space-6));
  display: flex;
  align-items: center;
  padding-block: var(--od-x-space-2-5);
  ${({ isHeader }) => isHeader && css`
    border-block-end-width: var(--od-x-hairline);
    border-block-end-style: solid;
    border-block-end-color: var(--od-border);
    margin-block-end: var(--od-space-4);
    > div {
      font-weight: var(--od-font-weight-bold);
      font-size: var(--od-type-control-size);
    }
  `}

  .name {
    flex: 1;
    min-inline-size: 0;
    font-size: var(--od-type-control-size);
  }

  .required,
  .status,
  .guest {
    flex: none;
    inline-size: var(--odc-fields-col);
    display: flex;
    justify-content: center;
    align-items: center;
  }
`

export const TitleWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-2);
  margin-block-end: var(--od-x-space-2-5);
  margin-inline-end: var(--od-space-6);

  h1 {
    font-weight: var(--od-font-weight-bold);
    font-size: var(--od-type-title-size);
    margin-block-end: 0;
  }
`

export const Note = styled.p`
  margin: 0 0 var(--od-space-2);
  font-size: var(--od-type-content-size);
  line-height: var(--od-x-leading-body);
  color: var(--od-x-text-subtle);
`
