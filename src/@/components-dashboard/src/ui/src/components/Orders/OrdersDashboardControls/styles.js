import styled, { css } from 'styled-components'
import { minWidth, maxWidth } from '../../../../../utils/breakpoints'

export const OrderDashboardControlsContainer = styled.div`
  display: flex;
  margin-top: var(--od-x-space-2-5);

  > div {
    > button {
      flex: 0 0 auto;
      min-block-size: var(--od-x-target-coarse);
      block-size: auto;
      max-inline-size: 100%;
      white-space: normal;
      overflow-wrap: anywhere;
      ${props => props.theme?.rtl
? css`
        margin-left: var(--od-x-space-3-5);
      `
: css`
        margin-right: var(--od-x-space-3-5);
      `}
  
      svg {
        ${props => props.theme?.rtl
? css`
          margin-right: var(--od-x-space-1-5);
        `
: css`
          margin-left: var(--od-x-space-1-5);
        `}
      }
    }
  }

  @media ${minWidth(992)} {
    margin: 0;
  }

  /* redesign tramo A r3 (W0-QA1-02): on a phone the controls wrap to a second row; Export is a control-height button with a 44px
     area, so the rows are one space step apart and the list does not start under that area. */
  @media ${maxWidth(767)} {
    margin-bottom: var(--od-space-2);
  }
`

export const InnerContnet = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  min-inline-size: 0;
  inline-size: 100%;

  @media ${maxWidth(767)} {
    row-gap: var(--od-space-2);
  }
`

export const WrapOrderStatusTypeSelector = styled.div`
  margin: 0 var(--od-x-space-1-5);
  > div {
    > div:first-child {
      border-color: var(--od-border);
      border-radius: var(--od-radius-component);
      background-color: var(--od-surface-subtle);
      > div:first-child {
        padding-top: var(--od-space-1);
        padding-bottom: var(--od-space-1);
        > div:first-child {
          > div {
            border: none !important;
            p {
              color: var(--od-text-muted) !important;
              padding: 0 !important;
            }
          }
        }
      }
    }

    .list-wrapper {
      > div {
        padding: 0 var(--od-x-space-2-5);
      }
    }
  }
`
