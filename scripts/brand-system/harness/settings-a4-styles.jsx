import React from 'react'
// the migrated rows size their text with --od-x-type-* tokens, which the app loads with candidates.css.
import '../../../src/brand/candidates.css'

import {
  ApiKeysListTable as AkTable,
  Header as AkHeader
} from '../../../src/@/components-dashboard/src/ui/src/components/Settings/ApiKeysList/styles'
import {
  Description as BcDescription,
  Paragraph as BcParagraph
} from '../../../src/@/components-dashboard/src/ui/src/components/Settings/BacCredomatic/styles'
import {
  Description as DlDescription,
  GetStarted as DlGetStarted
} from '../../../src/@/components-dashboard/src/ui/src/components/Settings/Deliverect/styles'
import {
  Description as DdDescription,
  Paragraph as DdParagraph
} from '../../../src/@/components-dashboard/src/ui/src/components/Settings/DoordashConnect/styles'
import {
  CategorySection as IlCategory,
  Header as IlHeader,
  IconWrapper as IlIconWrapper,
  SettingItemContainer as IlItemContainer,
  SettingItemContent as IlItemContent,
  Tab as IlTab
} from '../../../src/@/components-dashboard/src/ui/src/components/Settings/IntegrationListing/styles'
import {
  Description as IcDescription,
  GetStarted as IcGetStarted,
  MenuItem as IcMenuItem,
  SubHeader as IcSubHeader
} from '../../../src/@/components-dashboard/src/ui/src/components/Settings/ItsaCheckmate/styles'
import {
  Description as LmDescription,
  Paragraph as LmParagraph
} from '../../../src/@/components-dashboard/src/ui/src/components/Settings/LalaMoveConnect/styles'
import {
  ActionSelectorWrapper as PlActionSelector,
  EnableWrapper as PlEnable,
  Header as PlHeader,
  PluginTbody as PlTbody,
  PluginsTable as PlTable
} from '../../../src/@/components-dashboard/src/ui/src/components/Settings/PluginList/styles'
import {
  Header as WhHeader,
  WebhookListTable as WhTable
} from '../../../src/@/components-dashboard/src/ui/src/components/Settings/WebhookList/styles'

// Batch fixture for a4-settings-integrations. Mounts the migrated STYLES, not
// the controllers, for the same reason as a1 through a3: these screens talk to
// Stripe, DoorDash, Lalamove, Deliverect and ItsaCheckmate, and section 5.1 of
// the goal forbids reaching any of them. Nothing here performs a request.
//
// the connector panels (BacCredomatic, Deliverect, DoordashConnect, ItsaCheckmate, LalaMoveConnect) and the
// ApiKeysList and WebhookList dropdowns now draw their header, tabs, tables and actions with Shared/Product, so only the
// styled pieces that still exist are mounted here.
//
// The `dropdown` shape of PlActionSelector lives under `> div { > div { .dropdown-item } }`,
// so the mount needs the two wrapper divs; a flatter mount would measure the
// user agent's size and report it as a pass.
const Dropdown = ({ testid, children }) => (
  <div><div><div className='dropdown-item' data-testid={testid}>{children}</div></div></div>
)

// `tr > th, td` and `th, td` both require the cells to sit inside a table row,
// which is also the only markup the browser will keep: a <th> outside a <tr> is
// dropped by the HTML parser before any measurement happens.
const CellRow = ({ thTestid, tdTestid }) => (
  <tbody>
    <tr>
      <th data-testid={thTestid}>Key</th>
      <td data-testid={tdTestid}>sk_test_0000</td>
    </tr>
  </tbody>
)

