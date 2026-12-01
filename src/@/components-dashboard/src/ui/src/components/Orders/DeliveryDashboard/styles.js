import styled from 'styled-components'

// redesign deliveries F2-B3 (DV-01, DV-04, DV-05): the layout of the board (the page column, the 400 / 440 / 480px list, the List | Map
// switch, the height the page leaves) lives in delivery-board.css, in tokens. What stays here is the frame of the list column and its tabs.
export const DeliveryDashboardContainer = styled.div`
`

// redesign deliveries R1 fix (Q-02): the tabs and the toggles sit above the scrolling cards (the cards scroll in #cardOrders), so this
// head is no longer sticky and opens no stacking context: a z-index of 100 here covered the SLA menu's lower items.
export const FilterContainer = styled.div`
  background: var(--od-surface);
  padding: 0 var(--od-space-3);
`

export const OrdersContainer = styled.div`
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-panel);
  overflow: hidden;
`

export const WrapperOrderlist = styled.div`
`

export const WrapperDeliveriesLocation = styled.div`
  border-radius: var(--od-radius-panel);
  overflow: hidden;
`
