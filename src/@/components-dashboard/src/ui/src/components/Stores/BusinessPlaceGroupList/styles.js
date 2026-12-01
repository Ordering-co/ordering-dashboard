import styled from 'styled-components'

// redesign stores: the section «Places» of a store: a titled header with «Add places», the rows (BusinessPlaceGroup/styles)
// and the link below them. Values come from --od-* and --od-x-* only, logical properties only (RTL needs nothing more).

export const Container = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-4);
  min-inline-size: 0;
  padding: var(--od-space-5);
  color: var(--od-text);
  font-family: var(--od-font-sans);
`

export const Header = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-3);

  h2 {
    margin: 0;
    font-size: var(--od-type-section-title-size);
    font-weight: var(--od-font-weight-semibold);
    line-height: var(--od-x-leading-title);
  }
`

/* Below the rows, at the start */
export const AddWrapper = styled.div`
  display: flex;
  justify-content: flex-start;
`
