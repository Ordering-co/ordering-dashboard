import { expect, test } from './fixtures'

// The batch keeps its own harness entry so the shared compact registry in
// scripts/brand-system/harness/main.jsx is never edited by a parallel session.
const batchUrl = (query = '') => `/scripts/brand-system/harness/settings-a4.html?${query}`

const ROLES = ['title', 'section-title', 'content', 'secondary', 'control', 'control-value', 'identifier']

// Reviewed role assignment for a4-settings-integrations: the sites whose styled component still declares a size.
//
// In ruleset order, because verify-spec-tables pairs entry i with rule i. This
// table was GENERATED from that ruleset rather than typed, for the reason the
// batch record gives under `theSpecTableIsGeneratedNotTyped`: most of the
// connector files in this batch are near-copies of each other, and a table
// typed by hand across near-copies is how identical triples end up carrying
// different roles.
const ROLE_SIZES = [
  ['ak-header', '22px'], // title
  ['ak-th', '14px'], // content
  ['il-header', '22px'], // title
  ['il-category-h2', '18px'], // section-title
  ['il-item-title', '13px'], // control
  ['il-item-description', '12px'], // secondary
  ['il-tab', '13px'], // control
  ['pl-header', '22px'], // title
  ['pl-th', '12px'], // secondary
  ['pl-td', '14px'], // content
  ['pl-enable', '13px'], // control
  ['pl-action-selector', '13px'], // control
  ['wh-header', '22px'], // title
  ['wh-th', '14px'] // content
]

// these sites moved to the --od-x-type-* tokens, so they keep their size but no longer follow a role. They are
// measured at their size only; the ruleset entries went with the literals.
const TOKEN_SIZES = [
  ['bc-description', '14px'], // content
  ['bc-paragraph-p', '14px'], // content
  ['dl-description', '14px'], // content
  ['dd-description', '14px'], // content
  ['dd-paragraph-p', '14px'], // content
  ['ic-description', '14px'], // content
  ['ic-description-sub-header', '14px'], // content
  ['ic-description-menu-item', '14px'], // content
  ['lm-description', '14px'], // content
  ['lm-paragraph-p', '14px'] // content
]

// Two of these rules are ONE declaration under a multi-selector — `tr > th,
// td` in ApiKeysListTable, and `th, td` in WebhookListTable. The table
// above names the `th` of each, because one rule is one site and the table must
// pair with the ruleset one to one. The `td` half is measured here: it is the
// same declaration, so if it ever stops matching, the pair diverges.
const MULTI_SELECTOR_TWINS = [
  ['ak-th', 'ak-td'],
  ['wh-th', 'wh-td']
]

// The declared preservations of this batch, each with its literal size, all of
// them an icon glyph of IntegrationListing rather than readable text. The three
// preservations that can be observed, in ruleset order: the card icon's
// glyph, the chevron of the stacked row (a direct child of the container) and the
// compact icon's glyph. The values were MEASURED in the browser against the real
// styled components, not copied from the ruleset.
const PRESERVATIONS = [
  ['il-icon', '24px'],
  ['il-chevron', '18px'],
  ['il-icon-compact', '16px']
]

const setRoleSizes = (page, sizes) => page.evaluate(values => {
  for (const [role, size] of Object.entries(values)) {
    document.documentElement.style.setProperty(`--od-type-${role}-size`, size)
  }
}, sizes)
const restoreRoleSizes = (page, roles) => page.evaluate(values => {
  for (const role of values) document.documentElement.style.removeProperty(`--od-type-${role}-size`)
}, roles)

const PROBE = { title: '28px', 'section-title': '25px', content: '19px', secondary: '16px', control: '17px', 'control-value': '18px', identifier: '18px' }

for (const mode of ['light', 'dark']) {
  test(`settings-a4 keeps governed typography in ${mode}`, async ({ page }, testInfo) => {
    await page.goto(batchUrl(`mode=${mode}`))
    const surface = page.getByTestId('settings-a4-styles')
    for (const [testid, size] of ROLE_SIZES) {
      await expect(surface.getByTestId(testid), testid).toHaveCSS('font-size', size)
    }
    for (const [testid, size] of TOKEN_SIZES) {
      await expect(surface.getByTestId(testid), testid).toHaveCSS('font-size', size)
    }
    await page.screenshot({ path: testInfo.outputPath(`settings-a4-${mode}.png`), fullPage: true })
  })
}

test('both halves of every multi-selector rule move together', async ({ page }) => {
  await page.goto(batchUrl('mode=light'))
  const surface = page.getByTestId('settings-a4-styles')

  for (const [th, td] of MULTI_SELECTOR_TWINS) {
    const thSize = await surface.getByTestId(th).evaluate(node => getComputedStyle(node).fontSize)
    await expect(surface.getByTestId(td), `${td} shares the declaration of ${th}`).toHaveCSS('font-size', thSize)
  }

  await setRoleSizes(page, PROBE)
  for (const [th, td] of MULTI_SELECTOR_TWINS) {
    const thSize = await surface.getByTestId(th).evaluate(node => getComputedStyle(node).fontSize)
    await expect(surface.getByTestId(td), `${td} still shares it under probe`).toHaveCSS('font-size', thSize)
  }
  await restoreRoleSizes(page, ROLES)
})

test('the declared glyph preservations keep their literal size when every role moves', async ({ page }) => {
  await page.goto(batchUrl('mode=light'))
  const surface = page.getByTestId('settings-a4-styles')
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

test('central roles drive the real settings-a4 styles and restore', async ({ page }) => {
  await page.goto(batchUrl('mode=light'))
  const surface = page.getByTestId('settings-a4-styles')

  // Unlike a1 through a3, this batch skips nothing. It uses five roles —
  // title, section-title, content, secondary and control — and neither
  // control-value nor identifier appears in it, so no two roles collide on a
  // size here and every one of the sites can be attributed to its role by
  // moving that role alone.
  const expected = { '22px': '28px', '18px': '25px', '14px': '19px', '12px': '16px', '13px': '17px' }

  await setRoleSizes(page, PROBE)
  for (const [testid, size] of ROLE_SIZES) {
    await expect(surface.getByTestId(testid), `${testid} moves with its role`).toHaveCSS('font-size', expected[size])
  }
  await restoreRoleSizes(page, ROLES)
  for (const [testid, size] of ROLE_SIZES) {
    await expect(surface.getByTestId(testid), `${testid} restores`).toHaveCSS('font-size', size)
  }
})
