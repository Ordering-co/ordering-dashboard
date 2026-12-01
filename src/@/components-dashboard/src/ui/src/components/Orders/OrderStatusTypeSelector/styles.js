import styled, { css } from 'styled-components'

export const OrderStatusTypeSelectWrapper = styled.div`
  .list-wrapper {
    min-width: var(--od-x-search);
  }

  .orderStatus {
    inline-size: 100%;

    > div:first-child {
      p {
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        max-width: var(--od-x-search-min);
      }
    }
  }

  .search-bar-container {
    padding: var(--od-x-space-2-5);
    inline-size: 100%;
    input {
      border-radius: var(--od-radius-component);
      inline-size: 100%;
    }
  }
`

export const Option = styled.div`
  display: flex;
  align-items: center;
  padding: var(--od-x-space-1-5) var(--od-x-space-2-5);
  column-gap: var(--od-x-space-1-5);

  p {
    margin: 0;
    white-space: nowrap;
    font-size: var(--od-type-control-value-size);
  }

  ${({ isSubTitle }) => !isSubTitle
? css`
    border-inline-start: var(--od-x-hairline) solid var(--od-border);
    margin-inline-start: var(--od-x-space-1-5);

    p {
      padding: 0 var(--od-x-space-2-5);
      color: var(--od-text-muted) !important;
    }
  `
: css`
    p {
      color: var(--od-x-text-subtle);
    }
  `}

  ${({ noPadding }) => noPadding && css`
    padding: 0;
  `}
`

export const PlaceholderTitle = styled(Option)`
  padding: var(--od-x-space-2-5);
`
