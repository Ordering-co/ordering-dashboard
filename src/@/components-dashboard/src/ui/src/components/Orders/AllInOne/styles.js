import styled, { css } from 'styled-components'
import './all-in-one-responsive.css' // the @media rules of the three below (the literal guard keeps breakpoints out of the templates)

export const OrdersListContainer = styled.div.attrs({ className: 'aio-page' })`
  flex: 1;
  /* redesign AH (): the top padding by name, for the sticky List / Map switch that gives it back (all-in-one-board.css) */
  --aio-scroll-pad-start: calc(var(--od-x-space-2-5) * 2); /* 20px */
  padding: var(--aio-scroll-pad-start);
  box-sizing: border-box;
  transition: all var(--od-duration-slow);
  overflow: auto;
  height: calc(var(--vh,1vh) * 100);
  ${({ isSelectedOrders }) => isSelectedOrders && css`
    margin-top: 0;
    padding: var(--aio-scroll-pad-start) 0 0 0;
  `}

  /* redesign all-in-one B2 (decision 1, AIO-03): from 1024px the page is a column that does not scroll (all-in-one-responsive.css) */

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }

  @media print {
    display: none;
  }
`
export const WrapperIndicator = styled.div`
  position: fixed;
  inset-block-end: calc(var(--od-x-space-2-5) * 2);
  inset-inline-end: calc(var(--od-x-space-2-5) * 2);
  inline-size: calc(var(--od-x-space-2-5) * 10);
  block-size: calc(var(--od-x-space-2-5) * 5);
  border-radius: var(--od-radius-component);
  background: var(--od-surface-strong);
  z-index: calc(var(--od-x-layer-notice) - 20);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--od-text-inverse);
  font-weight: var(--od-font-weight-medium);
  font-size: var(--od-type-identifier-size);
  font-family: var(--od-type-identifier-font);
  font-variant-ligatures: var(--od-type-identifier-ligatures);
`

// redesign all-in-one B2 (decision 1, AIO-08): MainContentContainer, TopContent, DriversContainer, OrdersContainer, WrapperDriversLocation,
// OrdersContent, OrdersInnerContent and WrapItemView are gone with the old layout (the grey 5px separators and the #orderTable cap of
// AIO-02); the board is laid out by all-in-one-board.css. The three below are pinned by the L3 ruleset and allInOne.r3.test.js.
export const OrderSubFilterControls = styled.div.attrs({ className: 'aio-subfilter' })`
  display: flex;
  inline-size: 100%;
  ${({ isColumn }) => isColumn
? css`
    flex-direction: column;
    --aio-controls-fill: 100%;
    > div:last-child {
      margin-top: 0;
      margin-bottom: var(--od-x-space-2-5);
      > div {
        justify-content: space-between;
      }
    }
  `
: css`
    flex-direction: row;
    justify-content: space-between;
  `}
  > div:last-child > div {
    inline-size: var(--aio-controls-fill, auto);
  }

  /* redesign tramo A r3 (W0-QA1-02): on a phone the row wraps (all-in-one-responsive.css) */
`
export const OrderStatusSubFilterWrapper = styled.div.attrs({ className: 'aio-subfilter-status' })`
  flex: 1;
  display: inline-block;
  min-width: 0;
  margin-inline-end: ${props => props.theme?.rtl ? 'calc(var(--od-x-space-2-5) * 1.5)' : 'calc(var(--od-x-space-2-5) * 2)'};
  ${({ isColumn }) => isColumn
? css`
    --aio-status-basis: 100%;
  `
: css`
    --aio-status-basis: 50%;
  `}
  inline-size: var(--aio-status-basis);

  /* redesign tramo A r3 (W0-QA1-02): on a phone it keeps its basis (the inline size above) and never goes below its pill (all-in-one-responsive.css) */
`
