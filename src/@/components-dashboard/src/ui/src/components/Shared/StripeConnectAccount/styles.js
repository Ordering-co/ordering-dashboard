import styled from 'styled-components'

// redesign tokens only (--od-*, --od-x-*). The toned pill states (ready/pending/review) moved to
// Product's StatusBadge (status.css); AccountBadge stays for the two states it has no family for: «Test mode»
// and the «none» (not connected) status.
export const AccountCard = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-3);
  padding: calc(var(--od-space-4) + var(--od-space-1));
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-panel);
  background: var(--od-surface);
`

export const AccountHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-2);
`

export const AccountTitle = styled.h3`
  margin: 0;
  font-size: var(--od-x-type-lead-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-ui);
  color: var(--od-text);
`

export const AccountHelp = styled.p`
  margin: 0;
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-text-muted);
`

export const AccountBadges = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--od-x-space-1-5);
`

export const AccountBadge = styled.span`
  padding: var(--od-x-space-half) var(--od-x-space-2-5);
  border-radius: var(--od-radius-round);
  font-size: var(--od-x-type-caption-size);
  line-height: var(--od-x-leading-ui);
  white-space: nowrap;
  color: var(--od-text-muted);
  background: var(--od-surface-subtle);
`

export const AccountId = styled.p`
  margin: 0;
  font-family: var(--od-font-mono);
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);
  word-break: break-all;
  color: var(--od-text);
`

export const AccountChecks = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-1);
  margin: 0;
  padding: 0;
  list-style: none;
`

export const AccountCheck = styled.li`
  display: flex;
  align-items: center;
  gap: var(--od-space-2);
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-text-muted);

  svg {
    flex-shrink: 0;
    color: ${({ $ok }) => $ok ? 'var(--od-success-functional)' : 'var(--od-border-strong)'};
  }
`

export const AccountError = styled.p`
  margin: 0;
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-danger-functional);
`

export const AccountActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--od-space-2);
`
