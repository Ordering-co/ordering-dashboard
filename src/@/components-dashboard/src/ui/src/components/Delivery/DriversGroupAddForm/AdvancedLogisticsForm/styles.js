import styled from 'styled-components'

export const LogisticsContainer = styled.div``

export const SubSectionContainer = styled.div`
  margin: var(--od-space-7) 0;
  > div {
    padding: 0;
    h1 {
      font-weight: var(--od-font-weight-semibold);
      font-size: var(--od-type-section-title-size);
      line-height: var(--od-line-heading);
    }
  }
`
export const CheckboxContainer = styled.div`
  display: flex;
  align-items: center;
  margin: 0 0 var(--od-space-5) 0;
`
export const HeaderWrapper = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;

  h2 {
    padding-inline-end: var(--od-space-4);
  }
`
