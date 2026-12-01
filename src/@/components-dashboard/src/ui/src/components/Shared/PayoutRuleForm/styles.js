import styled from 'styled-components'

// redesign tokens only (--od-* / --od-x-*), no theme.colors.* literals. The amount field (TextField), the unit
// select (Product Select) and the Inherit/Override toggle (Product RadioGroup) draw their own border, radius, invalid and
// disabled state from field.css / select.css / radio-group.css: this file only lays the rows out.

export const RuleCard = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-4);
  padding-block: var(--od-space-4);
  padding-inline: var(--od-space-5);
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-panel);
  background: var(--od-bg);
`

export const RuleCardHeader = styled.div`
  padding-bottom: var(--od-space-3);
  border-bottom: var(--od-x-hairline) solid var(--od-border);
`

export const RuleCardTitle = styled.h3`
  margin: 0;
  font-size: var(--od-x-type-lead-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-ui);
  color: var(--od-text);
`

export const RuleCardHelp = styled.p`
  margin: var(--od-space-1) 0 0;
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-x-text-subtle);
`

export const RuleNotice = styled.p`
  margin: 0;
  padding: var(--od-x-space-1-5) var(--od-x-space-2-5);
  border-radius: var(--od-radius-component);
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-text);
  background: var(--od-x-info-soft);
`

export const RuleRows = styled.div`
  display: flex;
  flex-direction: column;
`

export const RuleRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--od-space-3);
  padding: var(--od-x-space-3-5) 0;
  border-bottom: var(--od-x-hairline) solid var(--od-border);

  &:first-child {
    padding-top: 0;
  }
`

export const RuleRowNumber = styled.span`
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 var(--od-x-icon-lg);
  height: var(--od-x-icon-lg);
  border-radius: 50%;
  font-size: var(--od-x-type-caption-size);
  color: var(--od-x-text-subtle);
  background: var(--od-surface-subtle);
`

export const RuleRowText = styled.div`
  flex: 1 1 calc(var(--od-space-9) * 2);
  min-width: 0;
`

export const RuleRowTitle = styled.p`
  margin: 0;
  font-size: var(--od-x-type-body-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-body);
  color: var(--od-text);
`

export const RuleRowHelp = styled.p`
  margin: var(--od-x-space-half) 0 0;
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-x-text-subtle);
`

export const RuleRowControl = styled.div`
  flex: 1 1 calc(var(--od-space-9) * 3);
  max-width: calc(var(--od-space-9) * 3.5);
  min-width: 0;
`

export const RuleInputs = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--od-space-2);

  .odc-prf-amount {
    flex: 0 0 var(--od-space-9);
    min-inline-size: 0;
  }

  .odc-prf-unit {
    flex: 1 1 auto;
    min-inline-size: 0;
  }
`

export const RuleUnit = styled.span`
  flex: 1 1 auto;
  min-inline-size: 0;
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-x-text-subtle);
`

export const RuleExample = styled.div`
  padding: var(--od-space-3) var(--od-x-space-3-5);
  border-radius: var(--od-radius-component);
  background: var(--od-surface-subtle);
`

export const RuleExampleTitle = styled.p`
  margin: 0;
  font-size: var(--od-x-type-ui-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-ui);
  color: var(--od-text);
`

export const RuleExampleLine = styled.div`
  display: flex;
  justify-content: space-between;
  gap: var(--od-space-3);
  padding: var(--od-x-space-half) 0;
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-x-text-subtle);

  &:first-of-type {
    margin-top: var(--od-space-2);
  }
`

export const RuleExampleTotal = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--od-space-3);
  margin-top: var(--od-x-space-1-5);
  padding-top: var(--od-space-2);
  border-top: var(--od-x-hairline) solid var(--od-border);
  font-size: var(--od-x-type-body-size);
  font-weight: var(--od-font-weight-semibold);
  color: var(--od-text);

  strong {
    font-size: var(--od-x-type-section-size);
    font-weight: var(--od-font-weight-semibold);
  }
`

export const RuleFieldError = styled.span`
  display: block;
  margin-top: var(--od-x-space-1-5);
  font-size: var(--od-x-type-caption-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-danger-functional);
`

export const RuleActions = styled.div`
  display: flex;
  justify-content: flex-end;
`
