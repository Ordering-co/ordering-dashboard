import styled from 'styled-components'

export const Description = styled.p`
  margin: var(--od-space-4) 0 var(--od-space-5);
  color: var(--od-text);
  font-size: var(--od-type-content-size);
`

export const Paragraph = styled.section`
  & + & {
    margin-block-start: var(--od-space-5);
  }

  h3 {
    margin: 0 0 var(--od-space-2);
    color: var(--od-text);
    font-size: var(--od-type-section-title-size);
    font-weight: var(--od-font-weight-semibold);
  }

  p {
    margin: 0;
    white-space: pre-line;
    font-size: var(--od-type-content-size);
  }

  .bold {
    font-weight: var(--od-font-weight-semibold);
  }
`
