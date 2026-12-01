import styled from 'styled-components'

import './settings-detail.css'
import { glyphButtonReset } from '../../../styles/glyphButton'

// The side and driver-orders states are data attributes (the theme's rtl, not the document dir, decides the side): static rules, no dynamic CSS.
export const Container = styled.div.attrs(props => ({
  className: 'odc-settings-detail',
  'data-rtl': props.theme?.rtl ? '' : undefined,
  'data-driver-orders': props.isDriverOrders ? '' : undefined
}))`
  display: flex;
  width: 0;
  position: fixed;
  background: var(--od-bg);
  height: calc(var(--vh, 1vh) * 100);
  top: 0;
  z-index: calc(var(--od-x-layer-chrome) + 1);
  overflow-x: hidden;
  transition: var(--od-duration-slow);

  &:not([data-rtl]) {
    right: var(--assistant-offset, 0);
  }

  &[data-rtl] {
    left: var(--assistant-offset, 0);
  }

  &[data-driver-orders] {
    position: absolute;
  }

  &[data-driver-orders]:not([data-rtl]) {
    border-left-width: var(--od-x-hairline);
    border-left-style: solid;
    border-left-color: var(--od-border);
  }

  &[data-driver-orders][data-rtl] {
    border-right-width: var(--od-x-hairline);
    border-right-style: solid;
    border-right-color: var(--od-border);
  }
`

export const DescriptionContent = styled.div.attrs({ className: 'odc-settings-detail-content' })`
  padding: var(--od-space-5) var(--od-space-4);
  box-sizing: border-box;
  inline-size: 100%;
  overflow-x: hidden;
  position: relative;
`

export const DescriptionHeader = styled.div`
  display: flex;
  justify-content: flex-end;
  align-items: center;
`

export const HeaderIcons = styled.div.attrs(props => ({ 'data-rtl': props.theme?.rtl ? '' : undefined }))`
  display: flex;
  position: absolute;
  top: var(--od-space-5);
  right: var(--od-space-5);

  &:not([data-rtl]) > button:first-child {
    margin-right: var(--od-space-2);
  }

  &[data-rtl] > button:first-child {
    margin-left: var(--od-space-2);
  }
`

export const Content = styled.div`
  button.all-setting {
    user-select: none;
    margin-top: var(--od-space-6);

    svg {
      transition: transform var(--od-duration-base) linear;
    }
    &:hover {
      svg {
        transform: translateX(var(--od-x-space-half));
      }
    }
  }
`

export const CategoryName = styled.div.attrs(props => ({ 'data-rtl': props.theme?.rtl ? '' : undefined }))`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-right: var(--od-space-5);

  &[data-rtl] {
    margin-right: 0;
    margin-left: var(--od-space-5);
  }

  p {
    font-weight: var(--od-font-weight-bold);
    font-size: var(--od-type-section-title-size);
    margin-bottom: var(--od-x-space-1-5);
    inline-size: 90%;
  }
`

export const CategoryExtraContent = styled.div.attrs(props => ({ 'data-rtl': props.theme?.rtl ? '' : undefined }))`
  position: relative;
  padding: var(--od-space-5) var(--od-space-5) var(--od-space-8) var(--od-space-5);
  box-sizing: border-box;
  inline-size: 100%;
  overflow: auto;

  &:not([data-rtl]) {
    border-left-width: var(--od-x-hairline);
    border-left-style: solid;
    border-left-color: var(--od-border);
  }

  &[data-rtl] {
    border-right-width: var(--od-x-hairline);
    border-right-style: solid;
    border-right-color: var(--od-border);
  }

  > button {
    z-index: var(--od-x-layer-sticky);
    position: absolute;
    top: var(--od-space-5);
  }

  &:not([data-rtl]) > button {
    right: var(--od-space-5);
  }

  &[data-rtl] > button {
    left: var(--od-space-5);
  }
`

export const Description = styled.p.attrs({ className: 'odc-settings-detail-description' })`
  margin-top: var(--od-space-6);
  font-size: var(--od-type-content-size);
  margin-bottom: 0;
  text-align: justify;
`

export const VideoContainer = styled.div.attrs({ className: 'odc-settings-detail-video' })`
  position: relative;
  margin-top: var(--od-space-7);
  background: var(--od-surface-subtle);
  border-radius: var(--od-radius-component);
  inline-size: 100%;
  block-size: 100%;
  overflow: hidden;
  video {
    object-fit: cover;
    block-size: 100%;
    background: var(--od-surface-subtle);
  }

  ${glyphButtonReset}

  svg {
    color: var(--od-text-muted);
    width: var(--od-space-6);
    height: var(--od-space-6);
  }
`

export const MoreInfo = styled.span`
  cursor: pointer;
  user-select: none;
  color: var(--od-action-content);
  text-decoration: underline;
  margin-top: var(--od-space-6);
  font-size: var(--od-type-content-size);
`

export const IframeWrapper = styled.div`
  inline-size: 100%;
  block-size: 100%;
  padding-top: var(--od-space-6);
`

// the dialog body has no height of its own: the frame gets the viewport share the legacy modal gave it (90vh)
export const DialogFrame = styled.div`
  block-size: 70vh;

  > div {
    padding-top: 0;
  }
`

export const SubCategoryWrapper = styled.div`
`

export const SkeletonWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-3);
`
