import styled, { keyframes } from 'styled-components'
import { Button } from '../../Shared/Product'

const muted = 'var(--od-x-text-subtle)'
const heading = 'var(--od-text)'
const border = 'var(--od-border)'

export const Container = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-4);
  inline-size: 100%;
`

export const Toolbar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-3);
  flex-wrap: wrap;
`

export const SearchWrapper = styled.div`
  flex: 1;
  min-inline-size: var(--od-x-search-min);
  max-inline-size: var(--od-x-search);
`

export const ToolbarActions = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-3);
  margin-inline-start: auto;
`

// The cooldown bar lives along the bottom edge of the button, so it positions against it and clips to it.
export const RefreshButton = styled(Button)`
  position: relative;
  overflow: hidden;
`

const drain = keyframes`
  from { transform: scaleX(1); }
  to { transform: scaleX(0); }
`

/** Seconds left before Refresh works again, next to the label. */
export const CooldownCount = styled.span`
  font-variant-numeric: tabular-nums;
  color: ${muted};
`

/** Thin bar along the bottom of the button that empties over the cooldown. */
export const CooldownBar = styled.span`
  position: absolute;
  inset-inline: 0;
  inset-block-end: 0;
  block-size: var(--od-x-indicator);
  transform-origin: left center;
  background: var(--od-action);
  animation: ${drain} ${props => props.$durationMs}ms linear forwards;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
    opacity: 0.4;
  }
`

export const LimitList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--od-space-3);
`

export const LimitCard = styled.li`
  padding: var(--od-space-3) var(--od-space-4);
  border: var(--od-stroke) solid ${border};
  border-radius: var(--od-radius-component);
  display: flex;
  flex-direction: column;
  gap: var(--od-space-2);
`

export const CardHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--od-space-3);
`

export const CardTitle = styled.h3`
  margin: 0;
  font-size: var(--od-type-content-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-ui);
  color: ${heading};
  word-break: break-word;
`

export const CardMeta = styled.p`
  margin: var(--od-x-space-half) 0 0;
  font-size: var(--od-type-secondary-size);
  line-height: var(--od-x-leading-ui);
  color: ${muted};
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
  background: var(--od-surface-subtle);

  &[data-status='exceeded'] {
    color: var(--od-danger-functional);
    background: var(--od-danger-soft);
  }

  &[data-status='warning'] {
    background: var(--od-warning-soft);
  }

  &[data-status='ok'] {
    background: var(--od-success-soft);
  }
`

export const ProgressTrack = styled.div`
  block-size: var(--od-x-dot-lg);
  border-radius: var(--od-radius-control);
  overflow: hidden;
  background: var(--od-surface-subtle);
  box-shadow: inset 0 0 0 var(--od-stroke) ${border};
`

export const ProgressFill = styled.div`
  block-size: 100%;
  inline-size: ${props => props.$pct}%;
  background: var(--od-border-strong);
  transition: inline-size var(--od-duration-slow) var(--od-ease-standard);

  &[data-status='exceeded'] {
    background: var(--od-danger-signal);
  }

  &[data-status='warning'] {
    background: var(--od-warning-signal);
  }

  &[data-status='ok'] {
    background: var(--od-success-signal);
  }
`

export const CardFooter = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--od-space-2) var(--od-space-4);
  flex-wrap: wrap;
  font-size: var(--od-type-content-size);
  color: ${heading};
`

export const UsageText = styled.span`
  strong {
    font-weight: var(--od-font-weight-semibold);
  }
`

export const Percent = styled.span`
  margin-inline-start: var(--od-x-space-1-5);
  color: ${props => props.$status === 'exceeded' ? 'var(--od-danger-functional)' : muted};
  font-weight: ${props => props.$status === 'exceeded' ? 'var(--od-font-weight-semibold)' : 'var(--od-font-weight-regular)'};
`

export const FooterMeta = styled.span`
  font-size: var(--od-type-secondary-size);
  color: ${muted};
`
