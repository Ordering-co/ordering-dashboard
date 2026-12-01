import styled from 'styled-components'

// redesign tokens only (--od-* / --od-x-*), no theme.colors.* and no px. The wizard's own fields (External ID,
// Total, Comment) are Product TextFields now; these wrappers stay because the brand-system harness still mounts them.
export const DetailsContainer = styled.div`
  inline-size: 100%;
  padding-block: var(--od-space-5);
  padding-inline: var(--od-space-4);
  overflow: auto;

  > h2 {
    font-size: var(--od-type-title-size);
    font-weight: var(--od-font-weight-bold);
    margin-block: 0 var(--od-space-4);
    margin-inline-end: var(--od-space-7);
  }

  h3 {
    font-size: var(--od-type-section-title-size);
    font-weight: var(--od-font-weight-semibold);
    line-height: var(--od-x-leading-body);
    margin-block: 0 var(--od-space-1);
  }
`

export const FormControl = styled.div`
  margin-block-start: var(--od-space-4);

  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: var(--od-type-control-size);
    margin-block-end: var(--od-x-space-2-5);

    span {
      font-size: var(--od-type-secondary-size);
      color: var(--od-action-content);
    }
  }

  input, textarea {
    inline-size: 100%;
  }
`

export const ToggleOptions = styled.div`
  margin-block-start: var(--od-space-5);
`

export const RaidoButton = styled.button`
  display: flex;
  align-items: center;
  inline-size: 100%;
  min-block-size: var(--od-touch-target-minimum);
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  font-family: inherit;
  text-align: start;
  margin-block-end: var(--od-space-4);
  cursor: pointer;

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }

  svg {
    color: var(--od-text-muted);
    &.active {
      color: var(--od-action-content);
    }
    inline-size: var(--od-x-icon);
    min-inline-size: var(--od-x-icon);
    margin-inline-end: var(--od-space-3);
  }

  span {
    font-size: var(--od-type-control-size);
    line-height: var(--od-x-leading-body);
    margin: 0;
  }
`

export const ButtonWrapper = styled.div`
  margin-block-start: var(--od-space-5);

  button {
    border-radius: var(--od-radius-component);
    block-size: var(--od-touch-target-minimum);
  }
`
