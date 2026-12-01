import styled, { css } from 'styled-components'
import { PHONE_UP } from '../../../../../utils/breakpoints'

// redesign every size, space, weight and shadow reads a --od-* / --od-x-* token; the colors that come from the
// tenant theme (props.theme.colors) are the customer's brand and stay as they were.

export const Container = styled.div``

export const BoxLayout = styled.div`
  inline-size: 100%;
  margin-block-start: var(--od-space-6);
  box-shadow: var(--od-shadow-1);
  border-radius: var(--od-radius-component);
  padding: var(--od-space-5) var(--od-space-6);
  > div {
    max-inline-size: var(--od-x-dialog-lg);
  }
  h1, h2 {
    font-weight: var(--od-font-weight-semibold);
    font-size: var(--od-type-section-title-size);
    line-height: var(--od-x-leading-title);
    margin-block: 0 var(--od-space-5);
  }
  > h1 {
    margin-block-end: var(--od-space-6);
  }
  h3 {
    font-weight: var(--od-font-weight-semibold);
    font-size: var(--od-type-content-size);
    line-height: var(--od-x-leading-title);
    margin-block: 0 var(--od-space-5);
  }
`

export const DropShadowWrapper = styled.div`
  margin-block-start: var(--od-space-4);
`

export const ShadowInfoWrapper = styled.div`
  display: flex;
  align-items: center;

  svg {
    font-size: var(--od-icon-size);
    color: ${props => props.theme.colors.secundaryLight};
    &.active {
      color: ${props => props.theme.colors.primary};
    }
    margin-right: var(--od-space-2);
    ${props => props.theme.rtl && css`
      margin-left: var(--od-space-2);
      margin-right: 0;
    `}
  }
  span {
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-secondary-size);
    line-height: var(--od-x-leading-ui);
  }
`

export const DropShadow = styled.div`
  inline-size: calc(var(--od-space-4) + var(--od-space-3));
  block-size: var(--od-x-count-height);
  border: var(--od-stroke) solid ${props => props.theme.colors.borderColor};
  border-radius: var(--od-x-space-half);
  margin-right: var(--od-space-3);
  ${props => props.theme.rtl && css`
    margin-right: 0;
    margin-left: var(--od-space-3);
  `}
`

export const ShadowInputGroup = styled.div`
  display: flex;
  margin-block-start: var(--od-space-3);
`

export const ShadowInputControl = styled.div`
  display: flex;
  margin-right: var(--od-space-4);
  ${props => props.theme.rtl && css`
    margin-right: 0;
    margin-left: var(--od-space-4);
  `}
  span {
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-secondary-size);
    margin-right: var(--od-x-space-1-5);
    ${props => props.theme.rtl && css`
      margin-right: 0;
      margin-left: var(--od-x-space-1-5);
    `}
  }
  input {
    border: none;
    outline: none;
    border-bottom: var(--od-stroke) solid ${props => props.theme.colors.gray};
    inline-size: calc(var(--od-space-5) + var(--od-x-space-1-5));
    font-size: var(--od-type-secondary-size);
    text-align: center;
  }
`

export const HeadingWrapper = styled.div`
  margin-block-end: var(--od-space-6);
`

export const FormControl = styled.div`
  margin-block-end: var(--od-space-5);
  > label {
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-control-size);
    line-height: var(--od-x-leading-body);
    margin-block-end: var(--od-x-space-2-5);
  }
  /* the legacy inputs inside (color picker, select search); the Product fields (.odc-field-input) keep their own size */
  input:not(.odc-field-input) {
    inline-size: 100%;
    block-size: var(--od-x-row-comfortable);
  }
`

