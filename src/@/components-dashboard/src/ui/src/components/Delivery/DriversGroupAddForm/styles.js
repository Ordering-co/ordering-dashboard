import styled from 'styled-components'

// The phone layout (@media) is in drivers-group-add-form.css: a breakpoint cannot be a var()
export const Container = styled.form`
  h2 {
    font-weight: var(--od-font-weight-semibold);
    font-size: var(--od-type-section-title-size);
    line-height: var(--od-x-leading-title);
    margin: 0 0 var(--od-space-5) 0;
  }
`

export const SectionContainer = styled.div`
  box-shadow: var(--od-shadow-2);
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-component);
  padding: var(--od-space-5) var(--od-space-6);
  margin: var(--od-space-5) var(--od-space-4) var(--od-space-6) var(--od-space-4);

  > div {
    max-inline-size: var(--od-x-page-content);
  }
`
export const ButtonsContainer = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-2);
  padding: var(--od-space-4);
  position: sticky;
  z-index: var(--od-x-layer-sticky);
  /* redesign AH: in a record body the bar gives back its foot padding, like P/SaveBar (record-panel.css); a sticky box
     stops at that padding, so it floated above the foot and the drivers list showed under it. 0 outside a record body. */
  bottom: calc(var(--odc-record-pad-end, 0) * -1);
  background-color: var(--od-bg);
`
