import styled from 'styled-components'

export const GroupOrdersContainer = styled.div`
  inline-size: 100%;
  padding: var(--od-space-5);

  h1 {
    font-size: var(--od-type-title-size);
    font-weight: var(--od-font-weight-bold);
    margin-bottom: var(--od-space-4);
  }
`

export const FieldWrapper = styled.div`
  display: flex;
  flex-direction: column;
  margin-bottom: var(--od-space-6);
  border: none;
  padding: 0;
  min-width: 0;

  > legend {
    font-size: var(--od-type-control-size);
    margin-bottom: var(--od-space-3);
    padding: 0;
    float: none;
    inline-size: auto;
  }
`

// The hint under the «Use maps api» checkbox; its link cannot live inside the checkbox's own label.
export const MapsApiDescriptionContainer = styled.p`
  margin: var(--od-space-1) 0 0;
  font-size: var(--od-type-secondary-size);
  color: var(--od-text-muted);

  a {
    color: var(--od-action-content);
    margin: 0 var(--od-x-space-2-5);
    white-space: nowrap;
  }
`

export const MaxTimeInputsContainer = styled.div`
  display: flex;
  align-items: center;

  > .odc-field {
    inline-size: var(--od-space-9);
  }

  strong {
    margin: 0 var(--od-space-4);
  }
`

export const IconImage = styled.div`
  -webkit-mask: url(${({ url }) => url}) no-repeat center;
  mask: url(${({ url }) => url}) no-repeat center;
  flex: none;
  inline-size: var(--od-space-9);
  block-size: var(--od-x-icon-lg);
  background-color: var(--od-text-subtle);
`

export const MaxTimeBusinessInputContainer = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-4);

  > .odc-field {
    flex: 1;
    min-inline-size: 0;
  }
`

export const FieldRowContainer = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--od-space-4);
`
