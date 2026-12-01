import styled, { css } from 'styled-components'

// The Save button sits in its own wrapper (see index.js), so the old sticky `> button` rule no longer applies.
export const Container = styled.form`
  padding-bottom: var(--od-space-4);
  ${({ disabled }) => disabled && css`
    opacity: 0.7;
    pointer-events: none;
  `}
`
