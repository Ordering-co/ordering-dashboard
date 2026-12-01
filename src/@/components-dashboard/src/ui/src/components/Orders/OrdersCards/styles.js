import styled, { css } from 'styled-components'
import { minWidth, maxWidth } from '../../../../../utils/breakpoints'

// redesign deliveries F2-B1 (decision 4): the dispatch card no longer uses OrderCard, OrderSelectButton, CardHeading, OrderHeader, Timer,
// ViewDetails, InfoItemContainer, WrapperImage, CardContent, UnreadMessageCounter or Timestatus: it is drawn by delivery-card.css (tokens only).
// OrdersListContainer and WrapperPagination are still the list and the pager. The rest stays only because l3-orders-list-typography-rules.json,
// l3-orders-list-guard-rules.json and scripts/brand-system/harness/orders-list-styles.jsx still pin and import it (outside B1's files): remove
// them together with those entries.

export const OrdersListContainer = styled.div`
  block-size: calc(100% - var(--od-x-map-height-compact));
  padding: 0 var(--od-space-3) var(--od-space-4) var(--od-space-3);
  box-sizing: border-box;
  overflow-x: hidden;

  @media ${minWidth(1024)} and ${maxWidth(1300)} {
    block-size: calc(100% - var(--od-x-map-height-compact) - var(--od-space-5));
  }
`
export const OrderNunberContainer = styled.div`

`
// redesign W1-3 (T1-3-4, W1-A0-02): the compact card. The padding and the gap come from the product spacing scale (the density of
// RecordCard); the selection is OrderSelectButton, which covers the card, and the controls inside sit above it.
export const OrderCard = styled.div`
  position: relative;
  display: grid;
  gap: var(--od-space-1);
  min-inline-size: 0;
  border-radius: var(--od-radius-panel);
  border: var(--od-x-hairline) solid var(--od-border);
  margin-bottom: var(--od-space-2);
  padding: var(--od-x-space-2-5) var(--od-space-3);
  padding-inline-start: var(--od-space-5);

  &:hover:not([data-skeleton]) {
    background-color: var(--od-action-soft);
  }

  /* redesign tramo B r1 fixes (W1-QB1-03, W1-PB1-02): the mouse acts on the card itself, as in main */
  &:not([data-skeleton]) {
    cursor: pointer;
  }

  ${({ active }) => active && css`
    background-color: var(--od-action-soft);
    border: var(--od-x-hairline) solid var(--od-action);
  `}

  p,
  h2 {
    color: var(--od-text);
    margin: 0;
  }

  /* redesign W1-3 (W1-D-1, decision 11): the heading is in the interface font; only the figure (.odc-mono) is in mono */
  h2 {
    font-size: var(--od-type-identifier-size);
    font-weight: var(--od-font-weight-semibold);
  }
`

// The selection of the card for the map, for the keyboard and for assistive technology: a pressed button laid over the card (the
// pattern of DriverSelectButton) that the pointer goes through. The mouse and the touch act on the card (OrdersCards handles
// that click), so the text stays selectable and copyable as in main.
// redesign tramo B r1 fixes (W1-QB1-03, W1-PB1-02): it used to take the pointer and cover the text.
export const OrderSelectButton = styled.button`
  position: absolute;
  inset: 0;
  z-index: var(--od-x-layer-raised);
  inline-size: 100%;
  min-block-size: 100%;
  padding: 0;
  border: 0;
  border-radius: inherit;
  background: transparent;
  pointer-events: none;

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }
`

// First row: the number, the timer and «View details».
export const CardHeading = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: var(--od-space-3);
  min-inline-size: 0;

  h2 {
    flex: 1 1 auto;
    min-inline-size: 0;
  }
`

// Second row: the status and the dates.
export const OrderHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: var(--od-space-3);
  min-inline-size: 0;

  > div {
    display: flex;
    flex-wrap: wrap;
    column-gap: var(--od-space-3);
    > p {
      font-size: var(--od-type-identifier-size);
      font-family: var(--od-type-identifier-font);
      font-variant-ligatures: var(--od-type-identifier-ligatures);
    }
  }

  > p {
    font-size: var(--od-type-content-size);
    color: var(--od-text);
  }
`
export const Timer = styled.div`
  display: flex;
  align-items: baseline;
  gap: var(--od-space-1);

  p {
    font-size: var(--od-type-identifier-size);
    font-family: var(--od-type-identifier-font);
    font-variant-ligatures: var(--od-type-identifier-ligatures);
    direction: ltr;
    unicode-bidi: isolate;
    line-height: var(--od-x-leading-ui);
  }

  .bold {
    font-weight: var(--od-font-weight-medium);
    font-size: var(--od-type-secondary-size);
    font-family: inherit;
    font-variant-ligatures: normal;
    direction: inherit;
    unicode-bidi: normal;
    line-height: var(--od-x-leading-ui);
  }

  .in_time {
    color: var(--od-x-timer-ok);
  }

  .at_risk {
    color: var(--od-warning-functional);
  }

  .delayed {
    color: var(--od-danger-functional);
  }
`

