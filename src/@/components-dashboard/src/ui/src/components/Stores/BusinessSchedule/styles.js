import styled from 'styled-components'
import './business-schedule.css'

// the wide-screen frame (padding, column layout) is in business-schedule.css: the breakpoint is a literal that CSS-in-JS cannot hold
export const ScheduleContainer = styled.div.attrs({ className: 'odc-bs-container' })``

export const ScheduleSection = styled.div`
  border-top: var(--od-x-hairline) solid ${props => props.theme.colors.borderColor};
  margin-top: var(--od-space-6);
  margin-bottom: var(--od-space-5);
`

export const Title = styled.h1`
  font-size: var(--od-type-title-size);
  font-weight: 700;
  color: ${props => props.theme.colors.headingColor};
`
