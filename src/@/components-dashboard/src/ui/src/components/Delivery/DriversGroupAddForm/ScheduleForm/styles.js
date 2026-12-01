import styled, { css } from 'styled-components'

export const HeaderWrapper = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;

  h2 {
    font-weight: var(--od-font-weight-semibold);
    font-size: var(--od-type-section-title-size);
    line-height: var(--od-x-leading-title);
    margin: 0 0 var(--od-space-5) 0;
    padding-inline-end: var(--od-space-4);
  }
`

export const CheckboxContainer = styled.div`
  display: flex;
  align-items: center;
  margin: 0 0 var(--od-space-5) 0;

  p {
    font-size: var(--od-type-control-size);
    margin: 0;
    padding-inline-start: var(--od-space-2);
  }
`

export const Description = styled.p`
  font-size: var(--od-type-secondary-size);
  margin: 0 0 var(--od-space-5) 0;
  color: var(--od-text-muted);
`

export const InputWrapper = styled.div`
  display: flex;
  flex-direction: column;
  margin-bottom: var(--od-space-5);

  label {
    font-size: var(--od-type-control-size);
  }

  .select {
    padding-top: var(--od-space-1);
    padding-bottom: var(--od-space-1);
    border: none;
    background-color: var(--od-surface-subtle);
    font-size: var(--od-type-control-value-size);

    ${({ isTimezone }) => isTimezone && css`
      > div:first-child {
        > div {
          overflow: hidden;
        }
      }
      .list-wrapper {
        font-size: var(--od-type-control-value-size);
      }
    `}
  }
`
