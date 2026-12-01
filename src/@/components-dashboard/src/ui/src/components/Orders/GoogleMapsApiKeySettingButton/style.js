import styled, { css } from 'styled-components'

export const Container = styled.div`
  display: flex;
  align-items: center;
  ${props => props.theme?.rtl
? css`
    margin-left: var(--od-space-2);
  `
    : css`
    margin-right: var(--od-space-2);
  `}
`

export const WarningBanner = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--od-space-2);
  max-inline-size: var(--od-x-drawer);
  padding: var(--od-space-2) var(--od-space-3);
  border-radius: var(--od-radius-panel);
  background: var(--od-warning-soft);
  border: var(--od-x-hairline) solid var(--od-warning-signal);
  font-size: var(--od-type-content-size);
  line-height: var(--od-x-leading-ui);

  span {
    color: var(--od-text);
  }

  a {
    position: relative;
    display: inline-flex;
    align-items: center;
    min-block-size: var(--od-x-target-fine);
    font-weight: var(--od-font-weight-semibold);
    color: var(--od-action-content);
    text-decoration: none;

    @media (pointer: coarse) {
      min-block-size: var(--od-x-control-height);

      &::after {
        content: '';
        position: absolute;
        inset: var(--od-x-target-inset);
      }
    }

    &:hover {
      text-decoration: underline;
    }
  }
`
