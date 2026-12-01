import styled from 'styled-components'
import { minWidth } from '../../../../../../utils/breakpoints'

// redesign tokens only (--od-* / --od-x-*), no theme.colors.* and no px. The step is drawn by steps.css and the
// Product pieces (InlineNotice, Button); the exports below that no component imports any more stay because the brand-system
// harness mounts them by name.
export const Conatiner = styled.div`

`

export const WarningMessage = styled.div`
  inline-size: 100%;
  block-size: fit-content;
  max-block-size: fit-content;
  min-block-size: calc(var(--od-space-9) * 1.5);
  background-color: var(--od-warning-soft);
  color: var(--od-text);
  display: flex;
  justify-content: center;
  align-items: center;
  border-radius: var(--od-radius-panel);
  position: relative;

  svg {
    position: absolute;
    inline-size: var(--od-x-icon-lg);
    block-size: var(--od-x-icon-lg);
    inset-block-start: 0;
    inset-inline-start: 0;
    margin: var(--od-space-3);
  }

  p {
    font-size: var(--od-type-title-size);
    margin: 0 var(--od-space-7);
    text-align: center;
  }
`
export const Flag = styled.span`
  font-size: var(--od-type-secondary-size);
  margin: 0;
  text-transform: capitalize;
  color: var(--od-danger-functional);
  font-weight: var(--od-font-weight-medium);

  @media ${minWidth(381)} {
    font-size: var(--od-type-content-size);
  }
`
export const SectionTitleContainer = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
`
export const PaymentMethodContainer = styled.div`
  display: flex;
  flex-direction: column;
  margin: var(--od-space-7) 0 0;
`
export const WarningText = styled.p`
  margin: var(--od-x-space-2-5) auto;
  text-align: center;
  color: var(--od-action-content);
`
export const WrapperPlaceOrderButton = styled.div`
  padding-block: var(--od-space-4);
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;

  span {
    font-weight: var(--od-font-weight-semibold);
    font-size: var(--od-type-content-size);

    @media ${minWidth(1200)} {
      font-size: var(--od-type-section-title-size);
      padding-inline-start: var(--od-space-5);
    }
  }
`
