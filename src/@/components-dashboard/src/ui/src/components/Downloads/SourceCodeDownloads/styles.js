import styled from 'styled-components'
import { Button, IconButton } from '../../Shared/Product'
import './source-code-downloads.css'

export const Page = styled.section.attrs({ className: 'odc-osc-page' })`
  flex: 1;
  min-width: 0;
  overflow: auto;
  box-sizing: border-box;
  padding: var(--od-space-5) calc(var(--od-space-4) + var(--od-space-1)) calc(var(--od-space-5) + var(--od-space-4));
  color: var(--od-text, ${props => props.theme.colors.headingColor});
  background: var(--od-bg, ${props => props.theme.colors.backgroundPage});
  font-family: var(--od-font-sans, inherit);
  direction: ${props => props.theme.rtl ? 'rtl' : 'ltr'};
  text-align: ${props => props.theme.rtl ? 'right' : 'left'};
  font-size: var(--od-x-type-body-size);
  line-height: var(--od-line-body);
`
export const Content = styled.div.attrs({ className: 'odc-osc-content' })`
  max-width: var(--od-x-page-content-wide);
  min-width: 0;
  h1, h2 { margin: 0; font-size: var(--od-x-type-title-size); line-height: var(--od-x-leading-title); font-weight: var(--od-font-weight-semibold); }
  h3 { margin: 0; font-size: var(--od-x-type-lead-size); line-height: var(--od-x-leading-title); font-weight: var(--od-font-weight-semibold); }
  p { margin: var(--od-space-2) 0 var(--od-space-4); }
  code, pre { font-family: var(--od-font-mono, ui-monospace), monospace; font-variant-ligatures: none; }
  code { color: inherit; overflow-wrap: anywhere; direction: ltr; unicode-bidi: isolate; }
  pre { padding: var(--od-space-3); background: var(--od-surface-subtle, ${props => props.theme.colors.secundary || props.theme.colors.backgroundPage}); border-radius: var(--od-radius-component); overflow: auto; direction: ltr; text-align: left; }
  pre code { overflow-wrap: normal; }
  a { color: var(--od-action-content, ${props => props.theme.colors.primary}); text-decoration: underline; }
  a:focus-visible, summary:focus-visible { outline: var(--od-focus-ring-width) solid var(--od-action, ${props => props.theme.colors.primary}); outline-offset: var(--od-focus-ring-offset); }
`
export const Header = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-2);
`
export const MenuButton = styled(IconButton)`
  && { min-inline-size: var(--od-touch-target-minimum); min-block-size: var(--od-touch-target-minimum); }
  flex-shrink: 0;
`
export const Product = styled.article.attrs({ className: 'odc-osc-product' })`
  padding: var(--od-space-5);
  min-width: 0;
  border: var(--od-x-hairline) solid var(--od-border, ${props => props.theme.colors.borderColor});
  border-radius: var(--od-radius-panel);
  details { margin-top: var(--od-space-4); border-top: var(--od-x-hairline) solid var(--od-border, ${props => props.theme.colors.borderColor}); padding-top: var(--od-space-3); }
  summary { cursor: pointer; min-height: var(--od-touch-target-minimum); padding: var(--od-x-space-2-5) 0; font-weight: var(--od-font-weight-semibold); }
`
export const Quickstart = styled(Product).attrs({ className: 'odc-osc-product odc-osc-quickstart' })`
  margin-top: calc(var(--od-space-4) + var(--od-space-1));
  border-color: var(--od-action, ${props => props.theme.colors.primary});
`
export const Action = styled(Button).attrs({ className: 'odc-osc-action' })`
  && {
    block-size: auto;
    min-block-size: var(--od-touch-target-minimum);
    padding: var(--od-x-space-2-5) var(--od-space-4);
    white-space: normal;
    max-inline-size: 100%;
  }
`
export const Actions = styled.div.attrs({ className: 'odc-osc-actions' })`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--od-space-3);
  margin-bottom: var(--od-space-4);
  > span { font-size: var(--od-x-type-caption-size); }
`
export const State = styled.div.attrs({ className: 'odc-osc-state' })`
  margin-top: var(--od-space-5);
  padding: calc(var(--od-space-4) + var(--od-space-1)) 0;
`

export const RepositorySection = styled.section`
  margin-top: var(--od-space-6);
`
export const RepositoryGrid = styled.div.attrs({ className: 'odc-osc-grid' })`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--od-space-4);
  margin-top: var(--od-space-4);
`
export const Platform = styled.span`
  display: block;
  margin-top: var(--od-space-1);
  font-size: var(--od-x-type-caption-size);
`
export const CopyBlock = styled.div`
  pre { white-space: pre-wrap; overflow-wrap: anywhere; margin: var(--od-space-3) 0; }
  pre code { overflow-wrap: anywhere; }
  ${Actions} { margin-bottom: 0; }
  details { margin: 0; padding: 0; border: 0; }
  summary { font-size: var(--od-x-type-ui-size); font-weight: var(--od-font-weight-regular); }
`
