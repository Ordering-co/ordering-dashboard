import React from 'react'
// the migrated rows size their text with --od-x-type-* tokens, which the app loads with candidates.css.
import '../../../src/brand/candidates.css'

import {
  InsertLinkContainer as IvContainer,
  WrapperInput as IvWrapperInput
} from '../../../src/@/components-dashboard/src/ui/src/components/Settings/InsertVideo/styles'
import {
  SiteItem as McSiteItem,
  SitesListContainer as McSitesList
} from '../../../src/@/components-dashboard/src/ui/src/components/Settings/MultiCountrySettings/styles'
import {
  HeaderLeft as PlHeaderLeft
} from '../../../src/@/components-dashboard/src/ui/src/components/Settings/PlaceListing/styles'
import {
  Header as ZdHeader
} from '../../../src/@/components-dashboard/src/ui/src/components/Settings/ZoneDropdownDetails/styles'

// Batch fixture for a3-settings-places. Mounts the migrated STYLES, not the
// controllers, for the same reason as a1 and a2.
export const SettingsA3StylesFixture = () => (
  <div data-testid='settings-a3-styles' style={{ padding: 24, display: 'grid', gap: 12 }}>

    <IvContainer data-testid='iv-container-wrapper'><h1 data-testid='iv-container'>Insert video</h1></IvContainer>
    <IvWrapperInput data-testid='iv-input-wrapper'><label data-testid='iv-input-label'>Video URL</label></IvWrapperInput>

    <McSitesList data-testid='mc-sites-wrapper'><h1 data-testid='mc-sites'>Multi country settings</h1></McSitesList>
    <McSiteItem data-testid='mc-site-item'>
      <span data-testid='mc-site-name'>Spain</span>
      <svg data-testid='mc-site-chevron' viewBox='0 0 16 16' width='1em' height='1em'><circle cx='8' cy='8' r='7' /></svg>
    </McSiteItem>
    {/*
      The loading placeholder, mounted disabled exactly as the product mounts it.
      Converting SiteItem at its base reached this usage too, and without the
      `disabled` it would sit in the tab order as an empty control while the list
      loads. The spec measures that rather than trusting the markup.
    */}
    <McSiteItem data-testid='mc-site-item-loading' disabled>
      <span data-testid='mc-site-loading-name'>&nbsp;</span>
    </McSiteItem>

    <PlHeaderLeft data-testid='pl-header-wrapper'><h1 data-testid='pl-header'>Countries/Cities</h1></PlHeaderLeft>
    <ZdHeader data-testid='zd-header-wrapper'><h1 data-testid='zd-header'>Zone</h1></ZdHeader>
  </div>
)
