import styled, { css } from 'styled-components'
import './product-details-advanced.css' // the FieldRow rules under a media query (the literal guard keeps breakpoints out of the templates)

export const PropertiesContainer = styled.form`
  label:first-child{
    margin-top: 0;
  }

  > input {
    inline-size: 100%;
  }

  > button {
    margin-top: calc(3 * var(--od-x-space-2-5));
  }
`

export const PropertyOption = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: calc(2 * var(--od-x-space-2-5));
  max-width: calc(30 * var(--od-x-space-2-5));
`

export const TypeSelectWrapper = styled.div`
  > div {
    max-inline-size: 100%;
    min-inline-size: 100%;
    padding: calc(1.75 * var(--od-x-space-half)) calc(1.5 * var(--od-x-space-2-5));
  }
`

export const EmptyWrapper = styled.div`
  text-align: center;
  padding: var(--od-space-5) 0;
  color: ${props => props.theme.colors?.disabled || 'var(--od-x-text-subtle)'};
  font-size: var(--od-x-type-ui-size);
`

export const Option = styled.div`
  font-size: var(--od-type-control-value-size);
  /* white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-inline-size: 95%; */
  ${({ padding }) => padding && css`
    padding: calc(0.5 * var(--od-x-space-2-5)) 0;
  `}
  ${({ isWeight }) => isWeight && css`
    font-weight: var(--od-font-weight-semibold);
  `}
`

export const OptionCenter = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  flex: 1;
  font-size: var(--od-type-control-value-size);
  font-weight: var(--od-font-weight-semibold);
  ${({ padding }) => padding && css`
    padding: calc(0.5 * var(--od-x-space-2-5)) 0;
  `}
  ${({ isWeight }) => isWeight && css`
    font-weight: var(--od-font-weight-semibold);
  `}
`

export const LabelCustom = styled.label`
  margin-top: calc(3 * var(--od-x-space-2-5));
  margin-bottom: var(--od-x-space-2-5);
  font-size: var(--od-type-control-size);
`

export const FieldRow = styled.div.attrs(({ fullWidth }) => ({ className: fullWidth ? 'od-pda-row od-pda-row-full' : 'od-pda-row' }))`
  display: flex;
  justify-content: space-between;
  flex-direction: column;
  label:first-child{
    margin-top: calc(3 * var(--od-x-space-2-5));
  }
  > div {
    inline-size: 100%;
    padding: 0;
  }

  /* from 576px the row is a row of two columns, or one when it is full width (product-details-advanced.css) */
`

export const InputContainer = styled.div`
  display: flex;
  flex-direction: column;
  max-inline-size: 100%;
  padding: 0 var(--od-x-space-2-5);

  &.growUnset {
    flex-grow: unset;
  }

  &.showWeight {
    inline-size: 40%;
  }
`
export const WeightWrapper = styled.div`
  display: flex;
  justify-content: space-between;

  input {
    inline-size: 55%;
  }

  .select {
    inline-size: 40%;
    padding-top: calc(1.75 * var(--od-x-space-half));
    font-size: var(--od-type-control-value-size);

    .list {
      padding-top: calc(3.5 * var(--od-x-space-half));
      padding-bottom: calc(3.5 * var(--od-x-space-half));
      margin-bottom: var(--od-x-space-2-5);
    }
  }
`
export const PropertyOptionWrapper = styled.div`
  display: block;
  margin-top: calc(3 * var(--od-x-space-2-5));
`