export const SettingsA4StylesFixture = () => (
  <div data-testid='settings-a4-styles' style={{ padding: 24, display: 'grid', gap: 12 }}>

    {/* ApiKeysList */}
    <AkHeader data-testid='ak-header-wrapper'><h1 data-testid='ak-header'>API keys</h1></AkHeader>
    <AkTable data-testid='ak-table'><CellRow thTestid='ak-th' tdTestid='ak-td' /></AkTable>

    {/* BacCredomatic */}
    <BcDescription data-testid='bc-description'>Accept card payments through BAC Credomatic.</BcDescription>
    <BcParagraph data-testid='bc-paragraph'>
      <h3 data-testid='bc-paragraph-h3'>Before you start</h3>
      <p data-testid='bc-paragraph-p'>You need a merchant account.</p>
      <span data-testid='bc-paragraph-span'>Contact your account manager.</span>
      <a data-testid='bc-paragraph-a'>Read the guide</a>
    </BcParagraph>

    {/* Deliverect */}
    <DlDescription data-testid='dl-description'>Send orders to Deliverect.</DlDescription>
    <DlGetStarted data-testid='dl-get-started'>
      <h2 data-testid='dl-get-started-h2'>Get started</h2>
      <p data-testid='dl-get-started-p'>Connect your Deliverect account.</p>
    </DlGetStarted>

    {/* DoordashConnect */}
    <DdDescription data-testid='dd-description'>Dispatch deliveries with DoorDash Drive.</DdDescription>
    {/*
      DoordashConnect's Paragraph heading is an h2 and BacCredomatic's is an h3.
      That single line is the only difference between the two files, and both
      take `section-title` — the role follows the job of the text, not the tag.
    */}
    <DdParagraph data-testid='dd-paragraph'>
      <h2 data-testid='dd-paragraph-h2'>Before you start</h2>
      <p data-testid='dd-paragraph-p'>You need a DoorDash developer account.</p>
      <span data-testid='dd-paragraph-span'>Contact your account manager.</span>
      <a data-testid='dd-paragraph-a'>Read the guide</a>
    </DdParagraph>

    {/* IntegrationListing */}
    <IlHeader data-testid='il-header-wrapper'><h1 data-testid='il-header'>Integrations</h1></IlHeader>
    <IlCategory data-testid='il-category'><h2 data-testid='il-category-h2'>Payments</h2></IlCategory>
    <IlItemContent data-testid='il-item-content'>
      <h5 data-testid='il-item-title'>Stripe</h5>
      <p data-testid='il-item-description'>Accept cards online.</p>
    </IlItemContent>
    <IlTab data-testid='il-tab'>All</IlTab>
    {/*
      The THREE preservations of this batch size an icon glyph, not readable text,
      and each is mounted so the spec can measure that it stayed at its literal
      size rather than assert the absence of a rule:
        - IconWrapper svg, 24px: the glyph of the card icon (default markup);
        - SettingItemContainer > svg, 18px: the chevron of the stacked row, a
          DIRECT child of the container (`$stack`), as index.js renders it;
        - IconWrapper svg, 16px: the glyph of the compact icon (`$compact`), as
          index.js renders it for the same stacked row.
      The three use the real styled components of the product, with the same
      transient props index.js passes (`$stack`, `$compact`).
    */}
    <IlIconWrapper data-testid='il-icon-wrapper'>
      <svg data-testid='il-icon' viewBox='0 0 16 16' width='1em' height='1em'><circle cx='8' cy='8' r='7' /></svg>
    </IlIconWrapper>
    <IlItemContainer data-testid='il-stack-container' $stack>
      <IlIconWrapper data-testid='il-icon-compact-wrapper' $compact>
        <svg data-testid='il-icon-compact' viewBox='0 0 16 16' width='1em' height='1em'><circle cx='8' cy='8' r='7' /></svg>
      </IlIconWrapper>
      <IlItemContent data-testid='il-stack-content' $stack>
        <h5>Stripe</h5>
        <p>Accept cards online.</p>
      </IlItemContent>
      <svg data-testid='il-chevron' viewBox='0 0 16 16' width='1em' height='1em'><path d='M6 3l5 5-5 5' /></svg>
    </IlItemContainer>

    {/* ItsaCheckmate */}
    <IcDescription data-testid='ic-description'>
      Sync your menus with ItsaCheckmate.
      <IcSubHeader data-testid='ic-description-sub-header'>What you get</IcSubHeader>
      <IcMenuItem>
        <svg viewBox='0 0 16 16' width='1em' height='1em'><circle cx='8' cy='8' r='7' /></svg>
        <p data-testid='ic-description-menu-item'>One menu across every channel</p>
      </IcMenuItem>
    </IcDescription>
    <IcGetStarted data-testid='ic-get-started'>
      <h2 data-testid='ic-get-started-h2'>Get started</h2>
      <p data-testid='ic-get-started-p'>Connect your ItsaCheckmate account.</p>
    </IcGetStarted>

    {/* LalaMoveConnect */}
    <LmDescription data-testid='lm-description'>Dispatch deliveries with Lalamove.</LmDescription>
    <LmParagraph data-testid='lm-paragraph'>
      <h2 data-testid='lm-paragraph-h2'>Before you start</h2>
      <p data-testid='lm-paragraph-p'>You need a Lalamove partner account.</p>
      <span data-testid='lm-paragraph-span'>Contact your account manager.</span>
      <a data-testid='lm-paragraph-a'>Read the guide</a>
    </LmParagraph>

    {/* PluginList */}
    <PlHeader data-testid='pl-header-wrapper'><h1 data-testid='pl-header'>Plugins</h1></PlHeader>
    <PlTable data-testid='pl-table'>
      <thead><tr><th data-testid='pl-th'>Name</th></tr></thead>
      <PlTbody data-testid='pl-tbody'><tr><td data-testid='pl-td'>Analytics</td></tr></PlTbody>
    </PlTable>
    <PlEnable data-testid='pl-enable-wrapper'><span data-testid='pl-enable'>Enable</span></PlEnable>
    <PlActionSelector data-testid='pl-action-selector-wrapper'><Dropdown testid='pl-action-selector'>Edit</Dropdown></PlActionSelector>

    {/* WebhookList */}
    <WhHeader data-testid='wh-header-wrapper'><h1 data-testid='wh-header'>Webhooks</h1></WhHeader>
    <WhTable data-testid='wh-table'><CellRow thTestid='wh-th' tdTestid='wh-td' /></WhTable>
  </div>
)
