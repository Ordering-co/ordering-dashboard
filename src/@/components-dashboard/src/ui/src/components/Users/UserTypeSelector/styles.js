import styled, { css } from 'styled-components'

export const Option = styled.div`
  font-size: var(--od-type-control-value-size);
  ${({ padding }) => padding && css`
    padding: var(--od-space-1) 0;
  `}
  ${({ isWeight }) => isWeight && css`
    font-weight: 600;  
  `}
`
