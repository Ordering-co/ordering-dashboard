import styled from 'styled-components'

export const WrapperMap = styled.div`
  inline-size: 100%;
  block-size: 100%;
  background-color: var(--od-surface-subtle);
  position: relative;

  /* redesign W1-2 (T1-3): the page region already has the panel radius and clips; the frame adds neither a second border nor a second radius. */
  & > .odc-map-frame {
    border: 0;
    border-radius: 0;
  }
`
