import styled from 'styled-components'

export const SubFilterContainer = styled.div`
  padding: var(--od-space-4) 0;

  button {
    margin-inline-end: var(--od-x-space-2-5);
    font-size: var(--od-type-control-size);
    white-space: nowrap;

    /* : a touch target, like the status Tab beside it (it measured 25.5px at 320 with a coarse pointer). */
    @media (pointer: coarse) {
      min-height: var(--od-x-target-coarse);
    }

    svg {
      font-size: var(--od-x-icon-md);

      margin-inline-start: var(--od-x-space-1-5);
    }
  }
`
