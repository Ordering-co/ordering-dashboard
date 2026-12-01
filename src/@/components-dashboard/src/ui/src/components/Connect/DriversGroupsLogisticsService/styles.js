import styled, { css } from 'styled-components'

// every value is a --od-* / --od-x-* token (the literal guard fails on anything else); the start-status choice is the
// Product RadioGroup. The `label` rule is for the auto-reject label of the nested DriversGroupAutoassignService.
export const LogisticsContainer = styled.div`
  ${({ disabled }) => disabled && css`
    opacity: 0.7;
    pointer-events: none;
  `}

  label {
    font-weight: var(--od-font-weight-semibold);
    margin-block-end: var(--od-space-2);
    font-size: var(--od-type-control-size);
    color: var(--od-text);
  }
`
