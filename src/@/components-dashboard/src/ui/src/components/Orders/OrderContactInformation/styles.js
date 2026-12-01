import React from 'react'
import styled from 'styled-components'

// OrderContactInformation draws itself with its own classes; what stays here is what OrderToPrint (the printed order) and
// CompanySelector import, plus the pieces the guards of the order details pin.

export const BusinessInfo = styled.div`
  display: flex;
  align-items: center;
  padding: var(--od-x-space-3-5) 0;
  position: relative;
  min-inline-size: 0;

  > svg {
    position: absolute;
    inset-block-start: var(--od-space-6);
    inset-inline-end: var(--od-x-space-2-5);
    transition: all var(--od-duration-base) var(--od-ease-standard);
  }
`

export const PhotoWrapper = styled.div`
  max-inline-size: calc(var(--od-x-avatar-lg) * 1.5);
  max-block-size: calc(var(--od-x-avatar-lg) * 1.5);
  block-size: calc(var(--od-x-avatar-lg) * 1.5);
  inline-size: calc(var(--od-x-avatar-lg) * 1.5);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--od-shadow-1);
  border-radius: var(--od-radius-component);

  svg {
    inline-size: calc(var(--od-x-avatar-lg) * 1.25);
    block-size: calc(var(--od-x-avatar-lg) * 1.25);
    border-radius: 50%;
  }
`

const PhotoStyled = styled.div`
  display: flex;
  inline-size: 100%;
  block-size: 100%;
  box-sizing: border-box;
  position: relative;
  background-repeat: no-repeat, repeat;
  background-size: cover;
  object-fit: cover;
  background-position: center;
  border-radius: var(--od-radius-panel);
`

export const Photo = (props) => {
  return (
    <PhotoStyled
      {...props}
      style={{ backgroundImage: `url(${props.bgimage})` }}
    >
      {props.children}
    </PhotoStyled>
  )
}

export const InfoContent = styled.div`
  flex: 1;
  min-inline-size: 0;
  > div {
    display: flex;
    align-items: center;
    min-inline-size: 0;

    > p {
      display: flex;
      margin: 0;
      font-weight: var(--od-font-weight-regular);
      min-inline-size: 0;
      overflow-wrap: anywhere;
      color: var(--od-text);
    }
  }

  > p {
    color: var(--od-text-muted);
    font-size: var(--od-type-secondary-size);
    margin: 0;
  }

  .name-small {
    font-size: var(--od-type-secondary-size);
  }

  margin-inline-start: var(--od-x-space-3-5);
`

export const CustomerInfo = styled(BusinessInfo)``

export const ReviewWrapper = styled.div`
  margin-top: var(--od-space-5);
  label {
    font-size: var(--od-type-control-size);
    font-weight: var(--od-font-weight-medium);
    margin-bottom: var(--od-space-3);
  }
  textarea {
    inline-size: 100%;
  }
`

export const DriverInfoContainer = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
`
export const DriverInfo = styled(BusinessInfo)``

export const CompanySelectorContainer = styled.div`
  display: flex;
  flex-direction: column;
  margin-top: var(--od-space-5);
  margin-bottom: var(--od-space-3);
  > p {
    font-size: var(--od-type-control-size);
    margin-top: 0;
    margin-bottom: var(--od-x-space-3-5);
  }
  > div {
    inline-size: 100%;
    border-radius: var(--od-radius-component);
    background-color: var(--od-surface-subtle);

    > div {
      &:first-child {
        border: none;
        block-size: var(--od-x-row-comfortable);
      }
      > div:first-child {
        color: var(--od-text);
      }
    }
  }
`
export const DriverSelectorContainer = styled.div`
  display: flex;
  flex-direction: column;
  margin-top: var(--od-space-5);
  margin-bottom: var(--od-space-3);
  > p {
    font-size: var(--od-type-control-size);
    margin-top: 0;
    margin-bottom: var(--od-x-space-3-5);
  }
  > div {
    inline-size: 100%;
    border-radius: var(--od-radius-component);
    background-color: var(--od-surface-subtle);

    > div {
      > div {
        &:first-child {
          border: none;
          block-size: var(--od-x-row-comfortable);
        }
        > div:first-child {
          color: var(--od-text);
        }
      }
    }
  }
`
export const CutsomerDetail = styled.div`
  border-bottom: var(--od-stroke) solid var(--od-border);
  padding-bottom: var(--od-x-space-3-5);
  margin-bottom: var(--od-x-space-3-5);
  inline-size: 100%;
`

export const CustomerInfoTable = styled.table`
  inline-size: 100%;
  table-layout: fixed;

  tr {
    td {
      color: var(--od-text-muted);
      font-size: var(--od-type-secondary-size);
      margin: 0;
      padding-block: var(--od-space-1);
      vertical-align: top;
      overflow-wrap: anywhere;
      word-break: break-word;

      &:first-child {
        inline-size: 34%;
        padding-inline-end: var(--od-space-3);
        color: var(--od-text);
      }

      > a {
        color: var(--od-action-content);
        transition: all var(--od-duration-base) linear;
        &:hover {
          color: var(--od-action-hover);
        }
        &:focus-visible {
          outline: var(--od-focus-ring-width) solid var(--od-focus);
          outline-offset: var(--od-focus-ring-offset);
        }
      }
    }
  }

  @media (prefers-reduced-motion: reduce) {
    a {
      transition: none;
    }
  }
`

export const ReviewButton = styled.button.attrs({ type: 'button' })`
  cursor: pointer;
  min-block-size: var(--od-touch-target-minimum);
  padding: 0 var(--od-space-2);
  border: 0;
  border-radius: var(--od-radius-control);
  background: transparent;
  color: var(--od-action-content);
  font-size: var(--od-type-control-size);
  text-decoration: underline;

  &:hover {
    background: var(--od-action-soft);
  }

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus);
    outline-offset: var(--od-focus-ring-offset);
  }
`

export const CustomerEditWrapper = styled.div`
  input {
    inline-size: 100%;
    margin-bottom: var(--od-space-3);
  }
  .input-autocomplete {
    inline-size: 100%;
    background: var(--od-surface);
    border: var(--od-stroke) solid var(--od-border);
    border-radius: var(--od-radius-component);
    font-size: var(--od-type-control-value-size);
    padding: var(--od-x-space-2-5) var(--od-x-space-3-5);
    outline: none;
    ::placeholder {
      color: var(--od-text-muted);
    }

    &:-ms-input-placeholder {
      color: var(--od-text-muted);
    }

    &::-ms-input-placeholder { /* Microsoft Edge */
      color: var(--od-text-muted);
    }
    &:focus {
      border-color: var(--od-focus);
      outline: var(--od-focus-ring-width) solid var(--od-focus);
      outline-offset: var(--od-focus-ring-offset);
    }
  }
  button {
    margin-top: var(--od-x-space-2-5);
    display: block;
    block-size: var(--od-x-row-comfortable);
    border-radius: var(--od-radius-component);
    margin-inline-start: auto;
  }
`
