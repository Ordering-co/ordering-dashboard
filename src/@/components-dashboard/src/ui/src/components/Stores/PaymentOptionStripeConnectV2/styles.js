import styled, { css } from 'styled-components'

export const TabContent = styled.div`
  margin-block-start: var(--od-x-space-2-5);
`

export const PayoutsStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-3);
`

export const PayoutsHelp = styled.p`
  margin: 0;
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-text-muted);
`

export const PayoutsEmpty = styled.p`
  margin: 0;
  padding: var(--od-space-5);
  border: var(--od-x-hairline) dashed var(--od-border);
  border-radius: var(--od-radius-panel);
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);
  text-align: center;
  color: var(--od-text-muted);
`

export const PayoutError = styled.p`
  margin: 0;
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-danger-functional);
`

export const PayoutCard = styled.article`
  display: flex;
  flex-direction: column;
  gap: var(--od-x-space-2-5);
  padding: var(--od-x-space-3-5) var(--od-space-4);
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-panel);
  background: var(--od-surface);
`

export const PayoutHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--od-space-2);
`

export const PayoutOrder = styled.p`
  margin: 0;
  font-size: var(--od-x-type-body-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-body);

  a {
    color: var(--od-text);
    text-decoration: underline;
  }
`

export const PayoutDate = styled.p`
  margin: 0;
  font-size: var(--od-x-type-caption-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-text-muted);
`

export const PayoutBadge = styled.span`
  padding: var(--od-x-space-half) var(--od-x-space-2-5);
  border-radius: var(--od-radius-round);
  font-size: var(--od-x-type-caption-size);
  line-height: var(--od-x-leading-ui);
  white-space: nowrap;
  color: var(--od-warning-functional);
  background: var(--od-warning-soft);

  ${({ $status }) => $status === 'paid' && css`
    color: var(--od-success-functional);
    background: var(--od-success-soft);
  `}

  ${({ $status }) => $status === 'needs_review' && css`
    color: var(--od-danger-functional);
    background: var(--od-danger-soft);
  `}
`

export const PayoutLines = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-x-space-half);
`

export const PayoutLine = styled.div`
  display: flex;
  justify-content: space-between;
  gap: var(--od-space-3);
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-text-muted);

  ${({ $strong }) => $strong && css`
    font-weight: var(--od-font-weight-semibold);
    color: var(--od-text);
  `}
`

export const PayoutAmount = styled.span`
  white-space: nowrap;
`

export const PayoutReason = styled.p`
  margin: 0;
  padding: var(--od-space-2) var(--od-x-space-2-5);
  border-radius: var(--od-radius-component);
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-text);
  background: var(--od-x-info-soft);
`

export const PayoutsPagination = styled.div`
  display: flex;
  justify-content: flex-end;
`
