import styled from 'styled-components'
import { PHONE_UP, minWidth } from '../../../../../utils/breakpoints'

// redesign tokens only (--od-* / --od-x-*), no theme.colors.* and no literal sizes. The URL field (Product TextField)
// and the buttons (Product Button) draw their own size and focus ring; this file lays the form out. The buttons sit side by side from
// 576px up, as they always did (a breakpoint cannot be a variable, so it is read from breakpoints.js).
const BUTTONS_SIDE_BY_SIDE = minWidth(576)

export const Container = styled.div`
  > h2 {
    font-weight: var(--od-font-weight-semibold);
    font-size: var(--od-type-title-size);
    line-height: var(--od-x-leading-title);
    text-align: center;
    margin-top: 0;
    margin-bottom: var(--od-space-2);
  }
  > p {
    inline-size: 100%;
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-secondary-size);
    line-height: var(--od-x-leading-ui);
    text-align: center;
    margin: 0 auto;
  }

  @media ${PHONE_UP} {
    > p {
      inline-size: 80%;
    }
  }
`

export const FileUploadBox = styled.div`
  block-size: calc(var(--od-space-9) * 2.25);
  margin-block-start: var(--od-space-6);
  border-radius: var(--od-radius-panel);
  background-color: var(--od-border);
  position: relative;
  overflow: hidden;
  cursor: grab;
  img, div {
    inline-size: 100%;
    overflow: hidden;
    block-size: 100%;
  }
  img {
    object-fit: contain;
  }
`

export const UploadIconBox = styled.div`
  position: absolute;
  inset-block-start: 0;
  > div {
    color: var(--od-x-text-subtle);
    display: flex;
    justify-content: center;
    align-items: center;
    flex-direction: column;
    svg {
      inline-size: calc(var(--od-x-icon-lg) * 2);
      block-size: calc(var(--od-x-icon-lg) * 2);
    }
    p {
      font-weight: var(--od-font-weight-regular);
      font-size: var(--od-type-control-size);
      line-height: var(--od-x-leading-ui);
      margin-bottom: 0;
      margin-top: var(--od-space-2);
    }
  }
`

export const Or = styled.h6`
  text-align: center;
  font-weight: var(--od-font-weight-regular);
  font-size: var(--od-type-content-size);
  line-height: var(--od-x-leading-body);
  margin: var(--od-space-5) 0;
`

export const FormControl = styled.div`
  label {
    display: block;
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-control-size);
    line-height: var(--od-x-leading-body);
    margin-bottom: var(--od-space-3);
  }
`

export const ButtonGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-3);
  padding-top: var(--od-space-5);
  > button {
    inline-size: 100%;
  }

  @media ${BUTTONS_SIDE_BY_SIDE} {
    justify-content: space-between;
    flex-direction: row;
    > button {
      inline-size: 48%;
    }
  }
`

export const PdfIconBox = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  svg {
    inline-size: calc(var(--od-space-9) * 1.5);
    block-size: calc(var(--od-space-9) * 1.5);
    color: var(--od-danger-functional);
  }
`
