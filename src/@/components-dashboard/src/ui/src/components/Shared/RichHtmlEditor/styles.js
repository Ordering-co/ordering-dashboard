import styled from 'styled-components'
import { Tabs } from '../Product'

// redesign every value here is a design token (--od-* / --od-x-*) or a typography role. `ToolButton`,
// `Notice` and `CodeTabs` are gone: the toolbar buttons, the lost-code notice and the code tabs are Shared/Product's
// IconButton, InlineNotice and Tabs/TabPanel now; their own CSS lives in Product.

export const EditorShell = styled.div`
  min-width: 0;
  border: var(--od-x-hairline) solid ${props => props.invalid ? 'var(--od-danger-functional)' : 'var(--od-x-field-border)'};
  border-radius: var(--od-radius-component);
  background: var(--od-bg);
  overflow: hidden;
`

export const ToolbarBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--od-space-1);
  padding: var(--od-x-space-1-5);
  border-bottom: var(--od-x-hairline) solid var(--od-border);
  background: var(--od-surface-subtle);
`

export const ToolGroup = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--od-x-space-half);

  & + & {
    padding-inline-start: var(--od-space-1);
    border-inline-start: var(--od-x-hairline) solid var(--od-border);
  }
`

// The disclosure triangle is a CSS border triangle, not an inline SVG: a data-URI image does not resolve --od-*
// custom properties, so a token-correct caret can only be drawn as a real DOM node or a border shape.
export const ToolSelectWrap = styled.span`
  position: relative;
  display: inline-flex;

  &::after {
    content: '';
    position: absolute;
    inset-inline-end: var(--od-x-space-2-5);
    inset-block-start: 50%;
    translate: 0 -50%;
    border-inline: var(--od-space-1) solid transparent;
    border-block-start: var(--od-space-1) solid var(--od-text);
    pointer-events: none;
  }
`

export const ToolSelect = styled.select`
  height: var(--od-x-control-height);
  padding-inline-start: var(--od-x-space-2-5);
  padding-inline-end: var(--od-space-6);
  border: var(--od-x-hairline) solid var(--od-x-field-border);
  border-radius: var(--od-radius-component);
  appearance: none;
  background: var(--od-bg);
  color: var(--od-text);
  font: inherit;
  font-size: var(--od-x-type-ui-size);
  cursor: pointer;

  &::-ms-expand {
    display: none;
  }

  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
`

export const ColorTool = styled.label`
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--od-x-space-half);
  width: var(--od-x-control-height);
  height: var(--od-x-control-height);
  margin: 0;
  border-radius: var(--od-radius-component);
  color: var(--od-text);
  cursor: pointer;
  opacity: ${props => props.$disabled ? 0.4 : 1};

  &:hover {
    background: ${props => props.$disabled ? 'transparent' : 'var(--od-x-hover)'};
  }

  > span {
    width: var(--od-x-checkbox-box);
    height: calc(var(--od-x-hairline) * 3);
    border-radius: var(--od-x-indicator);
  }

  input {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    padding: 0;
    border: 0;
    opacity: 0;
    cursor: inherit;
  }
`

export const VisualArea = styled.div`
  .ProseMirror {
    min-height: calc(var(--od-x-control-height) * 6.25);
    max-height: calc(var(--od-x-control-height) * 15);
    overflow-y: auto;
    padding: var(--od-space-3) var(--od-x-space-3-5);
    outline: none;
    color: var(--od-text);
    font-size: var(--od-x-type-body-size);
    line-height: var(--od-x-leading-body);

    p, h1, h2, h3, h4, h5, h6, ul, ol, blockquote, pre, table {
      margin: 0 0 var(--od-space-2);
    }

    ul, ol {
      padding-inline-start: var(--od-space-6);
    }

    blockquote {
      padding-inline-start: var(--od-space-3);
      border-inline-start: calc(var(--od-x-hairline) * 3) solid var(--od-border);
      color: var(--od-x-text-subtle);
    }

    pre {
      padding: var(--od-space-2) var(--od-space-3);
      border-radius: var(--od-radius-component);
      background: var(--od-surface-subtle);
      font-family: var(--od-font-mono);
    }

    img, iframe {
      max-inline-size: 100%;
    }

    img {
      height: auto;
    }

    table {
      inline-size: 100%;
      border-collapse: collapse;
    }

    td, th {
      padding: var(--od-x-space-1-5) var(--od-space-2);
      border: var(--od-x-hairline) solid var(--od-border);
      vertical-align: top;
    }

    p.is-editor-empty::before {
      content: attr(data-placeholder);
      float: inline-start;
      height: 0;
      color: var(--od-x-text-subtle);
      pointer-events: none;
    }

    button {
      font-family: inherit;
    }

    .selectedCell {
      background: var(--od-x-selected);
    }
  }
`

export const CodeArea = styled.textarea`
  display: block;
  box-sizing: border-box;
  inline-size: 100%;
  min-height: calc(var(--od-x-control-height) * 6.25);
  padding: var(--od-space-3) var(--od-x-space-3-5);
  border: 0;
  outline: none;
  resize: vertical;
  background: var(--od-bg);
  color: var(--od-text);
  font-family: var(--od-font-mono);
  font-size: var(--od-x-type-ui-size);
`

// The same box stands in for the editor while its chunk loads, so the shell keeps its height and the page doesn't jump.
export const CodeHost = styled.div`
  min-height: calc(var(--od-x-control-height) * 7.5);

  .cm-editor {
    min-height: calc(var(--od-x-control-height) * 7.5);
  }
`

export const PreviewFrame = styled.iframe`
  display: block;
  inline-size: 100%;
  height: calc(var(--od-x-control-height) * 11.25);
  border: 0;
  background: var(--od-bg);
`

export const TabHint = styled.p`
  margin: 0;
  padding: var(--od-space-2) var(--od-x-space-3-5);
  border-top: var(--od-x-hairline) solid var(--od-border);
  background: var(--od-surface-subtle);
  color: var(--od-x-text-subtle);
  font-size: var(--od-x-type-caption-size);
`

// Tabs asks its host for room around the list (its focus ring and the tabs' negative inline margin); the shell clips overflow.
export const CodeTabs = styled(Tabs)`
  padding: var(--od-x-space-1-5) var(--od-x-space-2-5) 0;
`
