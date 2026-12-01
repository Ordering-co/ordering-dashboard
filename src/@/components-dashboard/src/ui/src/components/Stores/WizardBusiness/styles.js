import styled from 'styled-components'
import { Sheet } from '../../Shared/Product'
import './wizard-business.css'

// The width the SideBar had (500px) lives in wizard-business.css: it needs the Sheet's phone breakpoint, which a var() cannot hold.
export const WizardSheet = styled(Sheet).attrs({ className: 'odc-wizard-sheet' })``

export const FirstStoreContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-block-size: 100%;
  color: var(--od-text);

  > h1 {
    font-size: var(--od-x-type-title-size);
    font-weight: var(--od-font-weight-bold);
    line-height: var(--od-x-leading-title);
    margin: 0;
  }

  > p {
    font-size: var(--od-type-content-size);
    line-height: var(--od-x-leading-body);
    margin-block: var(--od-space-1) var(--od-space-6);
    margin-inline: 0;
  }
`
