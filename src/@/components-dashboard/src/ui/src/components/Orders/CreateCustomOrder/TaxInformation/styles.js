import styled from 'styled-components'
import { minWidth } from '../../../../../../utils/breakpoints'

// redesign tokens only.
export const TaxInformationContainer = styled.div`
  > h2 {
    font-size: var(--od-type-title-size);
    margin: var(--od-x-space-2-5);
    text-align: center;
  }

  > h3 {
    font-size: var(--od-type-section-title-size);
  }
`

export const ProductContainer = styled.div`
  display: flex;
  flex-wrap: wrap;
  > div {
    border: var(--od-x-hairline) solid var(--od-border);
    cursor: initial;
    @media ${minWidth(681)} {
      inline-size: calc(50% - var(--od-space-6) - var(--od-space-3));
    }
  }
`
