import styled, { css } from 'styled-components'

export const OrderStatusFilterContainer = styled.div`
  border-bottom: var(--od-x-hairline) solid var(--od-border);
`

export const Tab = styled.button.attrs({ type: 'button' })`
  padding: var(--od-x-space-2-5) 0;
  border: 0;
  background: transparent;
  margin-inline-end: var(--od-space-6);
  cursor: pointer;
  color: var(--od-text);
  white-space: nowrap;
  font-size: var(--od-type-control-size);

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }

  @media (pointer: coarse) {
    min-height: var(--od-x-target-coarse);
  }

  ${({ active }) => active && css`
    color: var(--od-action-content);
    border-bottom: var(--od-x-indicator) solid var(--od-action);
    font-weight: var(--od-font-weight-medium);
  `}

  ${({ active }) => !active && css`
    color: var(--od-text-muted);
  `}

  @keyframes spinner-content {
    0% { transform: rotate(0) }
    100% { transform: rotate(360deg) }
  }

  svg {
    animation: spinner-content var(--od-duration-reveal) linear infinite;
    color: var(--od-text);
  }
`
