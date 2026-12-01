import styled from 'styled-components'

// redesign tokens only (--od-* / --od-x-*), no theme.colors.* and no px. The rows of taxes and fees come from the
// shared bill rows and sit in the same table; the info and remove actions are native buttons inside IconContainer, drawn with
// Shared/Icon glyphs.
export const CartBillContainer = styled.div`
  margin-block-start: var(--od-space-7);
  > h3 {
    margin-block-end: var(--od-space-4);
  }

  table {
    inline-size: 100%;
    font-size: var(--od-type-content-size);

    td {
      padding-block: var(--od-space-1);
    }

    td span {
      unicode-bidi: bidi-override;
    }

    tr td:nth-child(2) {
      text-align: end;
    }

    .icon {
      display: flex;
      align-items: center;
      min-block-size: var(--od-x-icon-lg);
    }
  }
  table.total {
    border-block-start: var(--od-x-hairline) solid var(--od-border);
    margin-block-start: var(--od-x-space-2-5);
    tr {
      td {
        font-weight: var(--od-font-weight-bold);
        font-size: var(--od-type-section-title-size);

        &#loyalty {
          font-weight: var(--od-font-weight-regular);
          font-size: var(--od-type-content-size);
        }
      }
    }
  }
`
export const CouponContainer = styled.div`
  margin-block-start: var(--od-x-space-2-5);
`
export const IconContainer = styled.div`
  position: relative;
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  margin-inline-start: var(--od-x-space-1-5);
  min-block-size: var(--od-x-icon-md);
  color: var(--od-action-content);

  > button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-inline-size: var(--od-touch-target-minimum);
    min-block-size: var(--od-touch-target-minimum);
    padding: 0;
    border: none;
    background: transparent;
    color: inherit;
    cursor: pointer;
  }

  > button:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }

  svg {
    inline-size: var(--od-x-icon-md);
    block-size: var(--od-x-icon-md);
  }
`
