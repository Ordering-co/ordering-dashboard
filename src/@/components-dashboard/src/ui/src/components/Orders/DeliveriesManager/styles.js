import styled from 'styled-components'
import './deliveries-manager.css'

// redesign deliveries F2-B3 (DV-01): the page is a column (head, notice, board) as tall as the SplitView list cell it sits in; the board
// takes what is left from 1024px, so #deliveryDashboard does not overflow and there is no second scroll. Below 1024px the board has the
// height of its content and the page scrolls, as a phone page does.
export const DeliveriesContainer = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  min-inline-size: 0;
  block-size: 100%;
  transition: all var(--od-duration-slow);
  padding: calc(2 * var(--od-x-space-2-5));
  box-sizing: border-box;
  overflow: auto;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }

  @media print {
    display: none;
  }
`
export const OrdersContent = styled.div.attrs({ className: 'odc-deliveries-content' })``
export const WrapItemView = styled.div.attrs({ className: 'odc-deliveries-item' })``
