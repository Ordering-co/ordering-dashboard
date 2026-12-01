import styled, { css } from 'styled-components'

export const StripeConnectStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-4);
`

export const StripeConnectTabs = styled.div`
  display: flex;
  gap: var(--od-space-5);
  border-bottom: var(--od-x-hairline) solid var(--od-border);
  overflow-x: auto;
`

export const StripeConnectTab = styled.button`
  appearance: none;
  background: transparent;
  border: 0;
  border-bottom: var(--od-x-indicator) solid transparent;
  margin-bottom: calc(var(--od-x-hairline) * -1);
  padding: var(--od-x-space-2-5) 0;
  font-size: var(--od-type-content-size);
  line-height: var(--od-x-leading-body);
  white-space: nowrap;
  color: var(--od-x-text-subtle);
  cursor: pointer;

  ${({ active }) => active && css`
    color: var(--od-text);
    font-weight: var(--od-font-weight-semibold);
    border-bottom-color: var(--od-text);
  `}
`

export const StripeConnectPanel = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-5);
  min-width: 0;
`

export const RuleFootnote = styled.p`
  margin: 0;
  font-size: var(--od-type-control-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-x-text-subtle);
`

export const RedirectUriCard = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-2);
  padding: var(--od-space-4);
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-panel);
  min-width: 0;
`

export const RedirectUriTitle = styled.h3`
  margin: 0;
  font-size: var(--od-type-content-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-body);
  color: var(--od-text);
`

export const RedirectUriText = styled.p`
  margin: 0;
  font-size: var(--od-type-control-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-text-muted);
`

export const RedirectUriItem = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-1);
  min-width: 0;
`

export const RedirectUriLabel = styled.span`
  font-size: var(--od-type-control-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-ui);
  color: var(--od-text);
`

export const RedirectUriRow = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-2);
  min-width: 0;
`

export const RedirectUriValue = styled.code`
  flex: 1;
  min-width: 0;
  padding: var(--od-space-2) var(--od-x-space-2-5);
  border-radius: var(--od-radius-component);
  font-size: var(--od-type-control-size);
  line-height: var(--od-x-leading-ui);
  overflow-wrap: anywhere;
  user-select: all;
  color: var(--od-text);
  background: var(--od-surface-subtle);
`

export const RedirectUriNotes = styled.ul`
  margin: 0;
  padding-inline-start: var(--od-space-5);
  font-size: var(--od-type-control-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-text-muted);
`
