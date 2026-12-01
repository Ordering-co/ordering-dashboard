import styled from 'styled-components'

export const Container = styled.div`
  inline-size: 100%;
  padding: var(--od-space-5);

  h1 {
    font-size: var(--od-type-title-size);
    font-weight: var(--od-font-weight-bold);
    margin-bottom: var(--od-space-4);
  }
`

export const InputWrapper = styled.div`
  display: flex;
  flex-direction: column;
  margin-bottom: var(--od-space-6);
`

export const CheckboxWrapper = styled.div`
  display: flex;
  margin-bottom: var(--od-space-7);
`

// The two lines of the «Advanced options» checkbox: its name and what it limits.
export const CheckboxLabel = styled.span`
  display: flex;
  flex-direction: column;

  > span:first-child {
    font-size: var(--od-type-content-size);
  }

  > span:last-child {
    font-size: var(--od-type-secondary-size);
    color: var(--od-text-muted);
  }
`

export const AdvancedOptionContainer = styled.div`
  position: relative;
  > div:not(:last-child) {
    margin-bottom: var(--od-space-6);
  }
`

export const DotLine = styled.div`
  position: absolute;
  inline-size: var(--od-x-hairline);
  background-color: var(--od-action);
  block-size: calc(100% - var(--od-space-5));
  inset-block-start: var(--od-space-3);
  inset-inline-start: calc(var(--od-x-control-height-lg) / 2);
`

export const StepItem = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-4);

  div.number {
    border-radius: 50%;
    border: var(--od-x-hairline) solid var(--od-action);
    inline-size: var(--od-x-control-height-lg);
    block-size: var(--od-x-control-height-lg);
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--od-type-control-size);
    z-index: var(--od-x-layer-raised);
    background: var(--od-bg);
  }

  > span {
    flex: 1;
    min-inline-size: 0;
    font-size: var(--od-type-content-size);
  }

  > .odc-field {
    flex: none;
    inline-size: var(--od-space-9);
  }

  img {
    flex: none;
    max-inline-size: var(--od-space-8);
  }
`
