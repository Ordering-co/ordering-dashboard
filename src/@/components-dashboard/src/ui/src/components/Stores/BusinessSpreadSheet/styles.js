import styled from 'styled-components'

export const BusinessSpreadSheetContainer = styled.div`
  span.product-id {
    background: ${props => props.theme.colors.secundary};
    padding: calc(var(--od-x-space-2-5) / 2) var(--od-space-2);
    color: ${props => props.theme.colors.lightGray};
  }
`
