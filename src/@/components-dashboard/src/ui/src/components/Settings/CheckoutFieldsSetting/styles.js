import styled from 'styled-components'
import './checkout-fields-setting.css'

// (batch AC): inside the hub the section body already pads the sides and closes the section, so the list has no
// padding or margin of its own, spaces with the spacing tokens, titles with the section role of Product and draws the
// chevron with the Product icon (Lucide, at its token size). Nothing here moves a control or a handler.
// every value is a --od-* / --od-x-* token. The detail opens in the Product Sheet, which pads its own body.
export const SitesListContainer = styled.div`
  padding: 0;
  box-sizing: border-box;
  inline-size: 100%;
  min-inline-size: 0;
  overflow-x: hidden;
`

export const Header = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--od-space-3);

  h1 {
    flex: 1 1 0;
    min-inline-size: 0;
    margin: 0;
    font-size: var(--od-type-section-title-size);
    font-weight: var(--od-font-weight-semibold);
    line-height: var(--od-x-leading-title);
    overflow-wrap: anywhere;
  }
`

export const SitesWrapper = styled.div`
  margin-block-start: var(--od-space-4);
  border-width: var(--od-x-hairline);
  border-style: solid;
  border-color: var(--od-border);
  border-radius: var(--od-radius-component);
  overflow: hidden;
`
export const SiteItem = styled.button.attrs({ type: 'button', className: 'odc-checkout-fields-setting-site-item' })`
  background: none;
  border: none;
  text-align: inherit;
  font-family: inherit;
  font-size: inherit;
  /*
    A div in a column fills its container and a button shrinks to its content.
    Losing that is the exact regression the deferred wave warns about, so the
    width is pinned explicitly rather than inherited by luck.
  */
  inline-size: 100%;
  cursor: pointer;
  padding: var(--od-space-3) var(--od-space-4);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-2);
  color: var(--od-x-text-subtle);
  border-block-end-width: var(--od-x-hairline);
  border-block-end-style: solid;
  border-block-end-color: var(--od-border);

  &[data-active] {
    color: var(--od-text);
    border-block-start-width: var(--od-x-hairline);
    border-block-start-style: solid;
    border-block-start-color: var(--od-action);
    border-block-end-color: var(--od-action);
    background-color: var(--od-x-selected);
  }
  &:hover {
    background-color: var(--od-x-hover);
  }
  span {
    font-size: var(--od-type-content-size);
  }
  svg {
    flex: none;
  }
`

export const CheckoutFieldsDetailsContainer = styled.div`
  box-sizing: border-box;
  inline-size: 100%;
  overflow-x: hidden;
`

export const FieldContainer = styled.div`
  /* the Required and Status columns: 5rem (80 px at the root size), from the spacing steps */
  --odc-fields-col: calc(var(--od-space-7) + var(--od-space-6));
  display: flex;
  align-items: center;
  padding-block: var(--od-x-space-2-5);
  &[data-header] {
    border-block-end-width: var(--od-x-hairline);
    border-block-end-style: solid;
    border-block-end-color: var(--od-border);
    margin-block-end: var(--od-space-4);
    > div {
      font-weight: var(--od-font-weight-bold);
      font-size: var(--od-type-control-size);
    }
  }

  .name {
    flex: 1;
    min-inline-size: 0;
    font-size: var(--od-type-control-size);
  }

  .required,
  .status {
    flex: none;
    inline-size: var(--odc-fields-col);
    display: flex;
    justify-content: center;
    align-items: center;
  }
`
