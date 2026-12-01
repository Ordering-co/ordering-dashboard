import { expect, test } from './fixtures'

// The batch keeps its own harness entry so the shared compact registry in
// scripts/brand-system/harness/main.jsx is never edited by a parallel session.
const batchUrl = (query = '') => `/scripts/brand-system/harness/marketing-a2.html?${query}`

const ROLES = ['title', 'section-title', 'content', 'secondary', 'control', 'control-value', 'identifier']

// Reviewed role assignment for a2-enterprise-promotions, for the styled surfaces that still
// exist (Details, GeneralDetails, List, Listing). The other EnterprisePromotion* styles.js
// were retired when their screens moved to Product pieces, which have their own coverage.
const ROLE_SIZES = [
  ['det-header', '22px'],
  ['det-tab', '13px'],
  ['det-wrapper-action-selector', '13px'],
  ['gen-upload-image-icon', '12px'],
  ['gen-input', '13px'],
  ['gen-date-range', '13px'],
  ['gen-label', '13px'],
  ['gen-order-priority', '13px'],
  ['gen-order-priority-controlvalue', '14px'],
  ['gen-stackable', '13px'],
  ['list-promotion-list-table', '12px'],
  ['list-promotion-list-table-content', '14px'],
  ['list-enable', '13px'],
  ['listing-workspace-header', '22px'],
  ['listing-workspace-tab', '13px'],
  ['listing-header-title', '22px']
]

// Three icon-glyph preservations of the batch (two more went with the retired Conditions
// styles). None sizes readable text, so no role may reach them. The Listing WorkspaceTab
// `font: inherit` is a reset that declares no size of its own and has nothing observable
// to assert, which is said here rather than quietly omitted.
const PRESERVATIONS = [
  ['det-action-icon', '20px'],
  ['gen-upload-icon', '25px'],
  ['list-dummy-image-icon', '18px']
]

const setRoleSizes = (page, sizes) => page.evaluate(values => {
  for (const [role, value] of Object.entries(values)) document.documentElement.style.setProperty(`--od-type-${role}-size`, value)
}, sizes)
const restoreRoleSizes = (page, roles) => page.evaluate(values => {
  for (const role of values) document.documentElement.style.removeProperty(`--od-type-${role}-size`)
}, roles)

const PROBE = { title: '28px', 'section-title': '25px', content: '19px', secondary: '16px', control: '17px', 'control-value': '18px', identifier: '18px' }

for (const mode of ['light', 'dark']) {
  test(`marketing-a2 keeps governed typography and native controls in ${mode}`, async ({ page }, testInfo) => {
    await page.goto(batchUrl(`mode=${mode}`))
    const surface = page.getByTestId('marketing-a2-styles')

    for (const [testid, size] of ROLE_SIZES) {
      await expect(surface.getByTestId(testid), testid).toHaveCSS('font-size', size)
    }

    // The tab strip is a native button carrying its own selected state.
    const tab = surface.getByTestId('det-tab')
    await expect(tab).toHaveAttribute('type', 'button')
    await expect(tab).toHaveJSProperty('tagName', 'BUTTON')
    await expect(tab).toHaveAttribute('aria-pressed', 'true')

    // The workspace tab was already a styled.button before this layer.
    await expect(surface.getByTestId('listing-workspace-tab')).toHaveAttribute('type', 'button')
    await expect(surface.getByTestId('listing-workspace-tab')).toHaveJSProperty('tagName', 'BUTTON')
    // Keyboard focus, not a pointer, must paint the governed 2px focus ring.
    await tab.focus()
    await expect(tab).toBeFocused()
    await expect(tab).toHaveCSS('outline-width', '2px')
    await expect(tab).toHaveCSS('outline-style', 'solid')

    await page.screenshot({ path: testInfo.outputPath(`marketing-a2-${mode}.png`), fullPage: true })
  })
}

test('the declared glyph preservations keep their literal size when every role moves', async ({ page }) => {
  await page.goto(batchUrl('mode=light'))
  const surface = page.getByTestId('marketing-a2-styles')
  for (const [testid, size] of PRESERVATIONS) {
    await expect(surface.getByTestId(testid), testid).toHaveCSS('font-size', size)
  }

  await setRoleSizes(page, PROBE)
  for (const [testid, size] of PRESERVATIONS) {
    await expect(surface.getByTestId(testid), testid).toHaveCSS('font-size', size)
  }
  await restoreRoleSizes(page, ROLES)

  for (const [testid, size] of PRESERVATIONS) {
    await expect(surface.getByTestId(testid), testid).toHaveCSS('font-size', size)
  }
})

test('central roles drive the real marketing-a2 styles and restore', async ({ page }) => {
  await page.goto(batchUrl('mode=light'))
  const surface = page.getByTestId('marketing-a2-styles')

  // content and control-value both resolve to 14px today, so a 14px site cannot
  // be attributed to one of them by size alone; those are skipped here rather
  // than asserted on a guess, and are covered by ROLE_SIZES and the ruleset.
  const expected = { '22px': '28px', '18px': '25px', '14px': null, '12px': '16px', '13px': '17px' }

  await setRoleSizes(page, PROBE)
  for (const [testid, size] of ROLE_SIZES) {
    const moved = expected[size]
    if (!moved) continue
    await expect(surface.getByTestId(testid), `${testid} moves with its role`).toHaveCSS('font-size', moved)
  }

  await restoreRoleSizes(page, ROLES)
  for (const [testid, size] of ROLE_SIZES) {
    await expect(surface.getByTestId(testid), `${testid} restores`).toHaveCSS('font-size', size)
  }
})
