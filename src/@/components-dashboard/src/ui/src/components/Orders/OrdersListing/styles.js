import styled, { css } from 'styled-components'
import { minWidth } from '../../../../../utils/breakpoints'

export const WrapperNoneOrders = styled.div`
  overflow: auto;

  `
export const InnerNoneOrdersContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--od-x-space-2-5) var(--od-space-4);
  img {
    inline-size: var(--od-x-popover);
  }

  p {
    font-size: var(--od-type-content-size);
    margin: 0 0 var(--od-space-6) 0;
  }

  button {
    block-size: var(--od-x-target-coarse);
  }

  ${({ small }) => small && css`
    img {
      inline-size: calc(var(--od-x-popover) * 0.6);
    }
  `}

  @media ${minWidth(768)} {
    img {
      inline-size: var(--od-x-drawer);
    }
    ${({ small }) => small && css`
      img {
        inline-size: var(--od-x-popover);
      }
    `}
  }
`

export const WrapperOrderListContent = styled.div`
  ${({ maxHeight }) => maxHeight && css`
    block-size: 100%;
  `}
`

export const InfoMessage = styled.div`
  display: flex;
  align-items: center;
  z-index: var(--od-x-layer-sticky);
  inset-block-end: var(--od-space-6);
  background: var(--od-action-soft);
  border: var(--od-x-hairline) solid var(--od-action);
  box-shadow: var(--od-x-pop-shadow);
  border-radius: var(--od-radius-component);
  padding: var(--od-x-space-1-5) var(--od-space-4);
  box-sizing: border-box;
  margin: var(--od-x-space-2-5) 0 0 0 !important;
  max-inline-size: var(--od-x-drawer);
  inset-inline-end: 0;

  svg {
    flex: none;
    inline-size: var(--od-x-icon-md);
    block-size: var(--od-x-icon-md);
    color: var(--od-action-content);
  }

  span {
    font-size: var(--od-type-secondary-size);
    line-height: var(--od-x-leading-ui);
    color: var(--od-text);
    margin: 0 var(--od-x-space-2-5);
    flex: 1;
  }

  a {
    font-size: var(--od-type-control-size);
    color: var(--od-action-content);
    white-space: nowrap;
  }

  @media ${minWidth(768)} {
    padding: var(--od-space-2) var(--od-x-page-gutter);
    font-size: var(--od-type-content-size);
    line-height: var(--od-x-leading-body);
    inset-inline-end: ${({ isLateralBar, theme }) => (theme?.rtl || isLateralBar) ? '0' : 'var(--od-x-popover)'};
    ${({ isLateralBar }) => isLateralBar
? css`
      inset-block-end: var(--od-space-6);
    `
: css`
      inset-block-end: 0;
    `}
    span {
      white-space: nowrap;
    }
  }
`

export const ColumnPopoverContainer = styled.div`
  position: relative;
  /* Only the trigger floats over the table header. Since the column rows became
     buttons (387aa99b) a bare \`button\` selector also took them out of the flow
     and collapsed the popover to 100×32px. */
  button[aria-expanded] {
    inset-inline-end: 0;
    position: absolute;
    transform: translateY(calc(var(--od-x-space-half) * -1.5));
    /* Above the sticky table header (z-index 100), below the shell sidebar
       and drawers (1000): at 1000 it painted over the open mobile menu. */
    z-index: calc(var(--od-x-layer-sticky) + 1);
    background: var(--od-surface);
    padding: 0 var(--od-x-space-2-5);
  }
`
