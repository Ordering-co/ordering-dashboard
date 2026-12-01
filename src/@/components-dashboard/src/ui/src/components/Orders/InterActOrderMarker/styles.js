import React from 'react'
import styled, { css } from 'styled-components'
import { markerStatusColor } from '../mapMarkerShared'

export const WrapperMapMarker = styled.button`
  --marker-size: calc(var(--od-x-avatar-lg) * 1.5);
  --marker-pointer: calc(var(--od-x-avatar-lg) * 0.75);
  inline-size: var(--marker-size);
  block-size: var(--marker-size);
  background: var(--od-surface);
  ${markerStatusColor}
  border: calc(var(--od-x-indicator) * 1.5) solid var(--od-marker-status);
  border-radius: var(--od-radius-round);
  position: absolute;
  transform: translate(-50%, -100%);
  padding: 0;
  cursor: pointer;

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }

  svg {
    inline-size: 100%;
    block-size: 100%;
    border-radius: var(--od-radius-round);
    padding: var(--od-x-space-half);
    box-sizing: border-box;
    background: var(--od-surface);
    z-index: var(--od-x-layer-raised);
  }

  &:after {
    content:'';
    position: absolute;
    inset-block-start: 77%;
    inset-inline-start: 50%;
    margin-inline-start: calc(var(--marker-pointer) * -1);
    inline-size: 0;
    block-size: 0;
    border-top: solid var(--marker-pointer) var(--od-marker-status);
    border-left: solid var(--marker-pointer) transparent;
    border-right: solid var(--marker-pointer) transparent;
    z-index: calc(var(--od-x-layer-raised) * -1);
  }
`
const MapMarkerImgStyled = styled.div`
  background: var(--od-surface);
  display: flex;
  inline-size: 100%;
  block-size: 100%;
  box-sizing: border-box;
  position: relative;
  background-repeat: no-repeat, repeat;
  background-size: cover;
  object-fit: cover;
  background-position: center;
  border-radius: var(--od-radius-round);
  z-index: var(--od-x-layer-sticky);
`
export const MapMarkerImg = (props) => {
  return (
    <MapMarkerImgStyled
      {...props}
      style={{ backgroundImage: `url(${props.bgimage})` }}
    >
      {props.children}
    </MapMarkerImgStyled>
  )
}

export const InfoContainer = styled.div`
  background: var(--od-surface);
  color: var(--od-text);
  position: absolute;
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-component);
  padding: var(--od-x-space-2-5);
  z-index: calc(var(--od-x-layer-sticky) + 100);
  box-shadow: var(--od-x-pop-shadow);
  display: flex;
  flex-direction: column;
  row-gap: var(--od-space-1);
  inline-size: max-content;
  max-inline-size: min(var(--od-x-drawer), calc(100vw - 2 * var(--od-space-4)));
`
export const TextContainer = styled.div`
  display: flex;
  column-gap: var(--od-x-space-2-5);
  flex-wrap: wrap;
  min-inline-size: 0;
`
export const Text = styled.span`
  ${({ fontWeight }) => fontWeight && css`
    font-weight: var(--od-font-weight-semibold);
  `}
  font-size: var(--od-type-content-size);
  overflow-wrap: anywhere;
`
