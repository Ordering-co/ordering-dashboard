import React from 'react'

import {
  Header as DetHeader,
  Tab as DetTab,
  WrapperActionSelector as DetWrapperActionSelector
} from '../../../src/@/components-dashboard/src/ui/src/components/Marketing/EnterprisePromotionDetails/styles'
import {
  DateRangeWrapper as GenDateRangeWrapper,
  InputWrapper as GenInputWrapper,
  LabelWrapper as GenLabelWrapper,
  OrderPriorityContainer as GenOrderPriorityContainer,
  StackableContainer as GenStackableContainer,
  UploadImageIcon as GenUploadImageIcon
} from '../../../src/@/components-dashboard/src/ui/src/components/Marketing/EnterprisePromotionGeneralDetails/styles'
import {
  DummyImageWrapper as ListDummyImageWrapper,
  EnableWrapper as ListEnableWrapper,
  PromotionListTable as ListPromotionListTable
} from '../../../src/@/components-dashboard/src/ui/src/components/Marketing/EnterprisePromotionList/styles'
import {
  HeaderTitleContainer as ListingHeaderTitleContainer,
  WorkspaceHeader as ListingWorkspaceHeader,
  WorkspaceTab as ListingWorkspaceTab
} from '../../../src/@/components-dashboard/src/ui/src/components/Marketing/EnterprisePromotionListing/styles'

// Presentation-only fixture: the real Marketing/EnterprisePromotion styled
// surfaces, no controller, SDK, account or network. These screens activate
// real promotions, so nothing is mounted from any row's index.js — only the
// styled-components exported by each row's styles.js.
export const MarketingA2StylesFixture = () => {
  return (
    <main data-testid='marketing-a2-styles' style={{ display: 'grid', gap: 24, maxWidth: 760, minWidth: 0, padding: 24 }}>
      <DetHeader data-testid='det-header-wrapper'>
        <div>
          <h1 data-testid='det-header'>Promotion details</h1>
        </div>
      </DetHeader>
      <DetTab as='button' type='button' aria-pressed='true' data-testid='det-tab'>General</DetTab>
      <DetWrapperActionSelector data-testid='det-wrapper-action-selector-wrapper'>
        <div>
          <div>
            <button type='button' className='dropdown-item' data-testid='det-wrapper-action-selector'>Duplicate</button>
          </div>
        </div>
      </DetWrapperActionSelector>

      <GenUploadImageIcon data-testid='gen-upload-image-icon-wrapper'>
        <span data-testid='gen-upload-image-icon'>Upload image</span>
      </GenUploadImageIcon>
      <GenInputWrapper data-testid='gen-input-wrapper'>
        <label htmlFor='fixture-marketing-a2-gen-input' data-testid='gen-input'>Promotion name</label>
        <input id='fixture-marketing-a2-gen-input' />
      </GenInputWrapper>
      <GenDateRangeWrapper data-testid='gen-date-range-wrapper'>
        <label data-testid='gen-date-range'>Date range</label>
      </GenDateRangeWrapper>
      <GenLabelWrapper data-testid='gen-label-wrapper'>
        <label data-testid='gen-label'>Order priority</label>
      </GenLabelWrapper>
      <GenOrderPriorityContainer data-testid='gen-order-priority-wrapper'>
        <label data-testid='gen-order-priority'>Order priority</label>
        <div className='select'>
          <div data-testid='gen-order-priority-controlvalue'>1</div>
        </div>
      </GenOrderPriorityContainer>
      <GenStackableContainer data-testid='gen-stackable-wrapper'>
        <span data-testid='gen-stackable'>Stackable</span>
      </GenStackableContainer>

      <ListPromotionListTable data-testid='list-promotion-list-table-wrapper'>
        <thead>
          <tr>
            <th data-testid='list-promotion-list-table'>Name</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td data-testid='list-promotion-list-table-content'>Summer promo</td>
          </tr>
        </tbody>
      </ListPromotionListTable>
      <ListEnableWrapper data-testid='list-enable-wrapper'>
        <span data-testid='list-enable'>Enabled</span>
      </ListEnableWrapper>

      <ListingWorkspaceHeader data-testid='listing-workspace-header-wrapper'>
        <h1 data-testid='listing-workspace-header'>Promotions</h1>
      </ListingWorkspaceHeader>
      <ListingWorkspaceTab type='button' data-testid='listing-workspace-tab'>Active</ListingWorkspaceTab>
      <ListingHeaderTitleContainer data-testid='listing-header-title-wrapper'>
        <h1 data-testid='listing-header-title'>Enterprise promotions</h1>
      </ListingHeaderTitleContainer>

      {/*
        The declared icon-glyph preservations. These must NOT move when a role
        moves: the coordinator's sixth preservation (EnterprisePromotionListing
        WorkspaceTab `font: inherit`) is a button-reset shorthand with no size
        of its own to observe and is deliberately not mounted here.
      */}
      <section data-testid='a2-preservations'>
        <DetWrapperActionSelector data-testid='det-action-icon-wrapper'>
          <button type='button' aria-label='Promotion actions'>
            <svg data-testid='det-action-icon' />
          </button>
        </DetWrapperActionSelector>
        <GenUploadImageIcon data-testid='gen-upload-icon-wrapper'>
          <svg data-testid='gen-upload-icon' />
        </GenUploadImageIcon>
        <ListDummyImageWrapper data-testid='list-dummy-image-wrapper'>
          <svg data-testid='list-dummy-image-icon' />
        </ListDummyImageWrapper>
      </section>
    </main>
  )
}
