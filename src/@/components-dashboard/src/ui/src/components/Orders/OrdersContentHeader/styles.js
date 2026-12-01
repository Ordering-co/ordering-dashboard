import styled, { css } from 'styled-components'
import { minWidth, maxWidth } from '../../../../../utils/breakpoints'

export const OrderContentHeaderContainer = styled.div`
  display: flex;
  justify-content: space-between;
  min-inline-size: var(--od-x-drawer);
  inline-size: 100%;

  @media ${maxWidth(768)} {
    flex-direction: column;
  }

  @media ${maxWidth(1200)} {
    ${({ isDisableControl }) => !isDisableControl && css`
      flex-direction: column;
    `}
  }
`
export const HeaderSection = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  inline-size: fit-content;
  padding-bottom: var(--od-space-4);
  > button {
    margin-inline-start: calc(var(--od-space-2) * -1);
    margin-inline-end: var(--od-space-2);

    svg {
      inline-size: var(--od-x-icon-lg);
      block-size: var(--od-x-icon-lg);
    }

    &.tour_btn {
      margin-inline-start: var(--od-space-2);
      margin-inline-end: calc(var(--od-space-2) * -1);
      svg {
        inline-size: var(--od-x-icon-md);
        block-size: var(--od-x-icon-md);
      }
    }
  }
`
export const HeaderTitle = styled.p`
  color: var(--od-text);
  font-size: var(--od-type-title-size);
  font-weight: var(--od-font-weight-bold);
  margin: 0;
  text-transform: capitalize;
  white-space: nowrap;

  @media ${maxWidth(560)} {
    inline-size: calc(100% - var(--od-x-avatar-lg) * 1.5);
  }
`
export const TopRightSection = styled.div`
  inline-size: 100%;
  display: flex;
  flex-direction: column-reverse;
  flex-wrap: nowrap;
  margin: 0 0 var(--od-x-space-2-5);
  margin-inline-start: var(--od-space-4);

  ${({ isCustomLayout }) => !isCustomLayout && css`
    justify-content: flex-end;
  `}

  ${({ isCustomLayout }) => isCustomLayout && css`
    .websocket-container {
      padding-bottom: var(--od-x-space-2-5);
    }
  `}

  @media ${minWidth(799)} {
    flex-direction: ${({ isCustomLayout }) => (isCustomLayout) ? 'column-reverse' : 'row'};
    align-items: ${({ isCustomLayout }) => (isCustomLayout) ? 'flex-start' : 'center'};
  }
`

export const WrapperHeaderFilterGroup = styled.div`
  inline-size: 100%;
  max-inline-size: var(--od-x-page-content);
`

export const WrapperConnectionStatus = styled.div`
  display: flex;
  .websocket-container {
    padding-bottom: 0 !important;
  }
`

export const SLAControlsWrapper = styled.div`
  display: flex;
  align-items: center;
  margin-top: var(--od-x-space-2-5);

  @media ${minWidth(768)} {
    margin-top: 0;
  }
`

export const WrapperSearchAndFilter = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  margin-top: var(--od-x-space-2-5);

  ${({ fullWidth }) => fullWidth && css`
    inline-size: 100%;
    > div {
      inline-size: 100%;

      input {
        inline-size: 100%;
      }
    }
  `}

  input {
    background: var(--od-surface-subtle);
    border: none;
  }

  > button {
    margin-inline-start: var(--od-space-2);
  }

  @media ${minWidth(760)} {
    margin: var(--od-x-page-gutter) 0 var(--od-x-space-2-5) 0;
  }

  @media ${minWidth(992)} {
    ${({ fullWidth }) => !fullWidth && css`
      margin: 0;
    `}
  }
`
