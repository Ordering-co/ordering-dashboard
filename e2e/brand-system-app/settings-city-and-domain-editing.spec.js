import { expect, installAppNetworkBoundary, installSyntheticSession, test } from './fixtures'

const API = '/fixture-api/v1/en/brand-fixture'
const places = '/settings?group=locations&category=places'
const developers = '/settings?group=developers&category=developers'
const series = (make) => Array.from({ length: 23 }, (_, index) => make(index + 1))
const cities = series(id => ({ id, country_id: 1, name: `City ${id}`, enabled: true }))
const countries = series(id => ({ id, name: `Country ${id}`, code: 'US', enabled: true, cities: id === 1 ? cities : [] }))
const zones = series(id => ({ id, name: `Zone ${id}`, enabled: true, city_id: 1 }))
const translations = series(id => ({ id, key: `FIXTURE_TRANSLATION_${id}`, text: `Translation ${id}`, value: `Translation ${id}` }))
const success = result => ({ json: { error: false, result } })

async function installSettingsRoutes (page, context, { beforeDelete } = {}) {
  await installSyntheticSession(context, { authenticated: true })
  await installAppNetworkBoundary(context, { paths: ['/settings'] })
  const deletes = []
  const createdKeys = []
  await page.route(url => url.pathname.startsWith(API), async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.slice(API.length)
    if (request.method() === 'DELETE' && path.startsWith('/countries/')) {
      deletes.push(path)
      await beforeDelete?.(path)
      return route.fulfill(success(null))
    }
    if (request.method() === 'POST' && path === '/users/999999/mcp_tokens') {
      createdKeys.push(request.postDataJSON())
      return route.fulfill(success({ token: 'synthetic-mcp-key' }))
    }
    if (request.method() !== 'GET') return route.fallback()
    switch (path) {
      case '/countries': return route.fulfill(success(countries))
      case '/dropdownoptions': return route.fulfill(success(zones))
      case '/translations':
        if (url.searchParams.get('version') === 'v2') return route.fulfill(success(translations))
        return route.fallback()
      case '/mcp/status':
        return route.fulfill(success({ enabled: true, scopes: ['read'], expires_in_days: { default: 7, max: 30 } }))
      case '/users':
      case '/webhooks':
      case '/users/999999/mcp_tokens': return route.fulfill(success([]))
      default: return route.fallback()
    }
  })
  await page.route(url => url.pathname === '/fixture-api/v1/system/plugins', route => route.fulfill(success([])))
  return { deletes, createdKeys }
}

async function jumpToPage (page, number) {
  const field = page.getByRole('navigation', { name: 'Pagination' }).getByLabel('Page', { exact: true })
  await field.fill(String(number))
  await field.press('Enter')
}

async function clickScrim (page, panel) {
  await expect(panel).toBeVisible()
  const { x } = await panel.boundingBox()
  if (x >= 20) await page.mouse.click(10, 100)
  else await page.locator('.odc-overlay-backdrop').dispatchEvent('click')
}

