import { expect, test } from './fixtures'

// Generated from scripts/brand-system/l4-c2-product-extras-suboptions-typography-rules.json.
// ProductExtras lost ExtraOptionEditContainer and FormControl, ProductExtraOptions and
// ProductExtraSuboption lost ActionSelectorWrapper; their rows and glyphs went with them
// (ROLE_SIZES 37 -> 33, GLYPH_PRESERVATIONS 14 -> 12).
// (2): the option details header has no h1, its action menu is the Product Menu, the option, extra and suboption labels are
// Product field and checkbox labels, and every glyph is a Shared/Icon sized by inline-size and block-size (no literal font-size left), so
// peod-header-h1, the dropdown item, the peof and pes labels and the whole glyph and ternary-icon test left (ROLE_SIZES 33 -> 28).
const batchUrl = (query = '') => `/scripts/brand-system/harness/stores-c2.html?${query}`
const ROLES = ['title', 'section-title', 'content', 'secondary', 'control', 'control-value', 'identifier']
const PROBE = { title: '28px', 'section-title': '25px', content: '19px', secondary: '16px', control: '17px', 'control-value': '18px', identifier: '21px' }

const TITLE = [
  'pex-header-h1',
  'peo-header-input',
  'pemf-metatitle-root',
  'peomf-metatitle-root',
  'pesmf-metatitle-root']
const SECTION = [
  'peod-modifieroptionscontainer-h2'
]
const CONTENT = [
  'pemf-metacontainer-meta-type',
  'pemf-roundborder-root',
  'peomf-metacontainer-meta-type',
  'peomf-roundborder-root',
  'pesmf-metacontainer-meta-type',
  'pesmf-roundborder-root',
  'pex-optionnamewrapper-span-name',
  'pex-details-root',
  'peof-selectboxgroup-p',
  'peo-optionnamecontainer-root-14',
  'peo-minimumpurchase-root-14',
  'peo-maxpurchase-root-14'
]
const SECONDARY = [
  'peo-optionnamecontainer-root-12',
  'peo-minimumpurchase-root-12',
  'peo-maxpurchase-root-12'
]
const CONTROL = [
  'peod-inputwrapper-label',
  'peof-enablewrapper-span',
  'pes-enablewrapper-span'
]
const CONTROL_VALUE = [
  'pemf-metaaddcontainer-input',
  'peomf-metaaddcontainer-input',
  'pesmf-metaaddcontainer-input',
  'peo-addoptionform-input'
]

const ROLE_SIZES = [
  ...TITLE.map(t => [t, '22px']),
  ...SECTION.map(t => [t, '18px']),
  ...CONTENT.map(t => [t, '14px']),
  ...SECONDARY.map(t => [t, '12px']),
  ...CONTROL.map(t => [t, '13px']),
  ...CONTROL_VALUE.map(t => [t, '14px'])
]
const PROBED = new Map([
  ...TITLE.map(t => [t, PROBE.title]),
  ...SECTION.map(t => [t, PROBE['section-title']]),
  ...CONTENT.map(t => [t, PROBE.content]),
  ...SECONDARY.map(t => [t, PROBE.secondary]),
  ...CONTROL.map(t => [t, PROBE.control]),
  ...CONTROL_VALUE.map(t => [t, PROBE['control-value']])
])

const setRoleSizes = (page, sizes) => page.evaluate(values => {
  for (const [role, value] of Object.entries(values)) document.documentElement.style.setProperty(`--od-type-${role}-size`, value)
}, sizes)
const restoreRoleSizes = (page, roles) => page.evaluate(values => {
  for (const role of values) document.documentElement.style.removeProperty(`--od-type-${role}-size`)
}, roles)

for (const mode of ['light', 'dark']) {
  test(`stores-c2 keeps governed typography in ${mode}`, async ({ page }, testInfo) => {
    await page.goto(batchUrl(`mode=${mode}`))
    const surface = page.getByTestId('stores-c2-styles')
    expect(ROLE_SIZES.length, 'every migrated site must be asserted').toBe(28)
    for (const [testid, size] of ROLE_SIZES) {
      await expect(surface.getByTestId(testid).first(), testid).toHaveCSS('font-size', size)
    }
    await page.screenshot({ path: testInfo.outputPath(`stores-c2-${mode}.png`), fullPage: true })
  })
}

test('central roles drive the real stores-c2 styles and restore', async ({ page }, testInfo) => {
  await page.goto(batchUrl('mode=light'))
  const surface = page.getByTestId('stores-c2-styles')
  expect(PROBED.size).toBe(ROLE_SIZES.length)
  await setRoleSizes(page, PROBE)
  for (const [testid, size] of PROBED) {
    await expect(surface.getByTestId(testid).first(), testid).toHaveCSS('font-size', size)
  }
  await page.screenshot({ path: testInfo.outputPath('stores-c2-propagated.png'), fullPage: true })
  await restoreRoleSizes(page, ROLES)
  for (const [testid, size] of ROLE_SIZES) {
    await expect(surface.getByTestId(testid).first(), testid).toHaveCSS('font-size', size)
  }
})

test.describe('stores-c2 at 320px RTL', () => {
  test.use({ viewport: { width: 320, height: 760 }, hasTouch: true, isMobile: true })

  test('does not overflow', async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(batchUrl('mode=dark&rtl=true&locale=ar'))
    const geometry = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }))
    expect(geometry.document).toBeLessThanOrEqual(geometry.viewport)
    await page.screenshot({ path: testInfo.outputPath('stores-c2-dark-rtl-320.png'), fullPage: true })
  })
})
