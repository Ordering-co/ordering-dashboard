import styled from 'styled-components'

// every value is a --od-* / --od-x-* token (the literal guard fails on anything else).
// The play button sits over the video until it plays.
export const VideoContainer = styled.div`
  position: relative;
  overflow: hidden;
  border-radius: var(--od-radius-component);
  background: var(--od-surface-subtle);

  video {
    display: block;
    inline-size: 100%;
    background: var(--od-surface-subtle);
  }

  > button {
    position: absolute;
    inset: 0;
    margin: auto;
    inline-size: fit-content;
    block-size: fit-content;
  }
`
