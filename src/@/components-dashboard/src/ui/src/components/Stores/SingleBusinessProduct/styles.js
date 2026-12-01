import styled, { css } from 'styled-components'

export const BusinessActionContainer = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: calc(var(--od-space-5) + var(--od-x-hairline));
`

export const SingleListBusinessContainer = styled.tbody`
  border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};
  cursor: pointer;
  transition: all calc(var(--od-duration-base) + var(--od-duration-fast));

  &:hover {
    background-color: ${props => props.theme.colors.lightPrimary};
  }

  ${({ active }) => active && css`
    background-color: ${props => props.theme.colors.lightPrimary};
    td {
      border-top: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
      border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
    }
  `}

  &:hover {
    .action-btn {
      display: block;
    }
  }

  ${({ isAccept }) => isAccept && css`
    tr {
      border-top: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
    }
  `}

  ${({ isBorderBottom }) => isBorderBottom && css`
    tr {
      border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
    }
  `}
`

export const BusinessGeneralInfo = styled.div`
  flex: 1;
  display: flex;
  align-items: center;
  ${props => props.theme?.rtl
? css`
    border-left-width: var(--od-x-hairline);
    border-left-style: solid;
    border-left-color: var(--od-border);
  `
: css`
    border-right-width: var(--od-x-hairline);
    border-right-style: solid;
    border-right-color: var(--od-border);
  `}
  p {
    margin: 0;
  }
  div.product_name {
    flex: 1;
    font-weight: var(--od-font-weight-medium);
    font-size: var(--od-type-content-size);
    color: ${props => props.theme.colors.headingColor};
    margin: 0 var(--od-x-space-2-5);
    white-space: nowrap;
  }
`
export const WrapperImage = styled.div`
  max-inline-size: var(--od-x-row-image);
  max-block-size: var(--od-x-row-image);
  min-inline-size: var(--od-x-row-image);
  block-size: var(--od-x-row-image);
  inline-size: var(--od-x-row-image);
  filter: drop-shadow(var(--od-x-image-shadow));
  border-radius: var(--od-radius-panel);
  ${props => props.theme?.rtl
? css`
    margin-left: var(--od-x-space-2-5);
  `
: css`
    margin-right: var(--od-x-space-2-5);
  `}
`

export const InfoBlock = styled.div`
  div {
    font-size: var(--od-type-content-size);
    color: ${props => props.theme.colors.headingColor};
    transition: all calc(var(--od-duration-base) + var(--od-duration-fast));
    &.product_description {
      word-break: break-word;
      font-size: var(--od-type-secondary-size);
      color: ${props => props.theme.colors.lightGray};
      resize: none;
      inline-size: 100%;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
    }
    &.product_price {
      white-space: nowrap;
    }
    &.product_tax,
    &.product_fee {
      white-space: nowrap;
    }
  }
`

export const BusinessEnableWrapper = styled.div`
  display: flex;
  align-items: center;
  inline-size: fit-content;
  span {
    font-size: var(--od-type-control-size);
    ${props => props.theme?.rtl
? css`
      padding-left: var(--od-x-space-2-5);
    `
: css`
      padding-right: var(--od-x-space-2-5);
    `}
  }
`
export const ProductTypeImage = styled.div`
  min-block-size: var(--od-x-row-image);
  min-inline-size: var(--od-x-row-image);
  block-size: var(--od-x-row-image);
  inline-size: var(--od-x-row-image);
  border-radius: var(--od-space-2);
  overflow: hidden;
  cursor: -webkit-grab;
  cursor: grab;
  filter: drop-shadow(var(--od-x-image-shadow));
  ${({ disabled }) => disabled && css`
    pointer-events: none;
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

export const UploadWrapper = styled.div`
  border-radius: calc(var(--od-radius-control) + var(--od-x-hairline));
  background: ${props => props.theme.colors.lightGray};
  display: flex;
  justify-content: center;
  align-items: center;
  svg {
    color: var(--od-white);
  }
`

export const DragableContainer = styled.div`
  display: flex;
  align-items: center;
`

export const DragImageWrapper = styled.div`
  ${props => props.theme?.rtl
? css`
      margin-left: var(--od-x-space-3-5);
    `
: css`
      margin-right: var(--od-x-space-3-5);
    `}

  img {
    &:hover {
      cursor: grab;
    }
  }
`
