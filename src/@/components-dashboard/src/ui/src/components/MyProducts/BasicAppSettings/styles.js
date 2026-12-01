import styled from 'styled-components'

// redesign tokens only (--od-* / --od-x-*), no theme.colors.* and no literal sizes or colors.

export const InputFileContainer = styled.label`
  &.drop-container {
    position: relative;
    display: flex;
    gap: var(--od-x-space-2-5);
    flex-direction: column;
    justify-content: center;
    align-items: center;
    padding: var(--od-space-4);
    border-radius: var(--od-radius-panel);
    border: var(--od-x-indicator) dashed ${props => props.isError ? 'var(--od-danger-functional)' : 'var(--od-border-strong)'};
    color: var(--od-text-muted);
    cursor: pointer;
    transition: background var(--od-duration-base) var(--od-ease-standard), border var(--od-duration-base) var(--od-ease-standard);

    &:hover,
    &:active {
      background-color: color-mix(in srgb, ${props => props.isError ? 'var(--od-danger-functional)' : 'var(--od-border-strong)'} 10%, transparent);
    }
  }

  .file-details {
    p {
      font-size: var(--od-type-content-size);
      margin: 0;
    }
  }

  &.drop-container:hover .drop-title,
  &.drop-container.drag-active .drop-title {
    color: var(--od-text);
  }

  .drop-title {
    font-size: var(--od-type-section-title-size);
    font-weight: var(--od-font-weight-bold);
    text-align: center;
    transition: color var(--od-duration-base) var(--od-ease-standard);
  }
`

export const InputFileStyle = styled.input`
  &[type=file] {
    inline-size: calc(var(--od-space-9) * 3.5);
    max-inline-size: 100%;
    padding: var(--od-space-1);
    background: var(--od-bg);
    border-radius: var(--od-radius-panel);
    border: var(--od-x-hairline) solid var(--od-border);
  }

  &[type=file]::file-selector-button {
    margin-inline-end: var(--od-space-4);
    border: none;
    background: var(--od-x-tenant-action, var(--od-action));
    padding: var(--od-x-space-2-5) var(--od-space-4);
    border-radius: var(--od-radius-panel);
    color: var(--od-action-foreground);
    cursor: pointer;
    transition: background var(--od-duration-base) var(--od-ease-standard);
  }
`
