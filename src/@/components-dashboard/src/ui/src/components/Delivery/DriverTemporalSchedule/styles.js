import styled from 'styled-components'

// no fixed height now that the calendar is a popover; the fields and Save stack with a token gap
export const Container = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-4);
`
