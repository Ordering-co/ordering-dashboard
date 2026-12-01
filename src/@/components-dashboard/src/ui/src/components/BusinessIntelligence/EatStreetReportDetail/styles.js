import styled from 'styled-components'

export const DetailWrapper = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
`

export const ActionBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-start;
  padding: var(--od-space-4) var(--od-space-4) var(--od-x-space-2-5);
  border-bottom-width: var(--od-x-hairline);
  border-bottom-style: solid;
  border-bottom-color: var(--od-border);
`

export const ActionButton = styled.button`
  display: flex;
  align-items: center;
  gap: var(--od-x-space-1-5);
  padding: var(--od-space-2) var(--od-space-4);
  border-width: var(--od-x-hairline);
  border-style: solid;
  border-color: var(--od-border);
  border-radius: var(--od-radius-component);
  background: transparent;
  color: var(--od-action);
  font-size: var(--od-type-control-size);
  font-weight: var(--od-font-weight-semibold);
  cursor: pointer;
  transition: all var(--od-duration-base) var(--od-ease-standard);

  &:hover {
    background: var(--od-action-soft);
  }

  svg {
    width: var(--od-x-icon-sm);
    height: var(--od-x-icon-sm);
  }
`

export const IframeWrapper = styled.div`
  flex: 1;
  min-height: 0;

  iframe {
    width: 100%;
    height: 100%;
    border: none;
  }
`
