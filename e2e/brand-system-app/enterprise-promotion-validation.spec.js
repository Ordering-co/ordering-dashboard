import { APP_ORIGIN, expect, installAppNetworkBoundary, installSyntheticSession, test } from './fixtures'

const PATH = '/marketing/promotions-enterprise'
const API = '/fixture-api/v1/en/brand-fixture'
const OFFER = {
  id: 901,
  name: 'Synthetic enterprise promotion',
  enabled: true,
  type: 2,
  coupon: 'SYNTHETIC',
  condition_type: 2,
  target: 1,
  rate_type: 2,
  minimum: 2,
  rate: 1,
  products: [{ id: 301, business_id: 15, pivot: { include: true, is_condition: true } }],
  categories: [{ id: 401, business_id: 14, pivot: { include: true, is_condition: true } }],
  businesses: [{ id: 14 }, { id: 15 }, { id: 16 }]
}
const STORES = [
  { id: 15, slug: 'eligible-store', name: 'Eligible store' },
  { id: 16, slug: 'second-store', name: 'Second store' }
]
const envelope = (result, pagination = {}) => ({
  error: false,
  result,
  pagination: { current_page: 1, page_size: 10, total_pages: 1, total: result.length, ...pagination }
})

async function openRules ({ context, page }, offer = OFFER) {
  await installAppNetworkBoundary(context, { scenario: 'populated' })
  await installSyntheticSession(context, { authenticated: true })
  const writes = []
  const zonePages = []
  await context.route(url => url.origin === APP_ORIGIN && url.pathname.startsWith(API + '/'), async route => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.slice(API.length)
    if (request.method() === 'POST' && path === '/offers/' + OFFER.id) {
      const body = request.postDataJSON()
      writes.push(body)
      return route.fulfill({ json: { error: false, result: { ...offer, ...body } } })
    }
    if (request.method() !== 'GET') return route.fallback()
    if (path === '/offers') return route.fulfill({ json: envelope([offer]) })
    if (path === '/backoffice/businesses') return route.fulfill({ json: envelope(STORES) })
    const store = STORES.find(({ slug }) => path === '/business/' + slug)
    if (store) {
      return route.fulfill({ json: { error: false, result: { ...store, categories: [{ id: store.id * 100, name: 'Category for ' + store.name, rank: 1 }] } } })
    }
    if (path === '/delivery_zones') {
      const current = Number(url.searchParams.get('page'))
      zonePages.push(current)
      return route.fulfill({
        json: envelope([{ id: current, name: 'Zone on page ' + current, minimum: 5, price: 3 }], {
          current_page: current,
          total_pages: 3,
          page_size: 108,
          total: 217,
          from: (current - 1) * 108 + 1,
          to: Math.min(current * 108, 217)
        })
      })
    }
    return route.fallback()
  })
  await page.goto(APP_ORIGIN + PATH + '?id=' + OFFER.id)
  await expect(page.getByRole('heading', { name: OFFER.name, exact: true })).toBeVisible()
  const rules = page.getByRole('button', { name: 'Rules', exact: true })
  if (await rules.isVisible()) {
    await rules.click()
  } else {
    await page.getByRole('button', { name: /General/ }).click()
    await page.getByText('Rules', { exact: true }).click()
  }
  await expect(page.getByRole('combobox', { name: 'Condition type' })).toBeVisible()
  return { writes, zonePages }
}

async function openConditions (page) {
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Conditions', exact: true })
  await expect(dialog).toBeVisible()
  return dialog
}

async function expectVisibleFocus (control) {
  await expect(control).toBeFocused()
  await expect(control).toHaveCSS('outline-style', 'solid')
  expect(await control.evaluate(node => parseFloat(getComputedStyle(node).outlineWidth))).toBeGreaterThan(0)
}

