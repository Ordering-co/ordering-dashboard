import styled from 'styled-components'

// redesign tokens only (--od-* / --od-x-*). The icon gap is a logical margin, so RTL needs no extra rule.
export const PlaceholderTitle = styled.div`
  display: flex;
  align-items: center;
  padding: var(--od-x-space-2-5);
`

export const Option = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--od-x-space-2-5);
  column-gap: var(--od-space-4);

  svg {
    margin-inline-end: var(--od-x-space-1-5);
  }
`

export const SkeletonWrapper = styled.div`
  > span {
    display: flex;
  }
`
