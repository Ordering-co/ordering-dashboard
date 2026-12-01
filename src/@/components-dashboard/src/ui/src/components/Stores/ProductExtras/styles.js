import styled, { css } from 'styled-components'

// The wide layout (@media) is in product-extras.css: a breakpoint cannot be a var().
// The lengths this list always had, exact over the scale: 20 = 24 - 4, 40 = 24 + 16, 5 = 4 + 1.
const px20 = 'calc(var(--od-space-5) - var(--od-space-1))'
const px40 = 'calc(var(--od-space-5) + var(--od-space-4))'
const px5 = 'calc(var(--od-space-1) + var(--od-x-hairline))'

export const MainContainer = styled.div`
  display: flex;
  block-size: 100%;
`

export const ProductExtrasContainer = styled.div`
  block-size: 100%;
  overflow-x: hidden;
  flex: 1;
`

export const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};
  padding-bottom: ${px20};
  inline-size: 100%;
  h1 {
    color: ${props => props.theme.colors.headingColor};
    font-size: var(--od-type-title-size);
    font-weight: var(--od-font-weight-bold);
    margin: 0;
  }

  button {
    margin-inline-end: ${px40};
  }
`
export const ExtraOption = styled.div`
  border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};
  padding: var(--od-space-3) 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;

  ${({ active }) => active && css`
    border-top: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
    border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
    background: ${props => props.theme.colors.lightPrimary};
  `}

  ${({ isDragOver }) => isDragOver && css`
    border-top: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
  `}

  ${({ isBorderBottom }) => isBorderBottom && css`
    border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
  `}

  &:hover {
    background: ${props => props.theme.colors.lightPrimary};
  }
`

export const CheckboxContainer = styled.div`
  display: flex;
  align-items: center;
`

export const MoreContainer = styled.div`
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
`

export const OptionNameWrapper = styled.div`
  display: flex;
  align-items: center;
  > span.name {
    font-size: var(--od-type-content-size);
    padding: 0 var(--od-x-space-2-5);
  }
  button {
    width: var(--od-x-target-fine);
    min-width: var(--od-x-target-fine);
    height: var(--od-x-target-fine);
  }
`

export const Details = styled.div`
  font-size: var(--od-type-content-size);
  color: ${props => props.theme.colors.primary};

  svg {
    margin: 0 ${px5};
    inline-size: var(--od-x-icon-xs);
    block-size: var(--od-x-icon-xs);
    color: ${props => props.theme.colors.secundaryLight};
  }
`

export const AddButtonWrapper = styled.div`
  padding: var(--od-space-3) 0;
`

export const ExtraAddForm = styled.form`
  display: flex;
  justify-content: space-between;
  align-items: center;

  input {
    inline-size: 100%;
    border: none;
    outline: none;
    border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};
    background: ${props => props.theme.colors?.backgroundPage || 'var(--od-bg)'};
    padding: var(--od-space-3) 0;

    &::placeholder {
      color: var(--od-x-text-subtle);
    }
    &:read-only {
      background-color: var(--od-surface-subtle);
      cursor: not-allowed;
    }
  }

  /* bugs E: «Add» keeps its width next to the full-width field */
  > button {
    flex-shrink: 0;
    margin-inline-start: var(--od-space-2);
  }
`
export const DragImageWrapper = styled.div`
  img {
    margin-inline-end: ${px20};
    &:hover {
      cursor: grab;
    }
  }
`
