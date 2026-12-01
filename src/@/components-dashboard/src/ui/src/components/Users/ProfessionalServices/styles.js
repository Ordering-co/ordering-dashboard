import styled from 'styled-components'

// every value is a --od-* / --od-x-* token (the literal guard fails on anything else).
export const Container = styled.div`
  block-size: 100%;
  padding: var(--od-space-6) var(--od-space-4);
  inline-size: 100%;
  position: relative;
  > h1 {
    font-size: var(--od-type-title-size);
    font-weight: var(--od-font-weight-bold);
    margin: 0;
  }
`

export const TreeNodeWrapper = styled.div`
  margin-top: var(--od-space-5);
`

export const Divider = styled.div`
  border-bottom-width: var(--od-x-hairline);
  border-bottom-style: solid;
  border-bottom-color: var(--od-border);
`

export const SkeletonItem = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: var(--od-space-3);
`

export const SkeletonCheckWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-3);
`

export const SearchWrapper = styled.div`
  margin-top: var(--od-space-5);
`
