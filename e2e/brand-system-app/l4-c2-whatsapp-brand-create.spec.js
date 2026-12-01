import { expect, test } from '@playwright/test'

// redesign its own batch boundary on its own port (5182), so the shared 3018 fixtures and the other
// isolated batches stay untouched. Connect > WhatsApp bots > "Add WhatsApp bot" with zero brands: the empty state's
// "Create brand" opens a quick-create Product Dialog (reusing BusinessBrandGENDetail); the write it does (POST
// /franchises) and the bot's own write (POST /ai/agents) are intercepted and asserted here — the only writes this
// batch's boundary allows, and only for these two exact synthetic endpoints.
const APP_ORIGIN = `http://127.0.0.1:${process.env.BRAND_HARNESS_PORT ?? 5182}`
const appDocuments = new Set(['/login', '/stores/list', '/connect/whatsapp-bots'])
const publicFiles = new Set(['/config.json', '/default-favicon.png', '/default-logo.png', '/env.js', '/favicon.ico', '/favicon.png', '/manifest.json'])
const localAssetPath = pathname =>
  /^\/(src\/|node_modules\/|i18n\/|@vite\/|@id\/|@fs\/|brand\/ordering\/)/.test(pathname) ||
  pathname === '/@react-refresh' ||
  publicFiles.has(pathname)

const user = {
  id: 999999,
  name: 'Synthetic',
  lastname: 'Operator',
  email: 'operator@example.invalid',
  level: 0,
  enabled: true
}
const language = { id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }

const emptyList = { error: false, result: [], pagination: { current_page: 1, page_size: 10, total_pages: 1, total: 0 } }
const CREATED_BRAND_ID = 91
const CREATED_BRAND_NAME = 'Pizza Hat'

// main's StoreOnboardingGate asks GET /business?params=id&page_size=1 whether the project has any store, and with
// none it replaces the whole route with the onboarding wizard (fixtures.js does the same for its own scenarios).
// Every scenario here is a project that already went through it, so Connect is reachable at all.
const isOnboardingDiscovery = url =>
  url.pathname.endsWith('/business') && url.searchParams.get('params') === 'id' && url.searchParams.get('page_size') === '1'

async function installBatchNetworkBoundary (context) {
  const log = { localAssets: [], fixtureReads: [], blockedExternal: [], blockedWrites: [], blockedWebSockets: [], unknownLocalReads: [] }
  const writes = { franchise: null, agent: null }

  await context.route('**/*', async route => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    const label = `${method} ${url.origin}${url.pathname}`

    if (url.origin === APP_ORIGIN && url.pathname.startsWith('/fixture-api/')) {
      // The only two writes this boundary allows: the brand the quick-create dialog posts, and the bot it enables
      // the "Create" button to post afterwards. Both are synthetic, logged and asserted by the test; nothing else.
      if (method === 'POST' && url.pathname.endsWith('/franchises')) {
        writes.franchise = request.postDataJSON()
        log.fixtureReads.push(label)
        await route.fulfill({ json: { error: false, result: { id: CREATED_BRAND_ID, name: writes.franchise?.name ?? CREATED_BRAND_NAME, logo: null } } })
        return
      }
      if (method === 'POST' && url.pathname.endsWith('/ai/agents')) {
        writes.agent = request.postDataJSON()
        log.fixtureReads.push(label)
        await route.fulfill({ json: { error: false, result: { id: 500 } } })
        return
      }
      if (method !== 'GET') {
        log.blockedWrites.push(label)
        await route.abort('blockedbyclient')
        return
      }
      log.fixtureReads.push(label)
      if (isOnboardingDiscovery(url)) {
        await route.fulfill({ json: { error: false, result: [{ id: 1 }], pagination: { current_page: 1, page_size: 1, total_pages: 1, total: 1 } } })
        return
      }
      await route.fulfill({ json: emptyList })
      return
    }
    if (url.origin === APP_ORIGIN && method === 'GET' && (appDocuments.has(url.pathname) || localAssetPath(url.pathname))) {
      log.localAssets.push(label)
      await route.continue()
      return
    }
    if (url.origin === APP_ORIGIN && method === 'GET') log.unknownLocalReads.push(label)
    else if (method !== 'GET') log.blockedWrites.push(label)
    else log.blockedExternal.push(label)
    await route.abort('blockedbyclient')
  })
  await context.routeWebSocket(/.*/, socket => {
    log.blockedWebSockets.push(socket.url())
    socket.close()
  })
  return { log, writes }
}

