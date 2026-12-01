import styled, { css } from 'styled-components'
import { brandFocusRing } from '../../../styles/touchTarget'

export const LoyaltyStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-5);
  margin: var(--od-space-2) 0 var(--od-space-4);
`

export const LoyaltyCard = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-4);
  padding: var(--od-space-5);
  border-width: var(--od-x-hairline);
  border-style: solid;
  border-color: var(--od-border);
  border-radius: var(--od-radius-panel);
  background: var(--od-bg);
`

export const LoyaltyCardHeader = styled.div`
  padding-bottom: var(--od-space-3);
  border-bottom-width: var(--od-x-hairline);
  border-bottom-style: solid;
  border-bottom-color: var(--od-border);
`

export const LoyaltyCardTitle = styled.h3`
  margin: 0;
  font-size: var(--od-type-section-title-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-title);
  color: var(--od-text);
`

export const LoyaltyCardHelp = styled.p`
  margin: var(--od-space-1) 0 0;
  font-size: var(--od-type-content-size);
  line-height: var(--od-x-leading-body);
  color: var(--od-x-text-subtle);
`

export const LoyaltyTabs = styled.div`
  display: flex;
  gap: var(--od-space-5);
  border-bottom-width: var(--od-x-hairline);
  border-bottom-style: solid;
  border-bottom-color: var(--od-border);
`

export const LoyaltyTab = styled.button`
  appearance: none;
  background: transparent;
  border: 0;
  border-bottom: var(--od-x-indicator) solid transparent;
  margin-bottom: calc(var(--od-x-hairline) * -1);
  padding: var(--od-x-space-2-5) 0;
  font-size: var(--od-type-control-size);
  line-height: var(--od-x-leading-body);
  color: var(--od-x-text-subtle);
  cursor: pointer;

  ${({ active }) => active && css`
    color: var(--od-text);
    font-weight: var(--od-font-weight-semibold);
    border-bottom-color: var(--od-text);
  `}

  ${brandFocusRing}
`

export const LoyaltyBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-x-space-2-5);
`

export const LoyaltyBlockHelp = styled.p`
  margin: 0;
  font-size: var(--od-type-content-size);
  line-height: var(--od-x-leading-body);
  color: var(--od-x-text-subtle);
`

export const EmbeddedWalletForm = styled.div`
  form {
    min-height: 0;
  }
`

export const EmbeddedLevels = styled.div`
  > div {
    padding: 0;
    inline-size: 100%;
  }

  > div > h1 {
    display: none;
  }
`
