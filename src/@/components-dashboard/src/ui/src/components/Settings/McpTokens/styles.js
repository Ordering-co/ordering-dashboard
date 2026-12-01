import React, { useEffect, useRef } from 'react'
import styled, { css } from 'styled-components'
import { Button } from '../../Shared/Product'

// the third text level (5.11:1 on white). The legacy `secundaryContrast` grey is 3.95:1.
const muted = () => 'var(--od-x-text-subtle)'
const heading = 'var(--od-text)'
const border = 'var(--od-border)'
const primary = 'var(--od-action)'
const subtle = 'var(--od-surface-subtle)'

export const Container = styled.div`
  inline-size: 100%;
  padding: var(--od-space-4);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: var(--od-space-5);
  color: ${heading};
`

export const Header = styled.div`
  h1 {
    margin: 0 0 var(--od-x-space-1-5);
    font-size: var(--od-type-title-size);
    font-weight: var(--od-font-weight-bold);
  }

  p {
    margin: 0;
    font-size: var(--od-type-content-size);
    line-height: var(--od-x-leading-body);
    color: ${muted};
  }
`

export const Section = styled.section`
  details summary { min-block-size: var(--od-x-target-coarse); display: flex; align-items: center; gap: var(--od-space-2); cursor: pointer; list-style: none; }
  details summary::-webkit-details-marker { display: none; }
  /* : display: flex drops the native marker, so the summary draws its own arrow, which turns when it opens. */
  details summary::before {
    content: '';
    flex-shrink: 0;
    inline-size: var(--od-x-dot);
    block-size: var(--od-x-dot);
    border-right: var(--od-x-indicator) solid currentColor;
    border-bottom: var(--od-x-indicator) solid currentColor;
    transform: ${props => props.theme?.rtl ? 'rotate(135deg)' : 'rotate(-45deg)'};
  }
  details[open] > summary::before { transform: rotate(45deg); }
  details summary:focus-visible, a:focus-visible {
    outline-width: var(--od-focus-ring-width);
    outline-style: solid;
    outline-color: var(--od-focus);
    outline-offset: var(--od-focus-ring-offset);
  }
  a { display: inline-flex; align-items: center; min-block-size: var(--od-x-target-coarse); }

  display: flex;
  flex-direction: column;
  gap: var(--od-space-3);

  > h2 {
    margin: 0;
    font-size: var(--od-type-section-title-size);
    font-weight: var(--od-font-weight-semibold);
  }

  > p {
    margin: 0;
    font-size: var(--od-type-content-size);
    line-height: var(--od-x-leading-body);
    color: ${muted};
  }
`

export const SectionHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-3);
  flex-wrap: wrap;

  h2 {
    margin: 0;
    font-size: var(--od-type-section-title-size);
    font-weight: var(--od-font-weight-semibold);
  }
`

export const ComingSoon = styled.div`
  padding: var(--od-space-5) var(--od-space-4);
  border: var(--od-stroke) dashed ${border};
  border-radius: var(--od-radius-component);
  display: flex;
  flex-direction: column;
  gap: var(--od-space-3);

  > span {
    align-self: flex-start;
    padding: var(--od-x-space-half) var(--od-x-space-2-5);
    border-radius: var(--od-radius-round);
    font-size: var(--od-type-secondary-size);
    font-weight: var(--od-font-weight-semibold);
    line-height: var(--od-x-leading-ui);
    color: ${primary};
    background: var(--od-action-soft);
  }

  h3 {
    margin: 0;
    font-size: var(--od-type-section-title-size);
    font-weight: var(--od-font-weight-semibold);
  }

  p, li {
    margin: 0;
    font-size: var(--od-type-content-size);
    line-height: var(--od-x-leading-body);
    color: ${muted};
  }

  ul {
    margin: 0;
    padding-inline-start: var(--od-space-5);
  }
`

export const CopyRow = styled.div`
  display: flex;
  align-items: stretch;
  gap: var(--od-space-2);

  code {
    flex: 1;
    min-inline-size: 0;
    padding: var(--od-x-space-2-5) var(--od-space-3);
    border: var(--od-stroke) solid ${border};
    border-radius: var(--od-radius-component);
    background: ${subtle};
    font-size: var(--od-type-identifier-size);
    color: ${heading};
    overflow-x: auto;
    white-space: nowrap;
  }
