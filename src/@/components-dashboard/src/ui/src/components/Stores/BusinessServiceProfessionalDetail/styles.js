import styled, { css } from 'styled-components'

// `inDialog`: the detail sits in a Product Dialog (a window under 1000px) that already has the name and the close, and it takes
// the width of the dialog. In the page (from 1000px) it is the side panel of the list: capped, closed to 0 until it opens, with its edge.
export const Container = styled.div.attrs(({ inDialog }) => ({ 'data-in-dialog': inDialog ? '' : undefined }))`
  padding: calc(2 * var(--od-x-space-2-5));
  overflow: auto;
  transition: calc(var(--od-duration-base) + var(--od-duration-fast));
  ${({ noPadding }) => noPadding && css`
    padding: 0;
    > div {
      block-size: 100%;
    }
  `}

  > button {
    block-size: calc(var(--od-x-control-height-lg) + var(--od-x-space-half));
    inline-size: 100%;
    margin-top: calc(2 * var(--od-x-space-2-5));
  }

  &:not([data-in-dialog]) {
    max-inline-size: var(--od-x-professional-panel);
    inline-size: 0;
    ${props => props.theme?.rtl
? css`
      border-right: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};
    `
: css`
      border-left: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};
    `}
  }
`

export const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: relative;
  h1 {
    font-size: var(--od-type-title-size);
    font-weight: var(--od-font-weight-bold);
    margin: calc(var(--od-x-space-2-5) / 2) 0;
    color: ${props => props.theme.colors.headingColor};

    ${props => props.theme?.rtl
? css`
      margin-left: calc(8 * var(--od-x-space-2-5));
    `
: css`
      margin-right: calc(8 * var(--od-x-space-2-5));
    `}
  }
`

export const ActionBlock = styled.div`
  background: ${props => props.theme.colors?.backgroundPage || 'var(--od-bg)'};
  position: absolute;
  z-index: var(--od-x-layer-chrome);
  display: flex;
  align-items: center;

  ${props => props.theme?.rtl
? css`
    left: 0;
  `
: css`
    right: 0;
  `}

  > button {
    ${props => props.theme?.rtl
? css`
      margin-right: var(--od-x-space-2-5);
    `
: css`
      margin-left: var(--od-x-space-2-5);
    `}
  }
`

// in a dialog only the actions of the professional remain, at the end of the row
export const DialogActions = styled.div`
  display: flex;
  justify-content: flex-end;
`
