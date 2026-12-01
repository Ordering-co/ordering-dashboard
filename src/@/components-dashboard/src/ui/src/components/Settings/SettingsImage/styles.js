import styled, { css } from 'styled-components'
import { brandFocusOutline } from '../../../styles/touchTarget'

export const ImageContainer = styled.div`
  margin-bottom: var(--od-space-5);
  p {
    font-weight: var(--od-font-weight-semibold);
    margin: 0 0 var(--od-x-space-2-5) 0;
    font-size: var(--od-type-control-size);
  }
`

export const ConfigImage = styled.div`
  width: var(--od-x-map-edit);
  height: var(--od-x-map-edit);
  position: relative;
  border-radius: var(--od-radius-component);
  overflow: hidden;
  cursor: -webkit-grab;
  cursor: grab;
  box-shadow: var(--od-shadow-1);

  ${({ isEdit }) => !isEdit && css`
    pointer-event: none;
  `}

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

  ${brandFocusOutline}
`
export const UploadImageIconContainer = styled.div`
  position: absolute;
  top: 0;
  background: var(--od-x-edge-shadow);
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
  /* : white on the grey scrim was under AA; the label sits on the surface in the text color (both color modes) */
  color: var(--od-text);
  background: var(--od-surface);
  border-width: var(--od-x-hairline);
  border-style: dashed;
  border-color: var(--od-border-strong);
  span {
    margin: 0;
    text-align: center;
    font-size: var(--od-type-control-size);
  }

  svg {
    ${({ small }) => small
? css`
      width: var(--od-x-icon-lg);
      height: var(--od-x-icon-lg);
    `
: css`
      width: var(--od-space-7);
      height: var(--od-space-7);
    `}
  }
`

export const ImageActions = styled.div`
  margin-top: var(--od-x-space-2-5);
`