`

export const CodeBlock = styled.div`
  position: relative;

  pre {
    margin: 0;
    padding: var(--od-space-3) var(--od-x-space-3-5);
    padding-inline-end: var(--od-space-9);
    border: var(--od-stroke) solid ${border};
    border-radius: var(--od-radius-component);
    background: ${subtle};
    font-size: var(--od-type-identifier-size);
    line-height: var(--od-x-leading-body);
    color: ${heading};
    overflow-x: auto;
    white-space: pre;
  }

  /* redesign stores 5.18: the copy is P/CopyButton (its root is .odc-copy) */
  .odc-copy {
    position: absolute;
    inset-block-start: var(--od-space-2);
    inset-inline-end: var(--od-space-2);
  }
`

export const TokenList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--od-x-space-2-5);
`

export const TokenCard = styled.li`
  padding: var(--od-space-3) var(--od-x-space-3-5);
  border: var(--od-stroke) solid ${border};
  border-radius: var(--od-radius-component);
  display: flex;
  align-items: center;
  gap: var(--od-space-3);

  ${props => props.$inactive && css`
    background: ${subtle};

    h3 {
      color: ${muted};
    }
  `}
`

export const TokenMain = styled.div`
  flex: 1;
  min-inline-size: 0;
  display: flex;
  flex-direction: column;
  gap: var(--od-space-1);
`

export const TokenTitle = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-2);
  min-inline-size: 0;

  h3 {
    margin: 0;
    min-inline-size: 0;
    font-size: var(--od-type-content-size);
    font-weight: var(--od-font-weight-semibold);
    line-height: var(--od-x-leading-ui);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`

export const ScopePill = styled.span`
  flex-shrink: 0;
  padding: 0 var(--od-x-space-1-5);
  border: var(--od-stroke) solid ${props => props.$write ? primary : border};
  border-radius: var(--od-radius-control);
  font-size: var(--od-type-secondary-size);
  line-height: var(--od-x-leading-ui);
  color: ${props => props.$write ? primary : muted};
  white-space: nowrap;
`

/** Facts on one line, separated by a dot; they wrap on narrow panels. */
export const TokenFacts = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: var(--od-space-2);
  row-gap: var(--od-x-space-half);
  font-size: var(--od-type-secondary-size);
  line-height: var(--od-x-leading-ui);
  color: ${muted};

  > * + *::before {
    content: '·';
    margin-inline-end: var(--od-space-2);
    color: ${border};
  }

  code {
    font-size: var(--od-type-identifier-size);
    color: ${muted};
  }

  span[title] {
    cursor: help;
  }
`

export const Warn = styled.strong`
  font-weight: var(--od-font-weight-semibold);
  color: var(--od-danger-functional);
`

export const TokenSide = styled.div`
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: var(--od-space-3);
`

export const StatusBadge = styled.span`
  flex-shrink: 0;
  padding: var(--od-x-space-half) var(--od-space-2);
  border-radius: var(--od-radius-round);
  font-size: var(--od-type-secondary-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-ui);
  white-space: nowrap;
  color: var(--od-text);
  background: var(--od-border);

  &[data-status='active'] {
    background: var(--od-success-soft);
  }

  &[data-status='expired'] {
    background: var(--od-warning-soft);
  }

  &[data-status='revoked'] {
    color: var(--od-danger-functional);
    background: var(--od-danger-soft);
  }
`

// Revoke and Create a replacement: a text action on the Product link button, with the 44px target of
export const LinkAction = styled(Button).attrs({ variant: 'link' })`
  flex-shrink: 0;
  min-height: var(--od-x-target-coarse);
`

export const DangerLinkAction = styled(LinkAction)`
  color: var(--od-danger-functional);
`

export const InactiveToggle = styled(Button).attrs({ variant: 'ghost', size: 'sm' })`
  align-self: flex-start;
`

export const LoadMore = styled.div`
  display: flex;
  justify-content: center;
`

export const GuideActions = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-2);
  flex-wrap: wrap;

  .odc-copy {
    margin-inline-start: auto;
  }

  .odc-copy .odc-btn {
    min-height: var(--od-x-target-coarse);
  }
