import styled, { css } from 'styled-components'

// The controls of this form are the Product ones (fields, switches, buttons), which reach the 44px target on a phone by themselves
// (batch O, row 11, used to patch the legacy form here).
export const FormInput = styled.form``

export const ProductImage = styled.div`
  width: calc(20 * var(--od-x-space-2-5));
  height: calc(20 * var(--od-x-space-2-5));
  position: relative;
  border-radius: var(--od-space-2);
  overflow: hidden;
  cursor: -webkit-grab;
  cursor: grab;
  filter: drop-shadow(0 var(--od-x-hairline) var(--od-space-1) color-mix(in srgb, var(--od-ink-950) 10%, transparent));

  ${({ isEdit }) => !isEdit && css`
    pointer-event: none;
  `}

  img,
  div {
    inline-size: 100%;
    border-radius: var(--od-space-2);
    block-size: 100%;
    overflow: hidden;
  };

  img{
    object-fit: cover;
  }
`

export const SkeletonWrapper = styled.div`
  span {
    block-size: 100%;
  }
`
export const UploadImageIconContainer = styled.div`
  position: absolute;
  top: 0;
  background: color-mix(in srgb, var(--od-ink-950) 20%, transparent);
  ${({ small }) => small
? css`
    padding: var(--od-space-1);
  `
: css`
    padding: var(--od-space-2);
  `}
`

export const UploadImageIcon = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  flex-direction: column;
  color: var(--od-white);
  border: var(--od-x-hairline) dashed var(--od-white);
  span {
    margin: 0;
    text-align: center;
    font-size: var(--od-type-control-size);
  }

  svg {
    ${({ small }) => small
? css`
      width: calc(2.5 * var(--od-x-space-2-5));
      height: calc(2.5 * var(--od-x-space-2-5));
    `
: css`
      width: calc(4.5 * var(--od-x-space-2-5));
      height: calc(4.5 * var(--od-x-space-2-5));
    `}
  }
`

export const InputWrapper = styled.div`
  display: flex;
  flex-direction: column;
  margin-top: var(--od-space-5);
  justify-content: flex-end;

  label {
    color: ${props => props.theme.colors.headingColor};
    margin-bottom: var(--od-x-space-2-5);
    font-size: var(--od-type-control-size);
  }

  input,
  textarea {
    color: ${props => props.theme.colors.headingColor};
  }

  input::-webkit-outer-spin-button,
  input::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  input[type=number] {
    -moz-appearance: textfield;
  }
`

export const ActionsForm = styled.div`
  margin-top: calc(3 * var(--od-x-space-2-5));
  /* redesign SP-F2 (D2): Save stays at the foot of the panel's scroll area */
  position: sticky;
  bottom: 0;
  z-index: var(--od-x-layer-raised);
  padding-block: var(--od-space-3);
  background-color: var(--od-bg);
  border-block-start: var(--od-x-hairline) solid var(--od-border);
  display: flex;
  gap: var(--od-x-space-2-5);
`
export const InventoryWrapper = styled.div`
  display: flex;
  align-items: center;
  margin-top: calc(3.5 * var(--od-x-space-2-5));
`
export const RegularWrapper = styled.div`
  display: flex;
  align-items: center;
  margin-bottom: var(--od-x-space-2-5);
`
export const FieldRow = styled.div`
  display: flex;
  justify-content: space-between;

  > div {
    width: calc(50% - var(--od-x-space-2-5));
  }
`

export const ColorShapeWrapper = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
`

export const ColorWrapper = styled.div`
  margin-top: var(--od-space-5);

  > label {
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-control-size);
    margin-bottom: calc(3.5 * var(--od-x-space-half));
  }
`

export const ShapeWrapper = styled(ColorWrapper)`
  > label {
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-control-size);
  }
`

export const ShapeContentWrapper = styled.div`
  display: flex;
  align-items: center;
`

// the radio mark of a ribbon shape: a ring, with a dot inside when it is the chosen one (it was a Circle / RecordCircleFill icon)
export const ShapeRadio = styled.span`
  display: inline-grid;
  place-items: center;
  box-sizing: border-box;
  inline-size: var(--od-x-icon);
  block-size: var(--od-x-icon);
  border-width: var(--od-x-hairline);
  border-style: solid;
  border-color: var(--od-border-strong);
  border-radius: var(--od-radius-round);

  &[data-checked] {
    border-color: var(--od-action);
  }

  &[data-checked]::after {
    content: '';
    inline-size: var(--od-x-dot-lg);
    block-size: var(--od-x-dot-lg);
    border-radius: var(--od-radius-round);
    background: var(--od-action);
  }
`

export const ShapeBoxWrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;

  > div {
    width: calc(19 * var(--od-space-1));
    height: calc(9 * var(--od-space-1));
    border: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};
    margin-bottom: calc(1.5 * var(--od-x-space-2-5));
    transition: all 0.3s linear;
  }

  ${({ shapeRect }) => shapeRect && css`
     > div {
       border-radius: calc(3.8 * var(--od-x-space-half));
     }
    margin: 0 calc(2 * var(--od-x-space-2-5));
  `}

  ${({ round }) => round && css`
     > div {
       border-radius: calc(5 * var(--od-x-space-2-5));
     }
  `}

  ${({ active }) => active && css`
    > div {
      border: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
    }
  `}
`
