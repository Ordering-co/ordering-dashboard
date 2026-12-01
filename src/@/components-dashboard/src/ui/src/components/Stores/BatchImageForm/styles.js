import styled, { css } from 'styled-components'
import './batch-image-form.css'

// The rules from 768px are in batch-image-form.css (a media query cannot live in these templates); each of these carries the
// stable class that file selects (od-bif-*).
export const Container = styled.div`
  inline-size: 100%;
`
export const Title = styled.div.attrs({ className: 'od-bif-title' })`
  display: flex;
  justify-content: flex-start;
  margin-top: calc(2 * var(--od-x-space-2-5));
  margin-bottom: calc(2 * var(--od-x-space-2-5));
  h2 {
    font-style: normal;
    font-weight: var(--od-font-weight-bold);
    font-size: var(--od-type-title-size);
    line-height: calc(3 * var(--od-x-space-2-5));
    margin: 0;
    color: ${props => props.theme.colors?.headingColor};
  }
`
export const UploadConditions = styled.div`
  display: block;
`
export const ConditionTitle = styled.p.attrs({ className: 'od-bif-condition-title' })`
  margin: 0;
  margin-bottom: calc(var(--od-space-2) + var(--od-x-hairline));
  font-style: normal;
  font-weight: var(--od-font-weight-medium);
  font-size: var(--od-type-content-size);
  line-height: calc(1.5 * var(--od-x-space-3-5));
  color: ${props => props.theme.colors?.headingColor};
`
export const Conditions = styled.ol.attrs({ className: 'od-bif-conditions' })`
  padding-left: calc(var(--od-x-space-3-5) + var(--od-x-hairline));
  li {
    margin: 0;
    font-style: normal;
    font-weight: var(--od-font-weight-regular);
    font-size: var(--od-type-content-size);
    line-height: var(--od-space-5);
    color: ${props => props.theme.colors?.headingColor};
  }
`
export const FormContainer = styled.div.attrs({ className: 'od-bif-form-container' })`
  display: flex;
  flex-direction: column;
`
export const BatchUploadForm = styled.form.attrs({ className: 'od-bif-form' })`
  inline-size: 100%;
  block-size: fit-content;
  margin: 0 auto;
`
export const ImageIssue = styled.div.attrs({ className: 'od-bif-issue' })`
  position: relative;
  inline-size: 100%;
  /* covers the lower end of the divider that shows from 768px (batch-image-form.css turns it on) */
  &::after {
    display: none;
    content: '';
    position: absolute;
    left: calc(-1 * var(--od-x-hairline));
    bottom: 0;
    background: ${props => props.theme.colors?.backgroundPage || 'var(--od-bg)'};
    inline-size: var(--od-x-space-half);
    block-size: calc(var(--od-space-7) + var(--od-x-space-1-5) + var(--od-x-hairline));
  }
  p {
    margin: 0;
    margin-bottom: calc(var(--od-space-2) + var(--od-x-hairline));
    font-style: normal;
    font-weight: var(--od-font-weight-medium);
    font-size: var(--od-type-content-size);
    line-height: calc(1.5 * var(--od-x-space-3-5));
  }
  ul {
    padding-left: 0;
    margin-bottom: 0;
    list-style-type: circle;
    li {
      display: block;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-size: var(--od-type-content-size);
      line-height: var(--od-space-5);
    }
  }
`
export const ImageInput = styled.div.attrs({ className: 'od-bif-input' })`
  padding: calc(2 * var(--od-x-space-2-5));
`
export const BatchImages = styled.div`
  position:relative;
  inline-size: 100%;
  .multiple-image-uploader {
    position: relative;
    inline-size: 100%;
    padding-block-start: 75%;
  }
`
export const SkeletonWrapper = styled.div`
  position: absolute;
  inline-size: 100%;
  block-size: 100%;
  box-sizing: border-box;
  padding: calc(var(--od-x-space-2-5) + var(--od-x-hairline));
  top: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  z-index: var(--od-x-layer-raised);
  .loader-wrapper {
    inline-size: var(--od-x-control-height-lg);
    block-size: var(--od-x-control-height-lg);
    justify-content: center;
    align-items: center;
  }
  .loader {
      inline-size: calc(3 * var(--od-x-space-2-5));
      block-size: calc(3 * var(--od-x-space-2-5));
      inset-block-start: 50%;
      inset-inline-start: 50%;
      border-radius: var(--od-radius-round);
      animation: loader var(--od-duration-reveal) linear infinite;
      -webkit-animation: loader var(--od-duration-reveal) linear infinite;
  }

  @keyframes loader {
    0% {
      -webkit-transform: rotate(0deg);
      transform: rotate(0deg);
      border-width: var(--od-space-1);
      border-style: solid;
      border-color: var(--od-action);
      border-left-color: transparent;
    }
    50% {
      -webkit-transform: rotate(180deg);
      transform: rotate(180deg);
      border-width: var(--od-space-1);
      border-style: solid;
      border-color: var(--od-x-spinner-mid);
      border-left-color: transparent;
    }
    100% {
      -webkit-transform: rotate(360deg);
      transform: rotate(360deg);
      border-width: var(--od-space-1);
      border-style: solid;
      border-color: var(--od-x-spinner-end);
      border-left-color: transparent;
    }
  }
`
export const UploadImageIconContainer = styled.div`
  background: var(--od-border);
  top: 0;
  left: 0;
  bottom: 0;
  right: 0;
  text-align: center;
  position:  absolute;
  padding: var(--od-x-space-2-5);
  border-radius: var(--od-x-radius-block);
`
export const UploadImageIcon = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  flex-direction: column;
  color: var(--od-border-strong);
  border-width: var(--od-x-hairline);
  border-style: dashed;
  border-color: var(--od-white);
  inline-size: 100%;
  block-size: 100%;
  span {
    margin: 0;
  }
  svg {   
    inline-size: calc(4.5 * var(--od-x-space-2-5));
    block-size: calc(4.5 * var(--od-x-space-2-5));
  }
`
export const Action = styled.div.attrs({ className: 'od-bif-action' })`
  display: flex;
  inline-size: 100%;
  padding: calc(2 * var(--od-x-space-2-5));
  padding-top: 0;

  button {
    inline-size: 100%;
  }
`
export const IssueBoard = styled.div`
  display: flex;
  inline-size: 100%;
  block-size: fit-content;
  border-radius: var(--od-x-radius-block);
  padding: var(--od-x-space-2-5);
  border-width: var(--od-x-hairline);
  border-style: ridge;
  border-color: var(--od-border);
  max-block-size: calc(15 * var(--od-x-space-2-5));
  overflow-y: auto;
  ${props => props.emptyboard && css`
    min-block-size: calc(7.5 * var(--od-x-space-2-5));
  `}
`
export const UploadedImages = styled.div`
  position: absolute;
  inline-size: 100%;
  padding: calc(var(--od-x-space-2-5) + var(--od-x-hairline));
  top: 0;
  left: 0;
  display: flex;
  flex-wrap: wrap;
  z-index: var(--od-x-layer-raised);
  img {
    inline-size: 18.6%;
    min-block-size: 24%;
    object-fit: cover;
    margin: var(--od-x-space-half);
  }

`
