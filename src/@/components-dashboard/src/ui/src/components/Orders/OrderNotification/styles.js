import styled from 'styled-components'

export const ToastWrapper = styled.div`
  display: flex;
  align-items: center;
  img {
    block-size: var(--od-x-control-height-lg);
    max-inline-size: calc(var(--od-space-5) * 3);
    object-fit: contain;
  }

  > div {
    display: flex;
    flex-direction: column;
    color: var(--od-text);
    margin-inline-start: var(--od-x-space-3-5);
    span {
      &:first-child {
        font-size: var(--od-type-content-size);
        line-height: var(--od-x-leading-body);
        font-weight: var(--od-font-weight-medium);
        margin-bottom: var(--od-x-space-half);
      }
      &:last-child {
        font-size: var(--od-type-secondary-size);
        line-height: var(--od-x-leading-ui);
      }
    }
  }
`
