import styled from 'styled-components'
import { minWidth } from '../../../../../utils/breakpoints'

// redesign tokens only (--od-* / --od-x-*), no theme.colors.* and no literal sizes. The fields (Product TextField),
// the buttons and the icon buttons (Product Button / IconButton) draw their own size, border and focus ring; this file lays the
// form out. The tooltip opens from 576px up, as it always did (a breakpoint cannot be a variable, so it is read from breakpoints.js).
const TOOLTIP_WIDE = minWidth(576)

export const Container = styled.div`
  > h1 {
    font-weight: var(--od-font-weight-bold);
    font-size: var(--od-type-title-size);
    line-height: var(--od-x-leading-title);
    margin-top: 0;
    margin-bottom: var(--od-space-5);
  }
`

export const FormControl = styled.div`
  margin-bottom: var(--od-space-5);

  > label {
    display: block;
    margin-bottom: var(--od-space-3);
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-control-size);
    line-height: var(--od-x-leading-body);
  }

  > span {
    display: flex;
    margin-bottom: var(--od-x-space-2-5);
    font-size: var(--od-type-secondary-size);
    line-height: var(--od-x-leading-ui);
  }
`

export const CnameNotifyRow = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-2);
  margin-bottom: var(--od-x-space-2-5);
  font-size: var(--od-type-secondary-size);
  line-height: var(--od-x-leading-ui);

  > button {
    flex-shrink: 0;
  }

  > button.copied {
    color: var(--od-green-700);
  }
`

export const TitleWrapper = styled.div`
  margin-bottom: var(--od-space-3);
  display: flex;
  align-items: center;
  gap: var(--od-space-1);
  label {
    display: block;
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-control-size);
    line-height: var(--od-x-leading-body);
    margin-bottom: 0;
  }
`

export const ButtonGroup = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--od-space-4);
  margin-bottom: var(--od-space-4);
`

export const CheckBoxWrapper = styled.button.attrs({ type: 'button' })`
  background: none;
  border: none;
  padding: 0;
  text-align: inherit;
  font-family: inherit;
  font-size: inherit;
  margin-bottom: var(--od-space-4);
  display: flex;
  align-items: center;
  gap: var(--od-space-3);
  cursor: pointer;
  width: fit-content;
  border-radius: var(--od-radius-control);
  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }
  svg {
    flex-shrink: 0;
    inline-size: var(--od-x-icon);
    block-size: var(--od-x-icon);
    color: var(--od-x-control-border);
    &.active {
      color: var(--od-action-content);
    }
  }
  span {
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-control-size);
    line-height: var(--od-x-leading-body);
    user-select: none;
  }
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
  box-shadow: var(--od-x-pop-shadow);
  border-radius: var(--od-radius-component);
  padding: var(--od-space-2) var(--od-space-3);
  font-size: var(--od-type-secondary-size);
  line-height: var(--od-x-leading-ui);
  min-inline-size: calc(var(--od-space-9) * 1.5);
  transition: opacity var(--od-duration-base) var(--od-ease-standard), visibility var(--od-duration-base) var(--od-ease-standard);
  visibility: hidden;
  opacity: 0;
  inset-inline-end: 0;
  max-inline-size: calc(100vw - var(--od-x-viewport-gap) * 2);

  span {
    display: block;
  }

  a {
    color: var(--od-action-content);
    padding-inline-start: var(--od-space-1);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }

  @media ${TOOLTIP_WIDE} {
    min-inline-size: calc(var(--od-space-9) * 3.5);
    padding: var(--od-x-space-2-5) var(--od-space-4);
    inset-inline-start: 0;
    inset-inline-end: auto;
  }
`
