import styled from 'styled-components'
import React from 'react'

export const WrapperMap = styled.div`
  inline-size: 100%;
  block-size: 100%;
  background-color: var(--od-surface-subtle);
  position: relative;
  /* redesign deliveries F2-B2 (decision 1, DV-01): a column. The map frame grows; the drivers strip is the second child, in the flow. */
  display: flex;
  flex-direction: column;
  min-height: 0;

  /* redesign W1-2 (T1-3): the page region already has the panel radius and clips; the frame adds neither a second border nor a second radius. */
  & > .odc-map-frame {
    border: 0;
    border-radius: 0;
  }

  /* redesign deliveries F2-B2 (decision 1): the frame takes what the strip leaves (its own floor, the compact map height, still applies). */
  & > .odc-map-frame[data-size] {
    flex: 1 1 0;
    block-size: auto;
  }
`
export const WrapperOnlineDrivers = styled.div`
  position: absolute;
  inset-block-end: var(--od-x-space-2-5);
  inset-inline-start: var(--od-x-space-2-5);
  background: var(--od-surface);
  border-width: var(--od-x-hairline);
  border-style: solid;
  border-color: var(--od-border);
  border-radius: var(--od-radius-panel);
  box-shadow: var(--od-shadow-2);
  max-inline-size: calc(100% - 2 * var(--od-x-space-2-5));
  padding: var(--od-x-space-2-5) calc(2 * var(--od-x-space-2-5));
  box-sizing: border-box;
  overflow-y: hidden;
  & > p {
    font-weight: var(--od-font-weight-semibold);
    font-size: var(--od-type-section-title-size);
    color: var(--od-x-tenant-action, var(--od-action-content));
    margin: 0 0 calc(var(--od-x-space-2-5) / 2) 0;
  }
`
export const OnlineDrivers = styled.div`
  display: flex;
`
export const WrapDriverInfo = styled.div`
  display: flex;
  column-gap: var(--od-x-space-2-5);
  align-items: center;
  margin-inline: var(--od-x-space-2-5);
  color: var(--od-text);
  min-width: 0;
`
export const WrapperDriverImage = styled.div`
  --odc-driver-photo: calc(5 * var(--od-x-space-2-5));
  inline-size: var(--odc-driver-photo);
  block-size: var(--odc-driver-photo);
  background: var(--od-surface);
  box-shadow: var(--od-shadow-1);
  border-radius: var(--od-radius-component);
  flex: 0 0 var(--odc-driver-photo);

  svg {
    inline-size: 100%;
    block-size: 100%;
    border-radius: 100%;
    padding: calc(var(--od-x-space-half) * 1.5);
    box-sizing: border-box;
    border: none;
    background: none;
  }
`
const DriverImgStyled = styled.div`
  display: flex;
  inline-size: 100%;
  block-size: 100%;
  box-sizing: border-box;
  position: relative;
  background-repeat: no-repeat, repeat;
  background-size: cover;
  object-fit: cover;
  background-position: center;
  border-radius: var(--od-radius-component);
`
export const DriverImage = (props) => {
  return (
    <DriverImgStyled
      {...props}
      style={{ backgroundImage: `url(${props.bgimage})` }}
    >
      {props.children}
    </DriverImgStyled>
  )
}

export const DriverInfo = styled.div`
  min-width: 0;
  p {
    margin: 0;
    &:first-child {
      font-size: var(--od-type-content-size);
      font-weight: var(--od-font-weight-semibold);
      overflow-wrap: anywhere;
    }

    &:last-child {
      font-size: var(--od-type-secondary-size);
    }
  }
`
