import styled, { css } from 'styled-components'

// redesign tokens only (--od-* / --od-x-*), no theme.colors.* and no literal sizes. The code boxes are Product
// TextField / TextArea (they draw their own label, border and disabled state); this file lays the page out.

export const Container = styled.div`
  flex: 1;
  padding: var(--od-space-5) var(--od-space-4);
  box-sizing: border-box;
  transition: all var(--od-duration-slow) var(--od-ease-standard);
  /* inside the site editor (hideSideBar) the card grows with the code boxes; only the standalone page scrolls itself */
  ${({ hideSideBar }) => !hideSideBar && css`
    max-block-size: 100vh;
    overflow: auto;
  `}

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`

export const HeaderTitleContainer = styled.div`
  display: flex;
  align-items: center;
  margin-bottom: var(--od-space-6);

  > h1 {
    font-weight: var(--od-font-weight-bold);
    font-size: var(--od-type-title-size);
    color: var(--od-text);
    margin: 0;
    line-height: var(--od-x-leading-title);
  }

  > button {
    margin-inline-end: var(--od-space-2);
    margin-inline-start: calc(var(--od-space-2) * -1);
  }
`

export const Content = styled.div``

export const FormGroup = styled.div`
  margin-bottom: var(--od-space-6);

  textarea {
    min-block-size: calc(var(--od-space-9) * 2);
  }
`

export const PopupContainer = styled.div`
  h2 {
    font-weight: var(--od-font-weight-semibold);
    font-size: var(--od-type-section-title-size);
    line-height: var(--od-x-leading-body);
    margin-top: 0;
    margin-bottom: var(--od-space-4);
  }
  h3 {
    font-weight: var(--od-font-weight-semibold);
    font-size: var(--od-type-content-size);
    line-height: var(--od-x-leading-body);
    margin-bottom: var(--od-space-5);
  }
`

export const InlineContainer = styled.div`
  h2 {
    font-weight: var(--od-font-weight-semibold);
    font-size: var(--od-type-section-title-size);
    line-height: var(--od-x-leading-body);
    margin-top: 0;
    margin-bottom: var(--od-space-4);
  }
`
