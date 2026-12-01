import styled, { css } from 'styled-components'
import './categories-responsive.css' // the @media rules of ListContent (the literal guard keeps breakpoints out of the templates)

export const CategoryListContainer = styled.div`
  inline-size: 100%;
`

export const HeaderContainer = styled.div`
  display: flex;
  align-items: center;

  h1 {
    font-weight: var(--od-font-weight-semibold);
    font-size: var(--od-type-section-title-size);
    margin: 0;
  }
`
export const ListContent = styled.div.attrs({ className: 'odc-bpc-list' })`
    margin-top: calc(3.5 * var(--od-x-space-2-5));
    max-height: calc(100vh - 38 * var(--od-x-space-2-5));
  ${props => props.productLayout && css`
    margin-top: 0;
    max-block-size: 40vh;
    block-size: 40vh;
  `}
  overflow: auto;

  ${props => props.theme.rtl
? css`
    padding-left: calc(var(--od-space-4) + var(--od-x-space-half));
  `
: css`
    padding-right: calc(var(--od-space-4) + var(--od-x-space-half));
  `}
`

export const AddCategoryWrapper = styled.div`
  margin: calc(1.5 * var(--od-x-space-2-5)) var(--od-x-space-2-5);
`

export const SelectedCategoriesWrapper = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  inline-size: 100%;
  background: var(--od-surface-subtle);
  border-radius: var(--od-space-2);
  block-size: var(--od-x-row-comfortable);
  padding: calc(1.5 * var(--od-x-space-2-5));
  cursor: pointer;
  margin-bottom: var(--od-x-space-2-5);
  p {
    margin: 0;
    font-size: var(--od-type-control-value-size);
  }
`

export const SearchWrapper = styled.div`
  display: flex;
  align-items: center;
  background: var(--od-surface-subtle);
  border-radius: var(--od-space-2);
  padding: var(--od-x-space-2-5) calc(1.5 * var(--od-x-space-2-5));
  margin-bottom: calc(1.5 * var(--od-x-space-2-5));
  gap: var(--od-x-space-2-5);

  svg {
    color: ${props => props.theme.colors.secundaryLight};
    inline-size: calc(var(--od-x-icon) + var(--od-x-space-half));
    block-size: calc(var(--od-x-icon) + var(--od-x-space-half));
    flex-shrink: 0;
  }

  input {
    border: none;
    background: transparent;
    outline: none;
    inline-size: 100%;
    font-size: var(--od-type-control-value-size);
    color: ${props => props.theme.colors.headingColor};

    &::placeholder {
      color: ${props => props.theme.colors.secundaryLight};
    }
  }
`

export const NoResults = styled.p`
  padding: calc(2 * var(--od-x-space-2-5));
  text-align: center;
  color: var(--od-text-muted);
`