export const SelectWrapper = styled.div`
  > div {
    inline-size: 100%;
    border: none;

    > div:first-child {
      background-color: ${props => props.theme.colors.secundary};
      block-size: calc(var(--od-x-row-comfortable) - var(--od-stroke));
      border: none;
      border-radius: var(--od-radius-component);
      font-weight: var(--od-font-weight-regular);
      font-size: var(--od-type-control-value-size);
      line-height: var(--od-x-leading-body);
      color: ${props => props.theme.colors.secundaryContrast};
    }
    .list {
      background-color: ${props => props.theme.colors.secundary};
      border: none;

      .list-wrapper {
        > div {
          padding: var(--od-x-space-1-5) var(--od-x-space-2-5);
          &:hover {
            background-color: var(--od-x-hover);
          }
        }
      }
    }
  }
`

export const Option = styled.div`
  font-weight: var(--od-font-weight-regular);
  font-size: var(--od-type-control-value-size);
  line-height: var(--od-x-leading-body);
  color: ${props => props.theme.colors.secundaryContrast};
`

export const ImageBoxContainer = styled.div`
  inline-size: calc(var(--od-space-10) + var(--od-space-6));
  block-size: calc(var(--od-space-10) + var(--od-space-6));
  ${({ isBig }) => isBig && css`
    inline-size: 100%;
    block-size: calc(var(--od-space-10) + var(--od-space-8));
  `}
  background: ${props => props.theme.colors.borderColor};
  box-shadow: var(--od-shadow-1);
  position: relative;
  border-radius: var(--od-radius-component);
  overflow: hidden;
  cursor: -webkit-grab;
  cursor: grab;

  img,
  div {
    inline-size: 100%;
    border-radius: var(--od-radius-component);
    block-size: 100%;
    overflow: hidden;
  };

  img{
    object-fit: contain;
  }
`

export const UploadImageIconContainer = styled.div`
  position: absolute;
  inset-block-start: 0;
  background: ${props => props.theme.colors.secundaryDarkContrast};
  ${({ bgimage }) => bgimage && css`
    background: var(--od-x-scrim);
    svg, span {
      color: ${props => props.theme.colors.white};
    }
    border: var(--od-stroke) dashed ${props => props.theme.colors.secundaryDarkContrast};
  `}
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
  color: var(--od-text-muted);
  span {
    margin-block-start: var(--od-space-3);
    font-size: var(--od-type-control-size);
  }

  svg {
    inline-size: calc(var(--od-x-icon-lg) * 2);
    block-size: calc(var(--od-x-icon-lg) * 2);
  }
`

export const ImgInfoWrapper = styled.div`
  margin-block: var(--od-space-4) var(--od-space-5);
  h4 {
    font-size: var(--od-type-control-size);
    line-height: var(--od-x-leading-body);
    font-weight: var(--od-font-weight-regular);
    margin: 0;
  }
  p {
    font-size: var(--od-type-secondary-size);
    line-height: var(--od-x-leading-ui);
    margin-block: var(--od-x-space-half) 0;
    color: var(--od-text-muted);
  }
`

export const ImageGroup = styled.div`
  display: flex;
  flex-direction: column;
  @media ${PHONE_UP} {
    flex-direction: row;
    > div:first-child {
      margin-right: var(--od-space-6);
    }
  }
`

export const ButtonWrapper = styled.div`
  margin: var(--od-space-7) 0 var(--od-space-6) 0;
`

export const FaviconHint = styled.p`
  font-weight: var(--od-font-weight-regular);
  font-size: var(--od-type-content-size);
  line-height: var(--od-x-leading-body);
  margin-block: 0 var(--od-space-4);
`

export const FaviconPreviewRow = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-3);
  margin-block-start: var(--od-space-4);
`

export const FaviconPreviewImage = styled.img`
  inline-size: var(--od-x-avatar-lg);
  block-size: var(--od-x-avatar-lg);
  object-fit: contain;
  flex-shrink: 0;
  border: var(--od-stroke) solid ${props => props.theme.colors.borderColor};
  border-radius: var(--od-radius-control);
  background: ${props => props.theme.colors.backgroundPage};
`

export const FaviconPreviewHint = styled.span`
  font-weight: var(--od-font-weight-regular);
  font-size: var(--od-type-secondary-size);
  line-height: var(--od-x-leading-ui);
`