async function paste (context, page, input, value) {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: APP_ORIGIN })
  await page.evaluate(value => navigator.clipboard.writeText(value), value)
  await input.selectText()
  await input.press('ControlOrMeta+v')
}

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test.describe(`enterprise promotions at ${viewport.width}px`, () => {
    test.use({ viewport })

    test('rejects malformed numbers and fractional minimums and saves the exact valid values', async ({ context, page }) => {
      const { writes } = await openRules({ context, page })
      const minimum = page.getByRole('textbox', { name: 'Minimum products' })
      const rate = page.getByRole('textbox', { name: 'Free products' })
      const save = page.getByRole('button', { name: 'Save', exact: true })
      await paste(context, page, minimum, 'a3b')
      for (const [field, invalid] of [[minimum, 'a3b'], [minimum, '1e2'], [minimum, '1.5'], [rate, 'a3b'], [rate, '1e2']]) {
        if (field !== minimum || invalid !== 'a3b') await field.fill(invalid)
        await expect(field).toHaveValue(invalid)
        await save.click()
        const alert = page.getByRole('alertdialog')
        await expect(alert).toBeVisible()
        expect(writes).toHaveLength(0)
        await alert.getByRole('button', { name: 'Accept', exact: true }).click()
        await expect(alert).toBeHidden()
        await field.click()
        await field.fill(field === minimum ? '2' : '1')
      }
      await rate.fill('1e2')
      const conditions = await openConditions(page)
      await conditions.getByRole('button', { name: 'Save', exact: true }).click()
      const saveAlert = page.getByRole('alertdialog')
      await expect(saveAlert).toContainText(/rate.*number/i)
      expect(writes).toHaveLength(0)
      await saveAlert.getByRole('button', { name: 'OK', exact: true }).click()
      await expect(saveAlert).toBeHidden()
      await conditions.getByRole('button', { name: 'Close', exact: true }).click()
      await expect(conditions).toBeHidden()
      await minimum.click()
      await minimum.fill('3')
      await rate.fill('2.5')
      await save.click()
      await expect.poll(() => writes).toEqual([expect.objectContaining({ minimum: '3', rate: '2.5' })])
    })

    for (const removeMinimum of [false, true]) {
      test(`Conditions blocks a change to Products with ${removeMinimum ? 'a cleared' : 'an inherited fractional'} minimum`, async ({ context, page }) => {
        const { writes } = await openRules({ context, page }, { ...OFFER, condition_type: 1, minimum: removeMinimum ? '12' : '12.50' })
        if (removeMinimum) {
          const subtotalConditions = await openConditions(page)
          await subtotalConditions.getByRole('checkbox', { name: 'Minimum purchase', exact: true }).click()
          await subtotalConditions.getByRole('button', { name: 'Close', exact: true }).click()
          await expect(subtotalConditions).toBeHidden()
        }
        const type = page.getByRole('combobox', { name: 'Condition type' })
        await type.click()
        await page.getByRole('option', { name: 'Products', exact: true }).click()
        const minimum = page.getByRole('textbox', { name: 'Minimum products' })
        await expect(minimum).toHaveValue(removeMinimum ? '' : '12.50')
        const conditions = await openConditions(page)
        await conditions.getByRole('button', { name: 'Save', exact: true }).click()
        const alert = page.getByRole('alertdialog')
        await expect(alert).toContainText(removeMinimum ? /minimum amount.*required/i : 'Invalid integer')
        expect(writes).toEqual([])
        await alert.getByRole('button', { name: 'OK', exact: true }).click()
        await conditions.getByRole('button', { name: 'Close', exact: true }).click()
        await minimum.click()
        await minimum.fill('12')
        await page.getByRole('button', { name: 'Save', exact: true }).click()
        await expect.poll(() => writes).toEqual([expect.objectContaining({ condition_type: 2, minimum: '12' })])
      })
    }

    test('Categories specific falls back to an eligible store and allows switching', async ({ context, page }) => {
      await openRules({ context, page })
      const conditions = await openConditions(page)
      await conditions.getByRole('button', { name: /^Edit: Categor/ }).click()
      const picker = page.getByRole('dialog', { name: /Categor.*specific/i })
      const business = picker.getByRole('combobox', { name: /Select Business/i })
      await expect(business).toContainText('Eligible store')
      await expect(picker.getByText('Category for Eligible store').first()).toBeVisible()
      await business.click()
      await page.getByRole('option', { name: 'Second store' }).click()
      await expect(business).toContainText('Second store')
      await expect(picker.getByText('Category for Second store').first()).toBeVisible()
    })

    test('Delivery zones jumps directly to the API last page and preserves its range', async ({ context, page }) => {
      const { zonePages } = await openRules({ context, page })
      const conditions = await openConditions(page)
      await conditions.getByRole('button', { name: /^Edit: Delivery zone/i }).click()
      const dialog = page.getByRole('dialog', { name: /^Delivery zone/i })
      await expect(dialog.getByRole('checkbox', { name: 'Zone on page 1' })).toBeVisible()
      const pagination = dialog.getByRole('navigation', { name: 'Pagination' })
      const input = pagination.getByRole('textbox', { name: 'Page', exact: true })
      await expect(input).toBeVisible()
      await input.fill('99')
      await input.press('Enter')
      await expect(dialog.getByRole('checkbox', { name: 'Zone on page 3' })).toBeVisible()
      expect(zonePages).toEqual([1, 3])
      await expect(pagination).toContainText(/217.*217.*217/)
      await expect(pagination.getByRole('button', { name: 'Next page' })).toBeDisabled()
    })

    test('Rules exposes native radios and a visible keyboard focus ring', async ({ context, page }) => {
      await openRules({ context, page })
      const group = page.getByRole('radiogroup', { name: /going to be applied/i })
      const coupon = group.getByRole('radio', { name: 'Coupon' })
      const discount = group.getByRole('radio', { name: 'Discount' })
      await expect(group.getByRole('radio')).toHaveCount(2)
      for (const radio of [coupon, discount]) {
        await expect(radio).toHaveJSProperty('tagName', 'BUTTON')
        await expect(radio).toHaveAttribute('type', 'button')
        await expect(radio).not.toHaveAttribute('aria-pressed')
        await expect(radio.locator('.odc-radio-box')).toHaveAttribute('aria-hidden', 'true')
      }
      await expect(coupon).toBeChecked()
      await expect(discount).not.toBeChecked()
      await page.getByRole('textbox', { name: 'Free products' }).focus()
      await page.keyboard.press('Tab')
      await expectVisibleFocus(coupon)
    })

    test('Rules has one radio Tab stop and moves focus and selection with arrows', async ({ context, page }) => {
      await openRules({ context, page })
      const group = page.getByRole('radiogroup', { name: /going to be applied/i })
      const coupon = group.getByRole('radio', { name: 'Coupon' })
      const discount = group.getByRole('radio', { name: 'Discount' })
      await expect(coupon).toHaveAttribute('tabindex', '0')
      await expect(discount).toHaveAttribute('tabindex', '-1')
      await page.getByRole('textbox', { name: 'Free products' }).focus()
      await page.keyboard.press('Tab')
      await expect(coupon).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(page.getByRole('textbox', { name: 'Coupon code' })).toBeFocused()
      await page.keyboard.press('Shift+Tab')
      for (const [key, selected, unselected] of [['ArrowRight', discount, coupon], ['ArrowDown', coupon, discount]]) {
        await page.keyboard.press(key)
        await expectVisibleFocus(selected)
        await expect(selected).toBeChecked()
        await expect(selected).toHaveAttribute('tabindex', '0')
        await expect(unselected).not.toBeChecked()
        await expect(unselected).toHaveAttribute('tabindex', '-1')
      }
    })

    test('Conditions separates the keyboard edit and remove controls with visible focus', async ({ context, page }, testInfo) => {
      const { writes } = await openRules({ context, page })
      const dialog = await openConditions(page)
      const remove = dialog.getByRole('checkbox', { name: /Product.*specific/i })
      const edit = dialog.getByRole('button', { name: /^Edit: Product.*specific/i })
      const inactiveEdit = dialog.getByRole('button', { name: /^Edit: Schedule/i })
      const includeOptions = dialog.getByRole('button', { name: 'Include options' })
      for (const control of [remove, edit, inactiveEdit, includeOptions]) {
        await expect(control).toHaveJSProperty('tagName', 'BUTTON')
        await expect(control).toHaveAttribute('type', 'button')
      }
      await expect(remove).toBeChecked()
      await expect(edit.locator('svg')).toHaveAttribute('aria-hidden', 'true')
      const editRow = edit.locator('..')
      await expect(editRow).toHaveJSProperty('tagName', 'DIV')
      await expect(editRow).not.toHaveAttribute('role')
      await expect(inactiveEdit.locator('..').locator('.condition-checkbox')).toHaveAttribute('aria-hidden', 'true')
      await dialog.getByRole('button', { name: 'Close', exact: true }).focus()
      await page.keyboard.press('Tab')
      await expectVisibleFocus(remove)
      await page.keyboard.press('Tab')
      await expectVisibleFocus(edit)
      await page.screenshot({ path: testInfo.outputPath('conditions-keyboard-focus.png') })
      await page.keyboard.press('Enter')
      const editor = page.getByRole('dialog', { name: /Product.*specific/i })
      await expect(editor).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(editor).toBeHidden()
      await expect(remove).toBeChecked()

      await inactiveEdit.focus()
      await expectVisibleFocus(inactiveEdit)
      await remove.focus()
      await page.keyboard.press('Space')
      await expect(remove).toHaveCount(0)
      await expectVisibleFocus(edit)
      await expect(editor).toBeHidden()
      expect(writes).toHaveLength(0)
    })
  })
}
