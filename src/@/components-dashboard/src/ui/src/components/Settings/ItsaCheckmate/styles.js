import styled from 'styled-components'
import { Sheet } from '../../Shared/Product'

export const PanelBody = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--od-space-4);
`

export const ExpandRow = styled.div`
  align-self: flex-end;
`

export const TitleRow = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--od-space-3);
`

export const Description = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-2);
  margin: 0;
  color: var(--od-text);
  font-size: var(--od-type-content-size);
  line-height: var(--od-x-leading-body);
`

export const SubHeader = styled.div`
  color: var(--od-text);
  font-size: var(--od-type-content-size);
  line-height: var(--od-x-leading-body);
`

export const MenuItem = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-2);
  color: var(--od-text);
  font-size: var(--od-type-content-size);
  line-height: var(--od-x-leading-body);

  > p {
    margin: 0;
  }
`

export const GetStarted = styled.section`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--od-space-2);
  margin-block-start: var(--od-space-4);

  h3 {
    margin: 0;
    color: var(--od-text);
    font-size: var(--od-type-section-title-size);
    font-weight: var(--od-font-weight-medium);
    line-height: var(--od-x-leading-title);
  }

  p {
    margin: 0;
    color: var(--od-text-muted);
    font-size: var(--od-type-content-size);
    line-height: var(--od-x-leading-body);
  }
`

export const YoutubeVideoWrapper = styled.div`
  position: relative;
  inline-size: 100%;
  margin-block: var(--od-space-6) var(--od-space-4);
  aspect-ratio: 16 / 9;
  border-radius: var(--od-radius-component);
  background: var(--od-surface-subtle);
  box-shadow: var(--od-shadow-1);
  overflow: hidden;

  iframe {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    border: 0;
  }
`

// expanded: the panel takes the whole width (&&& beats the Sheet's own width rule)
export const ExpandableSheet = styled(Sheet)`
  &&&[data-expanded] {
    inline-size: 100%;
  }
`
