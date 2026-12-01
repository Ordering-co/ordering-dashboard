import styled, { css } from 'styled-components'
import { TOUCH_OR_PHONE, PHONE_UP, minWidth } from '../../../../../utils/breakpoints'

// redesign the legacy editor of /my-products/dashboard and /my-products/franchises-website on tokens only (--od-* and
// --od-x-*), no px, hex or rgba. The breakpoints are the named ones of utils/breakpoints.js (a variable cannot go in an @media
// prelude, so they come interpolated). The buttons, fields, dialogs and the theme-type radios are Product pieces now (index.js);
// this file only lays them out.
const TABLET_UP = minWidth(576)
const DESKTOP_UP = minWidth(993)
const WIDE_UP = minWidth(1200)

export const Container = styled.div`
  flex: 1;
  padding: var(--od-space-5) var(--od-x-page-gutter);
  box-sizing: border-box;
  transition: all var(--od-duration-slow);
  max-block-size: 100vh;
  overflow: auto;
  /* : without it the editor takes Bootstrap's text-align:left of the body, and in RTL its labels sit on the left */
  text-align: start;
`

export const SelectContainer = styled.div`
  display: flex;
  justify-content: flex-end;

  .list-wrapper {
    > div {
      min-width: max-content;
    }
  }
`

export const HeaderTitleContainer = styled.div`
  display: flex;
  align-items: center;

  > h1 {
    font-weight: var(--od-font-weight-bold);
    font-size: var(--od-type-title-size);
    color: var(--od-text);
    margin: 0;
    line-height: var(--od-x-leading-title);
  }

  > button {
    ${props => props.theme?.rtl
? css`
      margin-left: var(--od-space-2);
      margin-right: calc(var(--od-space-2) * -1);
    `
: css`
      margin-right: var(--od-space-2);
      margin-left: calc(var(--od-space-2) * -1);
    `}
  }
`

export const WebsiteWrapper = styled.div`
  margin-top: var(--od-space-5);
  box-shadow: var(--od-shadow-1);
  border-radius: var(--od-radius-panel);
  padding: var(--od-space-5);
  display: flex;
  flex-direction: column;

  > img {
    inline-size: 100%;
    margin-top: var(--od-space-5);
    max-height: calc(var(--od-x-map-height) * 2);
    object-fit: cover;
  }

  @media ${PHONE_UP} {
    flex-direction: row;
    padding: var(--od-space-6);

    img {
      margin-top: 0;
      inline-size: 42%;
    }
  }

  @media ${WIDE_UP} {
    img {
      inline-size: 35%;
    }
    margin-right: var(--od-space-7);
    ${props => props.theme.rtl && css`
      margin-left: var(--od-space-7);
      margin-right: 0;
    `}
  }
`

export const InfoWrapper = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  h1 {
    font-weight: var(--od-font-weight-bold);
    font-size: var(--od-x-type-display-size);
    line-height: var(--od-x-leading-title);
    margin-top: 0;
    margin-bottom: var(--od-x-space-1-5);
    text-transform: capitalize;
  }
  p {
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-content-size);
    line-height: var(--od-x-leading-body);
    margin: 0;
  }

  @media ${PHONE_UP} {
    margin-right: var(--od-space-6);
    ${props => props.theme.rtl && css`
      margin-left: var(--od-space-6);
      margin-right: 0;
    `}
  }
`

export const MoreSettingsHeader = styled.div`
  margin-bottom: var(--od-space-6);
  h2 {
    font-weight: var(--od-font-weight-bold);
    font-size: var(--od-type-title-size);
    line-height: var(--od-x-leading-title);
    margin-top: 0;
    margin-bottom: var(--od-space-2);
    text-align: center;
    span {
      color: var(--od-action-content);
    }
  }
  p {
    font-weight: var(--od-font-weight-medium);
    font-size: var(--od-type-content-size);
    line-height: var(--od-x-leading-body);
    text-align: center;
    margin-bottom: var(--od-space-6);
  }

  ${props => !props?.isDashboard && !props?.compact && css`
    margin-top: var(--od-space-8);
  `}

  ${props => props?.compact && css`
    margin-top: 0;
    margin-bottom: var(--od-space-3);
  `}
`

export const FormWrapper = styled.div`
  > button {
    margin-top: var(--od-space-4);
  }
