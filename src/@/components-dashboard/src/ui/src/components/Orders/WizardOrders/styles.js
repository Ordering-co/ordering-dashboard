import styled from 'styled-components'

import { getOrderingAction } from '~/brand/adapter'

export const HelperContent = styled.div`
  display: flex;
  align-items: center;

  > span {
    color: ${props => getOrderingAction(props.theme) ?? props.theme.colors.primary};
    font-size: var(--od-type-identifier-size);
    font-family: var(--od-type-identifier-font);
    font-variant-ligatures: var(--od-type-identifier-ligatures);
    line-height: var(--od-x-leading-body);
    font-weight: var(--od-font-weight-semibold);
    margin-inline-end: var(--od-space-3);
  }
  p {
    flex: 1;
    font-size: var(--od-type-content-size);
    line-height: var(--od-x-leading-body);
    margin: 0;

    span {
      font-weight: var(--od-font-weight-semibold);
    }
  }

  > svg {
    flex: none;
    inline-size: var(--od-x-icon-lg);
    block-size: var(--od-x-icon-lg);
    color: var(--od-warning-signal);
    margin-inline-end: var(--od-space-4);
  }
`