async function installSyntheticSession (context) {
  await context.addInitScript(({ language, origin, user }) => {
    window.__CONFIG__ = {
      project: 'brand-fixture',
      use_project_domain: false,
      use_project_subdomain: false,
      api: { url: `${origin}/fixture-api`, version: 'v1', language: 'en' },
      socket: { url: `${origin}/fixture-socket` },
      billing_url: '',
      google_maps_key: '',
      google_tag_manager: '',
      posthog_api_key: '',
      posthog_analytics_enabled: false
    }
    localStorage.clear()
    localStorage.setItem('project', 'brand-fixture')
    localStorage.setItem('language', JSON.stringify(language))
    localStorage.setItem('token', 'synthetic-not-a-credential')
    localStorage.setItem('user', JSON.stringify(user))
  }, { language, origin: APP_ORIGIN, user })
}

for (const [name, viewport] of Object.entries({
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 }
})) {
  test(`${name} creates a brand from the WhatsApp bot create panel's empty state`, async ({ context, page }, testInfo) => {
    test.setTimeout(180000)
    const { log, writes } = await installBatchNetworkBoundary(context)
    await installSyntheticSession(context)
    const pageErrors = []
    page.on('pageerror', error => pageErrors.push(error.message))
    await page.setViewportSize(viewport)

    await page.goto('/connect/whatsapp-bots', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Add WhatsApp bot' }).first().click() // the empty list also offers it: the header one is first

    // (a) empty state: a sentence why, and an action — never a text without one
    const emptyState = page.getByText('There are no brands yet.')
    await expect(emptyState).toBeVisible({ timeout: 90000 })
    await expect(page.getByText('Each bot answers for one brand.')).toBeVisible()
    const createBrandButton = page.getByRole('button', { name: 'Create brand' })
    await expect(createBrandButton).toBeVisible()
    // The legacy SideBar sets its width imperatively (a useEffect, after paint): the panel can still be the
    // narrow default for a frame before it reaches its settled width (100vw on a phone, 640px on desktop).
    // Wait for that before the shot.
    const settledPanelWidth = viewport.width <= 768 ? viewport.width : 640
    await expect.poll(async () => (await page.locator('#whatsapp_bot_create').boundingBox())?.width).toBeGreaterThan(settledPanelWidth - 10)
    await page.screenshot({ path: testInfo.outputPath(`whatsapp-brand-create-a-empty-${name}.png`), fullPage: true })

    // (b) the quick-create dialog, over the side panel
    await createBrandButton.click()
    const dialog = page.getByRole('dialog', { name: 'Add new brand' })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('textbox', { name: /^Name/ }).fill(CREATED_BRAND_NAME)
    await page.screenshot({ path: testInfo.outputPath(`whatsapp-brand-create-b-dialog-${name}.png`), fullPage: true })

    await dialog.getByRole('button', { name: 'Create brand' }).click()
    await expect(dialog).toBeHidden()

    // (c) the new brand selected in the picker, the panel's own form intact, and the focus on the picker (not
    // back on whichever button opened the dialog)
    const brandTrigger = page.getByRole('button', { name: 'Brand' })
    await expect(brandTrigger).toHaveText(CREATED_BRAND_NAME)
    await expect(brandTrigger).toBeFocused()
    await page.screenshot({ path: testInfo.outputPath(`whatsapp-brand-create-c-selected-${name}.png`), fullPage: true })

    expect(writes.franchise).toMatchObject({ name: CREATED_BRAND_NAME })

    await page.getByRole('combobox', { name: 'Branch selection' }).selectOption('auto')
    await page.getByRole('combobox', { name: 'Agent Default Language' }).selectOption('en')
    await page.getByRole('radio', { name: /Manual credentials/ }).click()
    // Playwright's getByLabel is a substring match by default, and "Help for Phone number ID" (the FieldHelp
    // button) contains "Phone number ID" too: the textbox role keeps each fill on the real field.
    await page.getByRole('textbox', { name: 'Phone number ID' }).fill('1077')
    await page.getByRole('textbox', { name: 'Country code' }).fill('1')
    await page.getByRole('textbox', { name: 'Phone number', exact: true }).fill('5551234567')
    await page.getByRole('textbox', { name: 'Access token' }).fill('token-1')
    await page.getByRole('textbox', { name: 'WhatsApp Business Account ID' }).fill('waba-1')
    await page.getByRole('button', { name: 'Create' }).click()

    await expect.poll(() => writes.agent).toMatchObject({ franchise_id: CREATED_BRAND_ID })

    expect(pageErrors).toEqual([])
    expect(log.unknownLocalReads, 'only explicit application documents and local assets may reach Vite').toEqual([])
    expect(log.blockedWrites.filter(label => label.includes('/franchises') || label.includes('/ai/agents')), 'only the brand and the bot creation may write').toEqual([])
  })
}
