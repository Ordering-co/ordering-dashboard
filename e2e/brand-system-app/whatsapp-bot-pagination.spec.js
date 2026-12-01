import { expect, test } from '@playwright/test'

const routePath = '/connect/whatsapp-bots'
const bot = id => ({
  id,
  provider: 'whatsapp',
  provider_type: 'chat_bot',
  franchise_id: id === 101 ? 11 : null,
  enabled: true,
  provider_settings: { country_code: '1', phone_number: '5551234567' }
})
const brand = { id: 11, name: 'Pizza Hat', enabled: true, logo: null }
const language = { id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }
const user = { id: 999999, name: 'Synthetic', lastname: 'Operator', email: 'operator@example.invalid', level: 0, enabled: true }
const publicFiles = new Set(['/config.json', '/default-favicon.png', '/default-logo.png', '/env.js', '/favicon.ico', '/favicon.png', '/manifest.json'])
const isAppRead = path =>
  path === routePath || path === '/login' || path === '/stores/list' ||
  /^\/(src\/|node_modules\/|i18n\/|@vite\/|@id\/|@fs\/|brand\/ordering\/)/.test(path) ||
  path === '/@react-refresh' || publicFiles.has(path)

const list = (result, pagination = { current_page: 1, page_size: 10, total_pages: 1, total: result.length }) => ({
  error: false, result, pagination
})

async function openBots ({ context, page, baseURL }, { withoutTotal = false, withoutPageCount = false } = {}) {
  const origin = process.env.DASHBOARD_APP_FIXTURE_ORIGIN ?? baseURL
  const requestedPages = []
  const writes = []
  const unexpected = []

  await context.addInitScript(({ language, user }) => {
    const origin = window.location.origin
    window.__CONFIG__ = {
      project: 'brand-fixture',
      use_project_domain: false,
      use_project_subdomain: false,
      api: { url: origin + '/fixture-api', version: 'v1', language: 'en' },
      socket: { url: origin + '/fixture-socket' },
      billing_url: '',
      google_maps_key: '',
      google_tag_manager: '',
      posthog_api_key: '',
      posthog_analytics_enabled: false
    }
    localStorage.setItem('project', 'brand-fixture')
    localStorage.setItem('language', JSON.stringify(language))
    localStorage.setItem('token', 'synthetic-not-a-credential')
    localStorage.setItem('user', JSON.stringify(user))
  }, { language, user })

  await context.route('**/*', async route => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    const path = url.pathname
    if (url.origin === origin && path.startsWith('/fixture-api/')) {
      if (method === 'PUT' && path.endsWith('/ai/agents/101')) {
        const body = request.postDataJSON()
        writes.push(body)
        return route.fulfill({ json: { error: false, result: { ...bot(101), ...body } } })
      }
      if (method === 'GET') {
        if (path.endsWith('/ai/agents')) {
          const current = Number(url.searchParams.get('page'))
          requestedPages.push(current)
          const result = withoutTotal || withoutPageCount
            ? current === 1 ? Array.from({ length: 10 }, (_, index) => bot(101 + index)) : [bot(111)]
            : [bot(101)]
          return route.fulfill({
            json: withoutTotal || withoutPageCount
              ? list(result, {
                current_page: current,
                page_size: 10,
                ...(withoutTotal ? { total_pages: 2 } : { total: 11 })
              })
              : list(result)
          })
        }
        if (path.endsWith('/ai/agents/101')) return route.fulfill({ json: { error: false, result: bot(101) } })
        if (path.endsWith('/franchises')) return route.fulfill({ json: list([brand]) })
        if (path.endsWith('/business') && url.searchParams.get('params') === 'id') {
          return route.fulfill({ json: list([{ id: 1 }]) })
        }
        return route.fulfill({ json: list([]) })
      }
    }
    if (url.origin === origin && method === 'GET' && isAppRead(path)) return route.continue()
    if (url.origin === origin || method !== 'GET') unexpected.push(method + ' ' + url.origin + path)
    await route.abort('blockedbyclient')
  })
  await context.routeWebSocket(/.*/, socket => socket.close())
  await page.goto(new URL(routePath, origin).href, { waitUntil: 'domcontentloaded' })
  return { requestedPages, writes, unexpected }
}

