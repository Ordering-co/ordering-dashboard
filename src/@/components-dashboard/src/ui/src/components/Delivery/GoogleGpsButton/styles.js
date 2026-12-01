import styled, { css } from 'styled-components'

export const GpsButtonStyle = styled.button`
  position: absolute;
  right: 0;
  display: flex;
  justify-content: center;
  align-items: center;
  background: var(--od-bg);
  padding: 0;
  width: var(--od-x-target-coarse);
  height: var(--od-x-target-coarse);
  line-height: var(--od-x-leading-ui);
  text-align: center;
  border-radius: 50%;
  border-style: solid;
  border-width: var(--od-x-hairline);
  border-color: var(--od-action);
  cursor: pointer;

  &:focus-visible {
    outline-width: var(--od-focus-ring-width);
    outline-style: solid;
    outline-color: var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }

  ${props => props.theme?.rtl && css`
    left: 0;
    right: initial;
  `}
  svg {
    color: var(--od-action-content);
  }
`
