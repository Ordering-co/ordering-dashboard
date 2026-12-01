import styled, { css } from 'styled-components'

// The wide layouts (@media) are in product-extra-options.css: a breakpoint cannot be a var().
// The lengths this panel always had, exact over the scale: 20 = 24 - 4, 30 = 24 + 6, 15 = 16 - 1, 13 = 12 + 1 (inline in the border), 5 = 4 + 1, 8 = 6 + 2.
const px20 = 'calc(var(--od-space-5) - var(--od-space-1))'
const px30 = 'calc(var(--od-space-5) + var(--od-x-space-1-5))'
const px15 = 'calc(var(--od-space-4) - var(--od-x-hairline))'
const px5 = 'calc(var(--od-space-1) + var(--od-x-hairline))'
const radius8 = 'calc(var(--od-radius-component) + var(--od-x-space-half))'

export const MainContainer = styled.div`
  overflow: auto;
  transition: calc(var(--od-duration-fast) * 2.5);

  > button {
    margin: ${px20} 0;
  }
`

export const OptionsContainer = styled.div`
  padding: ${px20};
`

export const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;

  > input {
    background-color: transparent;
    border: none;
    outline: none;
    font-size: var(--od-type-title-size);
    font-weight: var(--od-font-weight-bold);
    padding: 0;
    margin: ${px5} 0;
  }

  > div {
    display: flex;
    align-items: center;
  }
`

export const OptionNameContainer = styled.div`
  flex: 1;
  display: flex;
  align-items: center;
  inline-size: 70%;
  margin: var(--od-space-3) 0;
  font-size: var(--od-type-content-size);
  > input {
    flex: 1;
    height: var(--od-x-control-height);
    width: var(--od-x-control-height);
    padding: ${px5};
    border: none;
    outline: none;
    background: ${props => props.theme.colors?.backgroundPage || 'var(--od-bg)'};
    margin-inline-start: ${px5};

    &:focus {
      border: var(--od-x-hairline) dashed ${props => props.theme.colors.lightGray};
    }
    &:read-only {
      background-color: var(--od-surface-subtle);
      cursor: not-allowed;
    }
  }

  border-inline-end: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};
  margin-inline-end: ${px20};

  ${({ isHeader }) => isHeader && css`
    font-size: var(--od-type-secondary-size);
    font-weight: var(--od-font-weight-bold);
    border-inline-end: none;
  `}
`

export const OptionImage = styled.div`
  width: ${px30};
  height: ${px30};
  min-width: ${px30};
  border-radius: ${radius8};
  overflow: hidden;
  box-shadow: var(--od-shadow-1);
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  background: ${props => props.theme.colors.borderColor};
  margin-inline-end: ${px15};

  img {
    inline-size: 100%;
    border-radius: ${radius8};
    block-size: 100%;
    object-fit: cover;
    overflow: hidden;
  }

  svg {
    inline-size: var(--od-x-icon-md);
    block-size: var(--od-x-icon-md);
    color: var(--od-x-text-subtle);
  }
`

export const AddOptionForm = styled.form`
  display: flex;
  align-items: center;
  border-top: calc(var(--od-space-3) + var(--od-x-hairline)) solid ${props => props.theme.colors.borderColor};
  border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};

  > input {
    width: var(--od-x-extra-qty-col);
    height: var(--od-x-control-height);
    padding: ${px5};
    border: none;
    outline: none;
    font-size: var(--od-type-control-value-size);
    background: ${props => props.theme.colors?.backgroundPage || 'var(--od-bg)'};

    &:focus {
      border: var(--od-x-hairline) dashed ${props => props.theme.colors.lightGray};
    }
  }
`
export const OptionsList = styled.div`
`
export const OptionItem = styled.div`
  cursor: pointer;
  display: flex;
  align-items: center;
  border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};

  ${({ isHeader }) => !isHeader && css`
    cursor: pointer;
    &:hover {
      background-color: ${props => props.theme.colors.lightPrimary};
    }
  `}
  ${({ active }) => active && css`
    background-color: ${props => props.theme.colors.lightPrimary};
    border-top: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
    border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
  `}

  ${({ isDragOver }) => isDragOver && css`
    border-top: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
  `}

  ${({ isBorderBottom }) => isBorderBottom && css`
    border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
  `}
`
export const MinimumPurchase = styled.div`
  min-width: var(--od-x-extra-qty-col);
  font-size: var(--od-type-content-size);
  ${({ isHeader }) => isHeader && css`
    font-size: var(--od-type-secondary-size);
    font-weight: var(--od-font-weight-bold);
  `}
`
export const MaxPurchase = styled.div`
  min-width: var(--od-x-extra-qty-col);
  font-size: var(--od-type-content-size);
  ${({ isHeader }) => isHeader && css`
    font-size: var(--od-type-secondary-size);
    font-weight: var(--od-font-weight-bold);
  `}
`
export const ArrowWrpper = styled.div`
  width: ${px30};
  display: flex;
  align-items: center;
  justify-content: flex-end;
  svg {
    inline-size: var(--od-x-icon-xs);
    block-size: var(--od-x-icon-xs);
    color: ${props => props.theme.colors.secundaryLight};
    margin: 0 ${px5};
  }
`
export const DragImageWrapper = styled.div`
  img {
    margin-inline-end: var(--od-x-space-2-5);
    &:hover {
      cursor: grab;
    }
  }
`
