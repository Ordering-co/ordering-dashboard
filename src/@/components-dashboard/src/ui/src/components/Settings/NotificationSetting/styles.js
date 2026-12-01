import styled, { css } from 'styled-components'

export const NotificationSettingContainer = styled.div``

export const AccordionTitle = styled.span`
  display: block;
  color: var(--od-text);
  font-size: var(--od-type-section-title-size);
  font-weight: var(--od-font-weight-semibold);
  cursor: pointer;
  border-bottom-width: var(--od-x-hairline);
  border-bottom-style: solid;
  border-bottom-color: var(--od-border);
  padding: var(--od-x-space-2-5) var(--od-x-space-1-5);
`

// One section's body: it stays mounted while closed (the `hidden` attribute hides it), so what was typed in it survives.
export const AccordionPanel = styled.div``

export const GeneralWrapper = styled.div`
  padding-top: var(--od-space-4);
`

// The accordion toggle is a real button now. The reset keeps it the full-width block the
// div was: it has no box of its own, the AccordionTitle inside carries the padding.
export const ToggleItemWrapper = styled.button.attrs({ type: 'button' })`
  display: block;
  inline-size: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 0;
  font-weight: inherit;
  color: inherit;
  text-align: inherit;
  cursor: auto;
  background: transparent;

  ${({ active }) => active && css`
    background: var(--od-surface-subtle);
  `}

  &:focus-visible {
    outline-width: var(--od-focus-ring-width);
    outline-style: solid;
    outline-color: var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }
`

export const TitleWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-1);
  margin-bottom: var(--od-x-space-2-5);
  label {
    margin-bottom: 0;
    font-size: var(--od-type-control-size);
    font-weight: var(--od-font-weight-semibold);
  }
`
