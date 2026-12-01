import styled, { css } from 'styled-components'

export const HeaderContainer = styled.div`
  display: flex;
  flex-direction: column;

  @media (min-width: 768px) {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
`

export const HeaderTitleContainer = styled.div`
  flex: 1;
  display: flex;
  align-items: center;

  > h1 {
    font-size: var(--od-type-title-size);
    margin: 0px;
    font-weight: 700;
    text-transform: capitalize;
  }

  > button {
    ${props => props.theme?.rtl
? css`
      margin-left: 8px;
      margin-right: -8px;
    `
: css`
      margin-right: 8px;
      margin-left: -8px;
    `}

    svg {
      width: 25px;
      height: 25px;
    }

    &.tour_btn {
      ${props => props.theme?.rtl
? css`
        margin-left: -8px;
        margin-right: 8px;
      `
: css`
        margin-right: -8px;
        margin-left: 8px;
      `}
      svg {
        width: 20px;
        height: 20px;
      }
    }
  }
`

export const ActionContainer = styled.div`
  inline-size: 100%;
  min-inline-size: 0;
  margin-block-start: var(--od-space-4);

  > .odc-filterbar > .odc-filterbar-main {
    padding-block: 0;
    row-gap: 0;
  }

  .odc-filterbar-more > button {
    min-inline-size: var(--od-x-target-coarse);
    min-block-size: var(--od-x-target-coarse);
  }

  @media (min-width: 768px) {
    inline-size: calc(var(--od-x-search) + var(--od-x-target-coarse) + var(--od-space-2));
    margin-block-start: 0;
  }
`
export const InfoWrapper = styled.div`
  position: relative;
  ${props => props.theme?.rtl
? css`
    margin-left: -8px;
    margin-right: 8px;
  `
: css`
    margin-right: -8px;
    margin-left: 8px;
  `}

`
