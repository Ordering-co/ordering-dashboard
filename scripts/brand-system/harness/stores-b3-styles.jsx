import React from 'react'

import {
  InfoConatiner as BusinessDetailInfoContainer
} from '../../../src/@/components-dashboard/src/ui/src/components/Stores/BusinessDetail/styles'

// Presentation-only fixture: the real Stores (business detail / info tab)
// styled surfaces for batch b3-business-detail-info, no controller, SDK,
// account or network. Every interactive node here is mounted exactly as it
// exists in today's source: a styled `div`/`span` (or a native `<p>`/`<span>`)
// with `onClick` stays that element (never promoted to `<button>` and never
// given invented `type='button'`/`aria-pressed` attributes) — the coordinator
// converts these and aligns the fixture itself, per this batch's explicit
// instruction. `Stores/BusinessDetails/styles.js` (plural) declares no
// font-size and is out of this batch's mount list; `Stores/BusinessDetail`
// (singular, mounted below) is a distinct file.
//
// One source `styles.js` file is mounted below (BusinessDetail). BusinessInformation, BusinessEmail
//, BusinessInfoSettingList, BusinessLocation, BusinessImages and BusinessVideos
//, BusinessCategoryInfoSettingList, BusinessFrontLayout,
// BusinessWhiteLabel and BusinessCustomFields, BusinessPlace, BusinessPlaceGroup and
// BusinessPlaceGroupList moved to
// Product wrappers and plain CSS and have no styles.js (or no font-size declaration) left to mount. Ancestors that carry no font-size
// declaration of their own (`Container`, `FormInput`, `SocialItemWrapper`,
// …) are omitted: none of the declarations mounted
// here depend on them for the CSS to resolve, since each rule is scoped to
// its own styled-component's generated class.
//
// Real-nesting adaptations (checked against each source styles.js and its
// consuming index.js before mounting):
// - BusinessDetail/styles.js's `InfoConatiner` rule is a bare descendant `h1
//   { font-size: 20px }`: BusinessDetail/index.js renders the h1 as a direct
//   child (alongside `BusinessInfoSettingList` and the conditional tab
//   panels), mounted the same way.
export const StoresB3StylesFixture = () => {
  return (
    <main data-testid='stores-b3-styles' style={{ display: 'grid', gap: 24, maxWidth: 760, minWidth: 0, padding: 24 }}>

      <section data-testid='business-detail-group' aria-label='Business detail'>
        <BusinessDetailInfoContainer>
          <h1 data-testid='business-detail-info-heading'>Store details</h1>
        </BusinessDetailInfoContainer>
      </section>

    </main>
  )
}
