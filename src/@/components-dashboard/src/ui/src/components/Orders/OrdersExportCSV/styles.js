import styled, { css } from 'styled-components'

// redesign 5.2 audit-3: the trigger is the Product Menu, dressed by content-header.css. The old
// `> button { height: 42px; margin-inline-end: 14px }` won over it whenever Base UI's focus guards
// became the first child, and the trigger grew 10px when the menu opened.
export const ExportContainer = styled.div`
  position: relative;
`

export const PopoverContainer = styled.div`
  position: absolute;
  margin-top: var(--od-space-1);
  padding: var(--od-space-1) 0;
  background: var(--od-surface);
  box-shadow: var(--od-x-pop-shadow);
  border-radius: var(--od-radius-component);
  z-index: calc(var(--od-x-layer-notice) - 10);

  inset-inline-end: var(--od-x-space-3-5);

  ${({ disabled }) => disabled && css`
    pointer-events: none;
  `}
`

export const Item = styled.div`
  padding: var(--od-x-space-half) var(--od-x-page-gutter);
  white-space: nowrap;
  cursor: pointer;
  &:hover {
    background-color: var(--od-surface-subtle);
  }
`

export const ExportCSVResult = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;

  h1 {
    font-size: var(--od-type-title-size);
    color: var(--od-text);
  }

  button {
    inline-size: 100%;
    padding-top: var(--od-space-1);
    padding-bottom: var(--od-space-1);
    margin-top: var(--od-x-page-gutter);
  }
`

export const ErrorMessage = styled.p`
  text-align: center;
  margin: var(--od-space-1) 0;
  color: var(--od-text);
`

export const TabsSelectContainer = styled.div`
  display: flex;
  flex-direction: column;
  inline-size: 100%;

  h1 {
    font-size: var(--od-type-title-size);
    text-align: center;
    color: var(--od-text);
  }

  button {
    inline-size: 100%;
    padding-top: var(--od-space-1);
    padding-bottom: var(--od-space-1);
    margin-top: var(--od-x-page-gutter);
  }
`

export const TabsList = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-3);
  margin-top: var(--od-x-space-2-5);
`

export const TabItem = styled.label`
  display: flex;
  align-items: center;
  cursor: pointer;
  color: var(--od-text);

  input {
    margin-inline-end: var(--od-x-space-2-5);
  }
`
