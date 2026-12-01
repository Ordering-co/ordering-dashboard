import styled from 'styled-components'

export const SelectWrapper = styled.div`
  inline-size: 100%;
  margin-bottom: var(--od-space-4);

  .select-wrapper {
    .select {
      border-width: var(--od-x-hairline);
      border-style: solid;
      border-color: var(--od-border);
      padding: var(--od-x-space-1-5) 0;
      font-size: var(--od-type-control-value-size);

      .header {
        font-size: var(--od-type-control-value-size);
        padding: var(--od-space-1) 0;
      }
    }

    .list .option {
      font-size: var(--od-type-control-size);
      padding: var(--od-x-space-2-5);
    }

    .custom-option {
      border-top-width: var(--od-x-hairline);
      border-top-style: solid;
      border-top-color: var(--od-border);
      color: var(--od-action-content);
    }
  }
`
export const Option = styled.div`
  font-size: var(--od-type-control-value-size);
  padding: var(--od-space-1) 0;
`
