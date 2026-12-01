import styled from 'styled-components'
import { SubmitBtnWrapper } from '../../Settings/SettingsList/styles'

export const Container = styled.div`
  padding: var(--od-space-5) var(--od-space-5) var(--od-space-8);
  min-block-size: 100%;
  box-sizing: border-box;

  h1 {
    font-size: var(--od-type-title-size);
    font-weight: 700;
    margin-block: var(--od-x-space-1-5) var(--od-space-5);
    color: ${props => props.theme.colors?.headingColor};
  }
`

export const SectionCard = styled.section`
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-panel);
  padding: var(--od-space-4);
  margin-bottom: var(--od-space-4);
  background-color: var(--od-surface);

  ${SubmitBtnWrapper} {
    position: static;
  }
`

export const SectionHeader = styled.div`
  padding-bottom: var(--od-space-3);
  margin-bottom: var(--od-space-3);
  border-bottom: var(--od-x-hairline) solid var(--od-border);
`

export const SectionTitle = styled.h2`
  margin: 0;
  font-size: var(--od-type-section-title-size);
  font-weight: 600;
  color: ${props => props.theme.colors?.headingColor};
`

export const EmptyState = styled.p`
  margin-top: var(--od-space-5);
  font-size: var(--od-type-content-size);
  /* redesign bugs F row 37: the theme's lightGray (#909ba9) was 2.81:1 on white; the muted brand text token passes AA */
  color: var(--od-text-muted);
`
