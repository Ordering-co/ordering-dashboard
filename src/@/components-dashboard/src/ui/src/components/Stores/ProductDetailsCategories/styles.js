import styled from 'styled-components'

export const Container = styled.div`
  padding: calc(2 * var(--od-x-space-2-5));

  h1 {
    font-weight: var(--od-font-weight-bold);
    font-size: var(--od-type-title-size);
    color: ${props => props.theme.colors.headingColor};
    margin-bottom: calc(5 * var(--od-x-space-2-5) / 2);
    margin-top: 0;
  }
`

export const HeaderTitleContainer = styled.div`
  display: flex;
  align-items: center;
  margin-bottom: calc(2 * var(--od-x-space-2-5));

  h2 {
    font-weight: var(--od-font-weight-semibold);
    font-size: var(--od-type-section-title-size);
    color: ${props => props.theme.colors.headingColor};
    margin: 0;
  }
`

export const InfoWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-2);

  span {
    font-size: var(--od-type-secondary-size);
    color: ${props => props.theme.colors.headingColor};
  }
`

export const CategoriesWrapper = styled.div`
  display: flex;
  inline-size: 100%;
`

// (D-9 c): the refused move's notice, between the hint and the tree
export const MoveFailure = styled.div`
  margin-block-end: var(--od-space-4);
`
