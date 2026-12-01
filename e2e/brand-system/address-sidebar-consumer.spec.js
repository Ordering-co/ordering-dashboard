import { test, expect, fixtureUrl } from './fixtures'
import { expectTouchTarget } from '../touch-target'

// the address-fields details open in the Product Sheet (role dialog), not in the legacy SideBar. The Sheet is modal:
// the page behind is inert, and Escape, the close button and a click on the scrim close it. The legacy exclusion containers
// (`sidebarSettingContainer`) went with the SideBar.
const readState = async page => JSON.parse(await page.getByTestId('address-sidebar-state').textContent())
const readLocation = async page => JSON.parse(await page.getByTestId('address-location').textContent())
const sheet = page => page.getByRole('dialog', { name: 'Settings' })
const siteParam = async page => new URLSearchParams((await readLocation(page)).search).get('site')

test('AddressFieldsSetting preserves selection, field callbacks and outside dismissal', async ({ page }) => {
  await page.goto(fixtureUrl('surface=address-sidebar-consumer&mode=light'))
  const scope = page.getByTestId('address-sidebar-consumer')

  await scope.getByText('Marketplace App', { exact: true }).click()
  await expect(sheet(page)).toBeVisible()
  await expect(sheet(page)).toHaveCSS('width', '440px')
  await expect.poll(() => readState(page)).toMatchObject({ moveDistance: 500, selectedSiteId: 1 })
  expect(await siteParam(page)).toBe('1')

  // The sheet is modal, so another site is reached by closing it first.
  await sheet(page).getByRole('button', { name: 'Close', exact: true }).click()
  await expect(sheet(page)).not.toBeVisible()
  await expect.poll(() => readState(page)).toMatchObject({ moveDistance: 0, selectedSiteId: null })
  await scope.getByText('Dashboard', { exact: true }).click()
  await expect(sheet(page)).toBeVisible()
  await expect.poll(() => readState(page)).toMatchObject({ moveDistance: 500, selectedSiteId: 2 })
  expect(await siteParam(page)).toBe('2')
  await page.keyboard.press('Escape')
  await expect(sheet(page)).not.toBeVisible()

  await scope.getByText('Marketplace App', { exact: true }).click()
  const requiredSwitch = sheet(page).getByRole('switch', { name: 'Required: Address', exact: true })
  const statusSwitch = sheet(page).getByRole('switch', { name: 'Status: Address', exact: true })
  await expect(requiredSwitch).toBeChecked()
  await requiredSwitch.click()
  await expect(requiredSwitch).not.toBeChecked()
  await expect.poll(async () => (await readState(page)).fieldEvents).toEqual([
    { changes: { required: false }, fieldId: 201, siteId: 1 }
  ])

  await statusSwitch.click()
  await expect.poll(async () => (await readState(page)).fieldEvents).toEqual([
    { changes: { required: false }, fieldId: 201, siteId: 1 },
    { changes: { enabled: false }, fieldId: 201, siteId: 1 }
  ])

  // A click on the scrim, outside the sheet, closes it and clears the selection and the site parameter.
  await page.locator('.odc-overlay-backdrop').click({ position: { x: 10, y: 10 } })
  await expect(sheet(page)).not.toBeVisible()
  await expect.poll(() => readState(page)).toMatchObject({ moveDistance: 0, selectedSiteId: null })
  expect(new URLSearchParams((await readLocation(page)).search).has('site')).toBe(false)
})

test.describe('AddressFieldsSetting sheet on mobile', () => {
  test.use({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true })

  test('keeps the real panel at viewport width without document overflow', async ({ page }, testInfo) => {
    await page.goto(fixtureUrl('surface=address-sidebar-consumer&mode=dark&rtl=true'))
    const scope = page.getByTestId('address-sidebar-consumer')
    await scope.getByText('Marketplace App', { exact: true }).click()
    await expect(sheet(page)).toBeVisible()
    await expect(sheet(page)).toHaveCSS('width', '390px')
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
    expect((await readState(page)).selectedSiteId).toBe(1)
    const close = sheet(page).getByRole('button', { name: 'Close', exact: true })
    // Product draws the close button at 32px and gives it the 44×44 touch area (W0-3d).
    await expectTouchTarget(close, { label: 'Close' })
    await page.screenshot({ path: testInfo.outputPath('address-fields-mobile.png') })
    await close.click()
    await expect(sheet(page)).not.toBeVisible()
    await expect.poll(() => readState(page)).toMatchObject({ moveDistance: 0, selectedSiteId: null })
    const geometry = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, viewport: innerWidth }))
    expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.viewport)
  })
})

test('C3 target: AddressFieldsSetting freshly mounted details responds to desktop Escape', async ({ page }) => {
  await page.goto(fixtureUrl('surface=address-sidebar-consumer&mode=light'))
  await page.getByText('Marketplace App', { exact: true }).click()
  await expect(sheet(page)).toHaveCSS('width', '440px')
  await page.keyboard.press('Escape')
  await expect(sheet(page)).not.toBeVisible()
  await expect.poll(() => readState(page)).toMatchObject({ moveDistance: 0, selectedSiteId: null })
})