`

export const Steps = styled.ol`
  margin: 0;
  padding: 0;
  list-style: none;
  counter-reset: step;
  display: flex;
  flex-direction: column;
  gap: var(--od-space-4);

  > li {
    position: relative;
    counter-increment: step;
    padding-inline-start: var(--od-space-6);
    display: flex;
    flex-direction: column;
    gap: var(--od-space-2);

    &::before {
      content: counter(step);
      position: absolute;
      inset-block-start: 0;
      inset-inline-start: 0;
      inline-size: var(--od-x-icon-lg);
      block-size: var(--od-x-icon-lg);
      display: grid;
      place-items: center;
      border-radius: 50%;
      background: var(--od-action-soft);
      color: ${primary};
      font-size: var(--od-type-secondary-size);
      font-weight: var(--od-font-weight-semibold);
    }

    h3 {
      margin: 0;
      font-size: var(--od-type-content-size);
      font-weight: var(--od-font-weight-semibold);
      line-height: var(--od-x-icon-lg);
    }

    p {
      margin: 0;
      font-size: var(--od-type-content-size);
      line-height: var(--od-x-leading-body);
      color: ${muted};
    }

    code {
      font-size: var(--od-type-identifier-size);
    }
  }
`

export const OptionLabel = styled.p`
  && {
    font-size: var(--od-type-secondary-size);
    font-weight: var(--od-font-weight-semibold);
    text-transform: uppercase;
    letter-spacing: var(--od-tracking-label);
    color: ${muted};
  }
`

export const PromptRow = styled(CopyRow)`
  code {
    font-family: inherit;
    white-space: normal;
  }
`

/* Create form */

export const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-4);
  color: ${heading};
`

export const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-2);
`

export const FieldHelp = styled.p`
  margin: 0;
  font-size: var(--od-type-secondary-size);
  line-height: var(--od-x-leading-ui);
  color: ${muted};
`

export const DataNotice = styled.div`
  padding: var(--od-x-space-3-5) var(--od-space-4);
  border-radius: var(--od-radius-component);
  background: var(--od-warning-soft);
  font-size: var(--od-type-content-size);
  line-height: var(--od-x-leading-body);

  h3 {
    margin: 0 0 var(--od-space-2);
    font-size: var(--od-type-content-size);
    font-weight: var(--od-font-weight-semibold);
  }

  p {
    margin: 0 0 var(--od-space-2);
  }

  ul {
    margin: 0 0 var(--od-space-3);
    padding-inline-start: var(--od-space-5);
  }

  li {
    margin-block-end: var(--od-x-space-1-5);
  }

  .odc-checkbox-text {
    font-weight: var(--od-font-weight-semibold);
  }
`

export const FormActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: var(--od-x-space-2-5);
  flex-wrap: wrap;
`

/* One-time secret */

// the create form (whose name field has the focus) is replaced by this view, which would leave the focus on the
// body. Once mounted, the view moves the focus to the copy button of the new key.
const SecretViewBase = ({ children, ...props }) => {
  const ref = useRef(null)
  useEffect(() => {
    ref.current?.querySelector('button')?.focus()
  }, [])
  return <div ref={ref} {...props}>{children}</div>
}

export const SecretView = styled(SecretViewBase)`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-4);
  color: ${heading};

  > p {
    margin: 0;
    font-size: var(--od-type-content-size);
    line-height: var(--od-x-leading-body);
    color: ${muted};
  }

  ${CopyRow} code {
    white-space: normal;
    word-break: break-all;
    font-size: var(--od-type-identifier-size);
  }
`

// main (MCP 287e6d9a) on P/CopyButton: its root is .odc-copy (redesign stores 5.18, )
export const SetupSection = styled(Section)`
  && p, && .odc-copy { color: var(--od-text); }
  ${Steps} > li::before { color: var(--od-text); }
  pre:focus-visible {
    outline-width: var(--od-focus-ring-width);
    outline-style: solid;
    outline-color: var(--od-focus);
    outline-offset: var(--od-focus-ring-offset);
  }
`