for (const width of [1440, 390]) {
  const mobile = width === 390
  test.describe(width + ' px', () => {
    test.use({ viewport: { width, height: mobile ? 844 : 900 }, hasTouch: mobile })

    test('follows total_pages when the bot response omits total', async ({ context, page, baseURL }) => {
      const run = await openBots({ context, page, baseURL }, { withoutTotal: true })
      const pager = page.getByRole('navigation', { name: 'Pagination' })
      const next = pager.getByRole('button', { name: 'Next page' })
      const previous = pager.getByRole('button', { name: 'Previous page' })

      await expect(pager.getByText('Showing 1–10', { exact: true })).toBeVisible()
      await expect(next).toBeEnabled()
      await expect(previous).toBeDisabled()
      const requestsBeforeNavigation = run.requestedPages.length
      expect(run.requestedPages).toContain(1)
      await next.click()
      await expect(page.getByText('WhatsApp bot #111', { exact: true })).toBeVisible()
      await expect(pager.getByText('Showing 11–11', { exact: true })).toBeVisible()
      await expect(pager.getByRole('status')).toHaveText('Page 2 of 2')
      await expect(next).toBeDisabled()
      await previous.click()
      await expect(page.getByText('WhatsApp bot #101', { exact: true })).toBeVisible()
      expect(run.requestedPages.slice(requestsBeforeNavigation)).toEqual([2, 1])
      expect(run.writes).toEqual([])
      expect(run.unexpected).toEqual([])
    })

    test('uses the item total when the bot response omits total_pages', async ({ context, page, baseURL }) => {
      const run = await openBots({ context, page, baseURL }, { withoutPageCount: true })
      const pager = page.getByRole('navigation', { name: 'Pagination' })
      const next = pager.getByRole('button', { name: 'Next page' })
      await expect(pager.getByText('Showing 1–10 of 11', { exact: true })).toBeVisible()
      await expect(next).toBeEnabled()
      const requestsBeforeNavigation = run.requestedPages.length
      await next.click()
      await expect(page.getByText('WhatsApp bot #111', { exact: true })).toBeVisible()
      await expect(pager.getByRole('status')).toHaveText('Page 2 of 2')
      await expect(next).toBeDisabled()
      expect(run.requestedPages.slice(requestsBeforeNavigation)).toEqual([2])
    })

    test('opens PIN and credentials help on activation and returns focus on Escape', async ({ context, page, baseURL }, testInfo) => {
      const run = await openBots({ context, page, baseURL })
      await page.getByRole('button', { name: 'Add WhatsApp bot' }).click()
      const sheet = page.locator('#whatsapp_bot_create')
      await sheet.getByRole('button', { name: 'Brand', exact: true }).click()
      await page.getByRole('option', { name: 'Pizza Hat' }).click()
      await sheet.getByRole('combobox', { name: 'Branch selection' }).selectOption('marketplace')
      await sheet.getByRole('combobox', { name: 'Agent Default Language' }).selectOption('en')
      await sheet.getByRole('radio', { name: /WhatsApp Business Login/ }).click()

      const name = 'Help for Two-step verification PIN'
      const trigger = sheet.getByRole('button', { name })
      const popup = page.getByRole('dialog', { name, exact: true })
      await expect(popup).toBeHidden()
      if (mobile) await trigger.tap()
      else await trigger.click()
      await expect(popup.getByText(/Six digits/)).toBeVisible()
      await expect(trigger).toHaveAttribute('aria-expanded', 'true')
      const bounds = await sheet.boundingBox()
      const helpBounds = await popup.boundingBox()
      expect(helpBounds.x).toBeGreaterThanOrEqual(bounds.x)
      expect(helpBounds.x + helpBounds.width).toBeLessThanOrEqual(bounds.x + bounds.width)
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
      await page.screenshot({ path: testInfo.outputPath('whatsapp-pin-help.png') })

      await page.keyboard.press('Escape')
      await expect(popup).toBeHidden()
      await expect(sheet).toBeVisible()
      await expect(trigger).toBeFocused()
      await page.keyboard.press('Space')
      await expect(popup.getByText(/Six digits/)).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(popup).toBeHidden()

      await sheet.getByRole('radio', { name: /Manual credentials/ }).click()
      const credentialsHelp = 'Help for Phone number ID'
      await sheet.getByRole('button', { name: credentialsHelp }).press('Enter')
      await expect(page.getByRole('dialog', { name: credentialsHelp })).toHaveText('Meta phone number ID for this WhatsApp line')
      expect(run.writes).toEqual([])
      expect(run.unexpected).toEqual([])
    })

    test('Space opens the focused record and keeps row actions independent', async ({ context, page, baseURL }) => {
      const run = await openBots({ context, page, baseURL })
      const record = page.locator('[data-row-id="101"]')
      const opener = mobile ? record.getByRole('link', { name: 'Pizza Hat' }) : record
      const settings = page.locator('#whatsapp_bot_settings')
      const toggle = record.getByRole('switch', { name: 'Disable' })
      await toggle.press('Space')
      await expect(record.getByRole('switch', { name: 'Enable' })).toHaveAttribute('aria-checked', 'false')
      await expect(settings).toBeHidden()
      expect(run.writes).toEqual([{ enabled: false }])

      await record.getByRole('button', { name: 'Test WhatsApp Agent' }).press('Space')
      const qr = page.getByRole('dialog', { name: 'Test WhatsApp Agent' })
      await expect(qr).toBeVisible()
      await expect(settings).toBeHidden()
      await qr.getByRole('button', { name: 'Close' }).click()
      await expect(qr).toBeHidden()

      await opener.press('Space')
      await expect(settings.getByRole('heading', { name: 'Pizza Hat' })).toBeVisible()
      await expect(page).toHaveURL(/\?id=101$/)
      expect(run.writes).toEqual([{ enabled: false }])
      expect(run.unexpected).toEqual([])
    })
  })
}
