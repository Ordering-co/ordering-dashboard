import { expect, fixtureUrl, test } from './fixtures'

const setRoleSizes = (surface, sizes) => surface.evaluate((scope, values) => {
  for (const [role, value] of Object.entries(values)) scope.style.setProperty(`--od-x-type-${role}-size`, value)
}, sizes)
const restoreRoleSizes = (surface, roles) => surface.evaluate((scope, values) => {
  for (const role of values) scope.style.removeProperty(`--od-x-type-${role}-size`)
}, roles)
const logTime = surface => surface.getByText('2026-09-15 15:30:42', { exact: true })

for (const mode of ['light', 'dark']) {
  test(`Delivery-1 families use governed ${mode} states and separated actions`, async ({ page }, testInfo) => {
    await page.goto(fixtureUrl(`surface=delivery-1-styles&mode=${mode}`))
    const surface = page.getByTestId('delivery-1-styles')

    // redesign W1-8: the store status title and table moved to P/PageHeader and P/DataTable (gallery and their own specs)
    // redesign driver-store-status (decision 1): its KPI cards became P/Metric (gallery and its own tests)
    await expect(logTime(surface)).toHaveCSS('font-size', '13px')
    await expect(logTime(surface)).toHaveCSS('direction', 'ltr')
    expect(await logTime(surface).evaluate(node => getComputedStyle(node).fontFamily)).toContain('JetBrains Mono')

    await page.screenshot({ path: testInfo.outputPath(`delivery-1-${mode}.png`), fullPage: true })
  })
}

test('Delivery-1 central roles propagate through all representative families and restore', async ({ page }, testInfo) => {
  await page.goto(fixtureUrl('surface=delivery-1-styles&mode=light'))
  const surface = page.getByTestId('delivery-1-styles')
  const checks = [
    // the advanced logs table and Product empty state use the body role.
    // The timestamp uses the UI role with the Product mono font.
    [surface.getByRole('listitem').filter({ hasText: 'Availability changed' }), '19px'],
    [logTime(surface), '18px'],
    [surface.getByText('No data', { exact: true }), '19px']
  ]

  await setRoleSizes(surface, { body: '19px', ui: '18px' })
  for (const [locator, size] of checks) await expect(locator).toHaveCSS('font-size', size)
  await page.screenshot({ path: testInfo.outputPath('delivery-1-propagated.png'), fullPage: true })

  await restoreRoleSizes(surface, ['body', 'ui'])
  await expect(logTime(surface)).toHaveCSS('font-size', '13px')
})

test.describe('Delivery-1 at 320px RTL coarse pointer and reduced motion', () => {
  test.use({ viewport: { width: 320, height: 760 }, hasTouch: true, isMobile: true })

  test('keeps forms and long values reachable while wide tables scroll internally', async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(fixtureUrl('surface=delivery-1-styles&mode=dark&rtl=true&locale=ar'))
    const surface = page.getByTestId('delivery-1-styles')

    const documentWidth = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(documentWidth).toBeLessThanOrEqual(page.viewportSize().width)

    const groups = surface.getByTestId('groups-family')
    const groupGeometry = await groups.evaluate(node => ({ clientWidth: node.clientWidth, scrollWidth: node.scrollWidth }))
    expect(groupGeometry.scrollWidth).toBeLessThanOrEqual(groupGeometry.clientWidth + 1)
    // Product SelectableList uses the whole labelled checkbox row as the hit target.
    const group = groups.getByRole('checkbox', { name: 'Weekend delivery group' })
    await expect(group).toBeChecked()
    const rowBox = await group.boundingBox()
    expect(rowBox.width).toBeGreaterThanOrEqual(44)
    expect(rowBox.height).toBeGreaterThanOrEqual(44)
    await group.click()
    await expect(group).not.toBeChecked()

    const scroll = surface.getByTestId('logs-family').getByRole('region')
    const logGeometry = await scroll.evaluate(node => ({ clientWidth: node.clientWidth, scrollWidth: node.scrollWidth }))
    expect(logGeometry.scrollWidth).toBeGreaterThan(logGeometry.clientWidth)
    // Product bulk actions preserve a 44px hit area around their 32px visible boxes.
    for (const button of await groups.getByRole('button').all()) {
      const reaches = await button.evaluate(element => {
        const { x, y, width, height } = element.getBoundingClientRect()
        const cx = x + width / 2
        const cy = y + height / 2
        return [[cx - 21, cy], [cx + 21, cy], [cx, cy - 21], [cx, cy + 21]]
          .every(([left, top]) => element.contains(document.elementFromPoint(left, top)))
      })
      expect(reaches, await button.textContent()).toBe(true)
    }
    await page.screenshot({ path: testInfo.outputPath('delivery-1-dark-rtl-320.png'), fullPage: true })
  })
})