`

export const InputFormWrapper = styled.div`
  padding: var(--od-space-5) var(--od-space-6);
  box-shadow: var(--od-shadow-1);
  border-radius: var(--od-radius-panel);
  margin-bottom: var(--od-space-5);
  h4 {
    font-weight: var(--od-font-weight-semibold);
    font-size: var(--od-type-section-title-size);
    line-height: var(--od-x-leading-ui);
    margin: 0;
  }
`

export const InnerBlock = styled.div`
  inline-size: 100%;
  max-width: var(--od-x-dialog-lg);

  ${props => props?.isDashboard && css`
    margin-bottom: var(--od-space-5);
  `}
`

// The Name / Description fields are Product fields (they draw their own label, border and 44px phone area, b1); the
// «label» below is the title of the rows that are not a field (the domains), and this only spaces the rows.
export const FormGroup = styled.div`
  margin-top: var(--od-space-5);
  > label {
    display: block;
    margin-bottom: var(--od-space-3);
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-control-size);
    line-height: var(--od-x-leading-body);
  }
`

export const TemporalDomail = styled.div`
  font-weight: var(--od-font-weight-regular);
  font-size: var(--od-type-control-value-size);
  line-height: var(--od-x-leading-body);
  > a {
    color: var(--od-action-content);
  }

  /* tanda O (, row 19 b2): the «Visit: url» link is a 24px line; its hit area reaches 44 through a centered ::after
     (the visible box and the line do not move; the pattern of .odc-ows-link::after) */
  @media ${TOUCH_OR_PHONE} {
    > a {
      position: relative;
    }

    > a::after {
      content: '';
      position: absolute;
      inset: var(--od-x-target-inset);
    }
  }

  ${({ isDisabled }) => isDisabled && css`
    pointer-events: none;
    color: var(--od-text-subtle);
    > a {
      color: var(--od-text-subtle);
    }
  `}

  ${({ marginBottom }) => marginBottom && css`
    margin-bottom: var(--od-x-space-2-5);
  `}
`

export const ImageFormGroup = styled.div`
  margin-top: var(--od-space-5);
`

export const LogoImage = styled.div`
  max-width: var(--od-x-store-panel);
  inline-size: 100%;
  height: calc(var(--od-space-8) * 1.5);
  position: relative;
  border-radius: var(--od-radius-panel);
  overflow: hidden;
  cursor: -webkit-grab;
  cursor: grab;
  filter: drop-shadow(var(--od-shadow-1));

  img,
  div {
    inline-size: 100%;
    border-radius: var(--od-radius-panel);
    block-size: 100%;
    overflow: hidden;
  };

  img{
    object-fit: contain;
  }
`

export const BackgroundImage = styled(LogoImage)`
  height: var(--od-x-map-height-compact);
  max-width: var(--od-x-daterange);

  @media ${PHONE_UP} {
    height: calc(var(--od-x-map-height-compact) * 2);
    max-width: calc(var(--od-x-daterange) * 2);
  }
`

export const UploadImageIconContainer = styled.div`
  position: absolute;
  top: 0;
  background: var(--od-surface-subtle);
  ${({ bgimage }) => bgimage && css`
    background: transparent;
    svg, span {
      color: var(--od-white);
    }
    border: var(--od-x-hairline) dashed var(--od-border-strong);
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
  color: var(--od-text-subtle);
  span {
    margin-top: var(--od-x-space-3-5);
    font-size: var(--od-type-control-size);
  }

  svg {
    width: calc(var(--od-x-icon-lg) * 2);
    height: calc(var(--od-x-icon-lg) * 2);
  }
`

export const ImgInfoWrapper = styled.div`
  margin-top: var(--od-space-4);
  h4 {
    font-size: var(--od-type-control-size);
    line-height: var(--od-x-leading-body);
    font-weight: var(--od-font-weight-regular);
    margin: 0;
  }
  p {
    font-size: var(--od-type-secondary-size);
    line-height: var(--od-x-leading-ui);
    margin-top: var(--od-x-space-half);
    margin-bottom: 0;
    color: var(--od-x-text-subtle);
  }
`

// What a loading block of the form is made of: Product Skeletons stacked with a gap (a label, a field, the three lines of an image).
export const SkeletonStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-2);
  margin-bottom: var(--od-space-4);