export const ViewDetails = styled.button.attrs({ type: 'button' })`
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  position: relative;
  z-index: calc(var(--od-x-layer-raised) + 1);
  /* redesign W1-3 (T1-3-4): drawn at 44 (the 44px minimum the card always had), and the card keeps its compact height because the box
     takes back what it adds above and below the 24px line (the margin), so it grows into the padding of the card, not the rows */
  min-inline-size: var(--od-x-target-coarse);
  min-block-size: var(--od-x-target-coarse);
  margin-block: calc((var(--od-x-target-fine) - var(--od-x-target-coarse)) / 2);
  padding: 0 var(--od-space-2);
  border: 0;
  background: transparent;
  /* redesign tramo B r1 fixes (W1-QB1-04, decision 30): a text link is not the primary action, so it takes the product's action
     text colour and not the tenant's (the stored tenant blue gave 4.14:1 on white and 3.71:1 on the selected card) */
  color: var(--od-action-content);
  font-size: var(--od-type-control-size);
  /* alone on its row (a narrow list), it goes to the end of the line */
  margin-inline-start: auto;
  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }
`

export const InfoItemContainer = styled.div`
  inline-size: 100%;
  box-sizing: border-box;
  margin: 0;
  min-inline-size: 0;
  p {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-inline-size: var(--od-x-cell-person);
  }
  display: flex;
  align-items: center;

  div.info {
    margin-inline-start: var(--od-x-space-2-5);
    p {
      margin: 0;
      color: var(--od-text);
      font-size: var(--od-type-secondary-size);
    }
    p.bold {
      font-size: var(--od-type-content-size);
      font-weight: var(--od-font-weight-medium);
    }
  }
  @media ${minWidth(1300)} {
    inline-size: 50%;
    margin: 0;
  }
`

export const WrapperImage = styled.div`
  flex: none;
  max-inline-size: var(--od-x-avatar-lg);
  max-block-size: var(--od-x-avatar-lg);
  block-size: var(--od-x-avatar-lg);
  inline-size: var(--od-x-avatar-lg);
  ${({ isSkeleton }) => !isSkeleton && css`
    border: var(--od-x-hairline) solid var(--od-border);
    border-radius: var(--od-radius-panel);
  `}

  img {
    inline-size: 100%;
    block-size: 100%;
    border-radius: inherit;
    object-fit: cover;
  }

  svg {
    inline-size: 100%;
    block-size: 100%;
    padding: var(--od-x-space-1-5);
    box-sizing: border-box;
    border-radius: 50%;
  }
`

export const CardContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-1);

  @media ${minWidth(1300)} {
    flex-direction: row;
  }
`
export const WrapperPagination = styled.div`
  margin: var(--od-space-2) var(--od-space-3) 0;
`

export const UnreadMessageCounter = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--od-action-soft);
  border-radius: var(--od-radius-component);
  font-size: var(--od-type-identifier-size);
  font-family: var(--od-type-identifier-font);
  font-variant-ligatures: var(--od-type-identifier-ligatures);
  block-size: var(--od-x-avatar);
  /* redesign tramo B r1 fixes (W1-QB1-04, decision 30): the same class as «View details»: a count is not the primary action */
  color: var(--od-action-content);
  padding: 0 var(--od-x-space-2-5);
`
export const Timestatus = styled.div`
  position: absolute;
  inline-size: var(--od-space-1);
  /* redesign W1-3 (W1-A0-02): the bar takes the height of the card, not a fixed 130px */
  inset-block: var(--od-space-2);
  border-radius: var(--od-radius-round);
  inset-inline-start: var(--od-x-space-2-5);
 ${({ timeState }) => timeState === 'in_time' && css`
    background-color: var(--od-success-signal);
  `}
  ${({ timeState }) => timeState === 'at_risk' && css`
    background-color: var(--od-warning-signal);
  `}
  ${({ timeState }) => timeState === 'delayed' && css`
    background-color: var(--od-danger-signal);
  `}
`
