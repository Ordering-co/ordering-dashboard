import { APP_ORIGIN, expect, installAppNetworkBoundary, installSyntheticSession, test } from './fixtures'

const path = '/marketing/campaign'
const campaign = {
  id: 901,
  name: 'Synthetic email campaign',
  contact_type: 'email',
  audience_type: 'dynamic',
  enabled: true,
  scheduled_at: null,
  end_at: null,
  conditions: [{ id: 9010, type: 'orders_count', condition: '>', value: 4 }],
  contact_data: { title: 'Email subject', body: '<p>Email body</p>' }
}
const api = '/fixture-api/v1/en/brand-fixture/marketing_campaigns'
const conditionPath = `${api}/${campaign.id}/conditions/${campaign.conditions[0].id}`
const pagination = { current_page: 1, page_size: 10, total_pages: 1, total: 1 }

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`Amount of orders rejects a pasted fraction and saves the corrected integer at ${viewport.width}px`, async ({ context, page }) => {
    const network = await installAppNetworkBoundary(context, { paths: [path] })
    await installSyntheticSession(context, { authenticated: true })

    const writes = []
    await context.route(url => url.origin === APP_ORIGIN && url.pathname.startsWith(api), async route => {
      const request = route.request()
      const { pathname } = new URL(request.url())
      const method = request.method()
      if (method === 'GET' && pathname === api) {
        await route.fulfill({ json: { error: false, result: [campaign], pagination } })
      } else if (method === 'GET' && pathname === `${api}/${campaign.id}`) {
        await route.fulfill({ json: { error: false, result: campaign } })
      } else if (method === 'POST' && pathname === `${api}/audience`) {
        await route.fulfill({ json: { error: false, result: [], pagination } })
      } else if (method === 'PUT' && pathname === conditionPath) {
        const body = request.postDataJSON()
        writes.push(body)
        await route.fulfill({ json: { error: false, result: body } })
      } else {
        await route.fallback()
      }
    })

    const pageErrors = []
    page.on('pageerror', error => pageErrors.push(error.message))
    await page.setViewportSize(viewport)
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    const opener = viewport.width === 390
      ? page.getByRole('listitem').filter({ hasText: campaign.name })
      : page.getByRole('rowheader', { name: campaign.name })
    await opener.click()
    await page.getByText('Amount of orders options', { exact: true }).click()

    const dialog = page.getByRole('dialog', { name: 'Amount of orders options' })
    const value = dialog.getByRole('textbox', { name: 'Value' })
    const done = dialog.getByRole('button', { name: 'Done', exact: true })
    await expect(value).toHaveValue('4')
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: APP_ORIGIN })
    await page.evaluate(() => navigator.clipboard.writeText('2.9'))
    await value.selectText()
    await value.press('ControlOrMeta+v')
    await expect(value).toHaveValue('2.9')
    await done.click()

    await expect(dialog).toBeVisible()
    await expect(value).toHaveValue('2.9')
    await expect(value).toHaveAccessibleDescription('Invalid integer')
    await expect(value).toHaveAttribute('aria-invalid', 'true')
    expect(writes).toEqual([])
    expect(await dialog.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1)

    const saved = page.waitForResponse(response => {
      const url = new URL(response.url())
      return url.origin === APP_ORIGIN && url.pathname === conditionPath && response.request().method() === 'PUT'
    })
    await value.fill('2')
    await done.click()
    expect((await saved).ok()).toBe(true)
    await expect(dialog).toBeHidden()
    expect(writes).toEqual([{ id: 9010, type: 'orders_count', condition: '>', value: 2 }])
    expect(network.blockedWrites).toEqual([])
    expect(pageErrors).toEqual([])
  })
}