`

// The fullscreen checkbox is a Product Checkbox; this only gives it its place in the block.
export const CheckBoxWrapper = styled.div`
  margin-top: var(--od-space-5);
`

export const ColorPickerWrapper = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  > div {
    > p {
      font-weight: var(--od-font-weight-regular);
      font-size: var(--od-type-control-size);
      line-height: var(--od-x-leading-body);
      margin-top: 0;
      margin-bottom: var(--od-space-2);
    }
  }

  @media ${PHONE_UP} {
    flex-direction: row;
  }
`

export const ContentWrapper = styled.div`
  padding-top: var(--od-space-5);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  > div {
    margin-top: var(--od-space-5);
    display: flex;
    flex-direction: column;
    align-items: center;
    > p {
      font-weight: var(--od-font-weight-semibold);
      font-size: var(--od-type-section-title-size);
      line-height: var(--od-x-leading-ui);
      margin-top: 0;
      margin-bottom: var(--od-space-5);
    }
    button {
      width: calc(var(--od-space-9) * 2);
    }
  }
  @media ${PHONE_UP} {
    flex-direction: row;
  }
`

export const WebsiteButtonWrapper = styled.div`
  display: flex;
  margin-top: var(--od-space-5);
`

// The custom domain actions (Request / Change and Remove) wrap onto the next line on a narrow screen.
export const DomainActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--od-x-space-2-5);
  margin: var(--od-x-space-2-5) 0;
`

export const TabWrapper = styled.div`
  display: flex;
  justify-content: center;
`

export const Tabs = styled.div`
  display: flex;
  border-bottom: var(--od-x-hairline) solid var(--od-border);
`

export const Tab = styled.button.attrs({ type: 'button' })`
  background: none;
  border: none;
  text-align: inherit;
  font-family: inherit;
  cursor: pointer;
  font-weight: var(--od-font-weight-regular);
  font-size: var(--od-type-control-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-text-muted);
  padding-bottom: var(--od-x-space-3-5);
  transition: all var(--od-duration-base) var(--od-ease-standard);
  :not(:last-child) {
    margin-inline-end: var(--od-space-6);
  }
  ${({ active }) => active && css`
    font-weight: var(--od-font-weight-semibold);
    font-size: var(--od-type-control-size);
    line-height: var(--od-x-leading-ui);
    padding-bottom: var(--od-x-space-3-5);
    color: var(--od-text);
    border-bottom: var(--od-x-hairline) solid var(--od-text);
  `}
`

export const HeaderInfoWrapper = styled.div`
  position: relative;
  ${props => props.theme?.rtl
? css`
    margin-left: calc(var(--od-space-2) * -1);
    margin-right: var(--od-space-2);
  `
: css`
    margin-right: calc(var(--od-space-2) * -1);
    margin-left: var(--od-space-2);
  `}

  &:hover > div {
    /* display: block; */
    visibility: visible;
    opacity: 1;
  }
`

export const InfoContent = styled.div`
  position: absolute;
  inset-block-start: 100%;
  z-index: calc(var(--od-x-layer-chrome) - 1);
  background: var(--od-x-info-soft);
  border: var(--od-x-hairline) solid var(--od-action);
  box-sizing: border-box;
  box-shadow: var(--od-shadow-2);
  border-radius: var(--od-radius-panel);
  padding: var(--od-space-2) var(--od-space-3);
  font-size: var(--od-type-secondary-size);
  line-height: var(--od-x-leading-ui);
  min-width: var(--od-x-popover);
  transition: all var(--od-duration-base) linear;
  visibility: hidden;
  opacity: 0;
  right: 0;
  ${props => props.theme.rtl && css`
    left: 0;
    right: initial;
  `}

  > a {
    color: var(--od-action-content);
    margin: 0 var(--od-x-space-1-5);
  }

  @media ${TABLET_UP} {
    min-width: var(--od-x-dialog-sm);
    padding: var(--od-space-3) var(--od-space-4);
    left: 0;
    ${props => props.theme.rtl && css`
      right: 0;
      left: initial;
    `}
  }

  @media ${DESKTOP_UP} {
    min-width: var(--od-x-panel);
  }
