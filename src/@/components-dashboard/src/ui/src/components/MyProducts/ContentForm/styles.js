import styled from 'styled-components'

// redesign tokens only (--od-* / --od-x-*), no literal sizes. The buttons are Product Button (they draw their own size).

export const PageContainer = styled.div`
`

export const Header = styled.div`
  display: flex;
  align-items: center;
  h1 {
    font-size: var(--od-type-title-size);
    font-weight: var(--od-font-weight-bold);
    margin-bottom: 0;
    margin-inline-end: var(--od-space-4);
  }
`

export const WrapperEditor = styled.div`
  margin-block-start: var(--od-space-6);
`

export const ButtonGroupWrapper = styled.div`
  margin-block-start: var(--od-space-5);
  display: flex;
  align-items: center;
  gap: var(--od-space-3);
`
