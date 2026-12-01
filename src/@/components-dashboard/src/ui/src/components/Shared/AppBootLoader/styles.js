import styled, { keyframes } from 'styled-components'

const shimmer = keyframes`
  0% { transform: translateX(-100%); }
  100% { transform: translateX(100%); }
`

/**
 * the loader's own layout moved to ./app-boot-loader.css (odc-boot-* classes, same
 * tokens as this file). This file keeps only what a real consumer outside AppBootLoader still
 * imports: Connect/WhatsAppBots/WhatsAppTranslationsModal.js reads Bone and SrOnly from here with
 * literal $width/$height/$radius props ('14px', '100%', '8px'…); migrates that modal
 * to Product's Skeleton. Both are tokenized the same way as Skeleton (feedback.css's
 * .odc-skeleton): background var(--od-x-skeleton), shimmer var(--od-x-shimmer), default radius
 * var(--od-radius-control).
 */
export const SrOnly = styled.span`
  position: absolute;
  width: var(--od-x-hairline);
  height: var(--od-x-hairline);
  padding: 0;
  margin: calc(var(--od-x-hairline) * -1);
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
`

export const Bone = styled.div`
  position: relative;
  overflow: hidden;
  border-radius: ${props => props.$radius || 'var(--od-radius-control)'};
  background: var(--od-x-skeleton);
  width: ${props => props.$width || '100%'};
  height: ${props => props.$height || '100%'};

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(
      90deg,
      transparent 0%,
      var(--od-bg) 50%,
      transparent 100%
    );
    animation: ${shimmer} var(--od-x-shimmer) ease-out infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    &::after {
      animation: none;
      background: none;
    }
  }
`
