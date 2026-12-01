import styled, { css } from 'styled-components'
import { maxWidth } from '../../../../../utils/breakpoints'

export const OrdersListContainer = styled.div`
  flex: 1;
  padding: var(--od-x-page-gutter);
  box-sizing: border-box;
  transition: all var(--od-duration-slow);
  overflow: auto;
  max-block-size: 100vh;
  ${({ isSelectedOrders }) => isSelectedOrders && css`
    margin-top: 0;
    padding: var(--od-x-page-gutter) 0 0 0;
  `}
  /* redesign 5.6-B: on phones the page pads the list with the mobile gutter, so the hairlines of the
     order cards (they bleed out of that same gutter, order-card.css) reach the edges of the screen. After
     the lateral-bar override on purpose: a bar on a phone gets the gutter too. */
  @media ${maxWidth(767)} {
    padding-inline: var(--od-x-page-gutter-mobile);
  }
  @media print {
    display: none;
  }
`
export const OrdersContent = styled.div`
  margin-top: var(--od-x-space-2-5);
`
export const OrdersInnerContent = styled.div`
`
export const WrapperIndicator = styled.div`
  position: fixed;
  inset-block-end: var(--od-x-page-gutter);
  inset-inline-end: var(--od-x-page-gutter);
  inline-size: calc(var(--od-x-avatar-lg) * 3);
  block-size: calc(var(--od-x-avatar-lg) * 1.5);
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

export const WrapItemView = styled.div`
  inline-size: 100%;
`
export const OrderSubFilterControls = styled.div`
  flex-wrap: wrap;
  display: flex;
  justify-content: space-between;
  inline-size: 100%;
  flex-direction: row;
  justify-content: space-between;
`
export const OrderStatusSubFilterWrapper = styled.div`
  inline-size: 50%;
  display: inline-block;
  flex: 1;
  margin-inline-end: var(--od-x-page-gutter);
`