for (const width of [1440, 390]) {
  test.describe(`Settings at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } })

    test('unchecking the filtered city header leaves the hidden rows alone, and bulk delete sends only the selected city IDs', async ({ page, context }) => {
      const { deletes } = await installSettingsRoutes(page, context)
      await page.goto(places)
      await page.getByRole('checkbox', { name: 'Select Country 1', exact: true }).check()
      await page.getByRole('tab', { name: 'Cities' }).click()
      const table = page.getByRole('table', { name: 'Cities' })
      const search = page.getByRole('searchbox', { name: 'Search', exact: true })
      const selectPage = table.getByRole('checkbox', { name: /^Select all/ })
      await search.fill('City 9')
      await table.getByRole('checkbox', { name: 'Select City 9', exact: true }).check()
      await expect(selectPage).toBeChecked()
      await selectPage.uncheck()
      await expect(page.getByRole('button', { name: 'Delete', exact: true })).toBeDisabled()
      await expect(selectPage).toHaveAccessibleName('Select all on this page')
      expect(deletes).toEqual([])

      await search.clear()
      await table.getByRole('checkbox', { name: 'Select City 2', exact: true }).check()
      await jumpToPage(page, 3)
      await expect(table.getByRole('rowheader', { name: 'City 21', exact: true })).toBeVisible()
      await selectPage.check()
      await expect(table.getByRole('checkbox', { name: 'Select City 23' })).toBeChecked()
      await selectPage.uncheck()
      await table.getByRole('checkbox', { name: 'Select City 23' }).check()
      await page.getByRole('button', { name: 'Delete', exact: true }).click()
      await expect.poll(() => deletes).toEqual(['/countries/1/cities/2', '/countries/1/cities/23'])
      await expect(page.getByRole('button', { name: 'Delete', exact: true })).toBeDisabled()
      await page.getByRole('tab', { name: 'Countries' }).click()
      await expect(page.getByRole('checkbox', { name: 'Select Country 1', exact: true })).toBeChecked()
    })

    test('jumps directly to a distant page of countries, zones and translations', async ({ page, context }) => {
      await installSettingsRoutes(page, context)
      await page.goto(places)
      await expect(page.getByText('Country 1', { exact: true })).toBeVisible()
      await jumpToPage(page, 3)
      await expect(page.getByText('Country 21', { exact: true })).toBeVisible()

      await page.goto(`${places}&zone=9999`)
      await expect(page.getByText('Zone 1', { exact: true })).toBeVisible()
      await jumpToPage(page, 3)
      await expect(page.getByText('Zone 21', { exact: true })).toBeVisible()

      await page.goto('/settings?group=languages&category=language_manager')
      await expect(page.getByText('FIXTURE_TRANSLATION_1', { exact: true })).toBeVisible()
      await jumpToPage(page, 3)
      await expect(page.getByText('FIXTURE_TRANSLATION_21', { exact: true })).toBeVisible()
    })

    test('only the batch can delete a city while its first request is pending', async ({ page, context }) => {
      let release
      const waiting = new Promise(resolve => { release = resolve })
      const { deletes } = await installSettingsRoutes(page, context, {
        beforeDelete: path => path.endsWith('/2') ? waiting : undefined
      })
      try {
        await page.goto(places)
        await page.getByRole('tab', { name: 'Cities' }).click()
        await page.getByRole('checkbox', { name: 'Select City 2', exact: true }).check()
        await page.getByRole('checkbox', { name: 'Select City 3', exact: true }).check()
        await page.getByRole('button', { name: 'Delete', exact: true }).click()
        await expect.poll(() => deletes).toEqual(['/countries/1/cities/2'])
        await page.getByRole('button', { name: 'Actions for City 3', exact: true }).click()
        await expect(page.getByRole('menuitem', { name: 'Delete', exact: true })).toBeDisabled()
      } finally {
        release()
      }
      await expect.poll(() => deletes).toEqual(['/countries/1/cities/2', '/countries/1/cities/3'])
    })

    test('preserves the country draft on the scrim and still closes on Escape', async ({ page, context }) => {
      await installSettingsRoutes(page, context)
      await page.goto(places)
      await page.getByRole('button', { name: 'Add new country' }).click()
      const panel = page.getByRole('dialog', { name: 'Add new country' })
      const name = panel.getByRole('textbox', { name: 'Name' })
      await name.fill('Unsaved country')
      await panel.getByRole('textbox', { name: 'Code' }).fill('ZZ')
      await clickScrim(page, panel)
      await expect(name).toHaveValue('Unsaved country')
      await expect(panel.getByRole('textbox', { name: 'Code' })).toHaveValue('ZZ')
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()
    })

    for (const { title, action } of [
      { title: 'Plugins', action: 'Add plugin' },
      { title: 'Webhooks', action: 'Add webhook' }
    ]) {
      test(`preserves the ${title.toLowerCase()} draft on the scrim and still closes on Escape`, async ({ page, context }) => {
        await installSettingsRoutes(page, context)
        await page.goto(`${developers}&id=${title.toLowerCase()}`)
        const panel = page.getByRole('dialog', { name: title })
        await panel.getByRole('button', { name: action, exact: true }).click()
        const url = panel.getByRole('textbox', { name: /^url$/i })
        await url.fill('https://example.invalid/draft')
        await clickScrim(page, panel)
        await expect(url).toHaveValue('https://example.invalid/draft')
        await page.keyboard.press('Escape')
        await expect(panel).toBeHidden()
      })
    }

    test('rejects zero and more than the maximum MCP days without silently changing the value', async ({ page, context }) => {
      const { createdKeys } = await installSettingsRoutes(page, context)
      await page.goto(`${developers}&id=mcpTokens`)
      await page.getByRole('button', { name: 'Create key', exact: true }).last().click()
      const form = page.getByTestId('mcp-create-form')
      await form.getByRole('textbox', { name: 'Name' }).fill('Synthetic key')
      await form.getByRole('checkbox', { name: /I understand that the data/ }).check()
      await form.getByRole('radio', { name: 'Custom' }).check()
      const days = form.getByLabel('Days until the key expires')
      const create = form.getByRole('button', { name: 'Create', exact: true })
      for (const invalid of ['0', '31']) {
        await days.fill(invalid)
        await days.press('Tab')
        await expect(days).toHaveValue(invalid)
        await expect(form.getByText('Enter a whole number of days between 1 and 30.')).toBeVisible()
        await expect(create).toBeDisabled()
      }
      expect(createdKeys).toEqual([])
      await days.fill('15')
      await create.click()
      await expect(page.getByTestId('mcp-secret')).toBeVisible()
      expect(createdKeys.map(key => key.expires_in_days)).toEqual([15])
    })
  })
}
