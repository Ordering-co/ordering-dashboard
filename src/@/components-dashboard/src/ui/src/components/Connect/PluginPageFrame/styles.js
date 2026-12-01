import styled, { keyframes } from 'styled-components'

// every value is a --od-* / --od-x-* token (the literal guard fails on anything else).
const spin = keyframes`
  to { transform: rotate(360deg); }
`

export const Box = styled.div`
  position: relative;
  inline-size: 100%;
  transition: height var(--od-duration-base) ease;
`

export const Loading = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--od-space-3);
  color: var(--od-text-muted);
  font-size: var(--od-type-content-size);
`

export const Spinner = styled.div`
  inline-size: var(--od-space-6);
  block-size: var(--od-space-6);
  border-radius: var(--od-radius-round);
  border-width: var(--od-x-indicator);
  border-style: solid;
  border-color: var(--od-border);
  border-block-start-color: var(--od-action);
  animation: ${spin} var(--od-duration-reveal) linear infinite;
`

export const Frame = styled.iframe`
  display: block;
  inline-size: 100%;
  block-size: 100%;
  border: 0;
  opacity: ${({ $loaded }) => $loaded ? 1 : 0};
  transition: opacity var(--od-duration-base) ease;
`