`

export const CustomeDomainDesc = styled.p`
  margin-top: var(--od-x-space-1-5);
  margin-bottom: 0;
  font-weight: var(--od-font-weight-regular);
  font-size: var(--od-type-secondary-size);
`

export const TitleWrapper = styled.div`
  display: flex;
  align-items: center;
  ${({ isMargin }) => isMargin && css`
    margin-bottom: var(--od-space-5);
  `}
`

export const CustomDomainInfo = styled.div`
  position: relative;

  &:hover > div,
  &:focus-within > div {
    visibility: visible;
    opacity: 1;
  }
`

export const CustomDomainInfoContent = styled.div`
  position: absolute;
  inset-block-start: 100%;
  z-index: calc(var(--od-x-layer-chrome) - 1);
  background: var(--od-x-info-soft);
  border: var(--od-x-hairline) solid var(--od-action);
  box-sizing: border-box;
  box-shadow: var(--od-shadow-2);
  border-radius: var(--od-radius-panel);
  padding: var(--od-space-2) var(--od-space-3);
  font-size: var(--od-type-secondary-size);
  line-height: var(--od-x-leading-ui);
  min-width: var(--od-x-popover);
  transition: all var(--od-duration-base) linear;
  visibility: hidden;
  opacity: 0;
  inset-inline-end: 0;
  max-inline-size: calc(100vw - var(--od-x-viewport-gap) * 2);
  ${props => props.theme.rtl && css`
    left: 0;
    right: initial;
  `}

  span {
    display: block;
  }

  a {
    color: var(--od-action-content);
    padding-left: var(--od-x-space-1-5);
  }

  /* tanda O (, row 19 d): the «customer support team» link reaches 44 on a phone through a centered ::after */
  @media ${TOUCH_OR_PHONE} {
    a {
      position: relative;
    }

    a::after {
      content: '';
      position: absolute;
      inset: var(--od-x-target-inset);
    }
  }

  @media ${TABLET_UP} {
    min-width: var(--od-x-dialog-sm);
    padding: var(--od-x-space-2-5) var(--od-space-4);
    left: 0;
    ${props => props.theme.rtl && css`
      right: 0;
      left: initial;
    `}
  }
`
export const Option = styled.div`
  display: flex;
  align-items: center;
  cursor: pointer;
  padding: var(--od-x-space-1-5);
  border-radius: var(--od-radius-panel);
  img {
    min-height: var(--od-x-avatar-lg);
    min-width: var(--od-x-avatar-lg);
    height: var(--od-x-avatar-lg);
    width: var(--od-x-avatar-lg);
    border-radius: var(--od-radius-panel);
    object-fit: cover;
    box-shadow: var(--od-shadow-1);
    ${props => props.theme?.rtl
? css`
      margin-left: var(--od-space-2);
    `
: css`
      margin-right: var(--od-space-2);
    `}
  }
  > span {
    max-width: calc(var(--od-space-9) * 2);
    font-size: var(--od-type-control-value-size);
    font-weight: var(--od-font-weight-bold);
    text-overflow: ellipsis;
    white-space: nowrap;
    overflow: hidden;
  }

  @media ${PHONE_UP} {
    > span {
      max-width: var(--od-x-dialog-md);
    }
  }
`
export const SelectWrapper = styled.div`
  margin-bottom: var(--od-space-5);

  .select {
    inline-size: 100%;
    background: var(--od-surface-subtle);
    border: none;
    font-size: var(--od-type-control-value-size);

    > div:first-child {
      padding-top: var(--od-space-1);
      padding-bottom: var(--od-space-1);
    }
  }
`

export const WebsiteThemeBlock = styled.div`
  display: flex;
  flex-direction: column-reverse;
  margin-top: var(--od-space-5);

  .select {
    .list {
      left: 0;
      right: initial;
    }
  }

  @media ${PHONE_UP} {
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
  }
`

export const WebsitePriviewImageWrapper = styled.div`
  box-shadow: var(--od-shadow-1);
  img {
    height: auto;
    inline-size: 100%;
    margin-bottom: var(--od-space-4);
  }
  @media ${PHONE_UP} {
    img {
      height: var(--od-x-map-height-compact);
      margin-bottom: 0;
    }
  }
`

export const TitleContainer = styled.div`
  display: flex;
  div {
    margin: auto 0;
  }
`
