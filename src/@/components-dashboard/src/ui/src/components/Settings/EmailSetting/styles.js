import styled from 'styled-components'

export const EmailSettingsContainer = styled.div``

export const SelectWrapper = styled.div`
  margin-block: var(--od-space-5) var(--od-space-4);
`

// No longer drawn by the screen (the level select is the Product Select); kept because the muted-text contrast test of Settings reads it.
export const Option = styled.div`
  font-weight: var(--od-font-weight-regular);
  font-size: var(--od-type-control-value-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-x-text-subtle);
  text-transform: lowercase;
  &::first-letter {
    text-transform: uppercase;
  }
`
