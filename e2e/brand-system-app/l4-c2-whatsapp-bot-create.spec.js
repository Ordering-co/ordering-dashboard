import { expect, test } from '@playwright/test'

import { createBotPayload } from '../../src/@/components-dashboard/src/components/WhatsAppBotsList/botCreate.js'

// redesign /1265: Connect > WhatsApp bots > "Add WhatsApp bot" with brands that already exist. Covers the
// Sheet #whatsapp_bot_create (create -> POST /ai/agents, compared with createBotPayload), the "Discard your changes?"
// confirm and the PinMissingConfirm Dialog (three answers, and that it is not inert on top of the Sheet). Same network
// boundary as l4-c2-whatsapp-brand-create.spec.js; the only write allowed is the synthetic POST /ai/agents.
const APP_ORIGIN = `http://127.0.0.1:${process.env.BRAND_HARNESS_PORT ?? 5182}`
const appDocuments = new Set(['/login', '/stores/list', '/connect/whatsapp-bots'])
const publicFiles = new Set(['/config.json', '/default-favicon.png', '/default-logo.png', '/env.js', '/favicon.ico', '/favicon.png', '/manifest.json'])
const localAssetPath = pathname =>
  /^\/(src\/|node_modules\/|i18n\/|@vite\/|@id\/|@fs\/|brand\/ordering\/)/.test(pathname) ||
  pathname === '/@react-refresh' ||
  publicFiles.has(pathname)

const user = { id: 999999, name: 'Synthetic', lastname: 'Operator', email: 'operator@example.invalid', level: 0, enabled: true }
const language = { id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }

const page1 = (result) => ({ error: false, result, pagination: { current_page: 1, page_size: 50, total_pages: 1, total: result.length } })
const BRANDS = [
  { id: 11, name: 'Pizza Hat', logo: null, enabled: true },
  { id: 12, name: 'Burger Barn', logo: null, enabled: true }
]
const CREATED_BOT_ID = 500

const isOnboardingDiscovery = url =>
  url.pathname.endsWith('/business') && url.searchParams.get('params') === 'id' && url.searchParams.get('page_size') === '1'

async function installBatchNetworkBoundary (context) {
  const log = { localAssets: [], fixtureReads: [], blockedExternal: [], blockedWrites: [], blockedWebSockets: [], unknownLocalReads: [] }
  const agentWrites = []

  await context.route('**/*', async route => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    const label = `${method} ${url.origin}${url.pathname}`

    if (url.origin === APP_ORIGIN && url.pathname.startsWith('/fixture-api/')) {
      if (method === 'POST' && url.pathname.endsWith('/ai/agents')) {
        agentWrites.push(request.postDataJSON())
        log.fixtureReads.push(label)
        await route.fulfill({ json: { error: false, result: { id: CREATED_BOT_ID } } })
        return
      }
      if (method !== 'GET') {
        log.blockedWrites.push(label)
        await route.abort('blockedbyclient')
        return
      }
      log.fixtureReads.push(label)
      if (isOnboardingDiscovery(url)) {
        await route.fulfill({ json: page1([{ id: 1 }]) })
        return
      }
      if (url.pathname.endsWith('/franchises')) {
        await route.fulfill({ json: page1(BRANDS) })
        return
      }
      await route.fulfill({ json: page1([]) })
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
  return { log, agentWrites }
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

// No horizontal overflow of the page and of the given overlay (the popup and its scrolling body).
async function expectNoHorizontalOverflow (page, popup) {
  const page_ = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
  expect(page_.scroll, 'document scrollWidth <= clientWidth').toBeLessThanOrEqual(page_.client)
  const box = await popup.evaluate(node => {
    const body = node.querySelector('.odc-overlay-body')
    return { scroll: node.scrollWidth, client: node.clientWidth, bodyScroll: body?.scrollWidth, bodyClient: body?.clientWidth }
  })
  expect(box.scroll, 'overlay scrollWidth <= clientWidth').toBeLessThanOrEqual(box.client)
  expect(box.bodyScroll, 'overlay body scrollWidth <= clientWidth').toBeLessThanOrEqual(box.bodyClient)
}

// The computed value of a CSS token, resolved inside the overlay (tokens live under .odc-root).
const resolveToken = (popup, property, token) => popup.evaluate((node, [prop, value]) => {
  const probe = document.createElement('div')
  probe.style.cssText = `position:absolute;visibility:hidden;${prop}:${value}`
  node.appendChild(probe)
  const resolved = getComputedStyle(probe)[prop.replace(/-([a-z])/g, (_, c) => c.toUpperCase())]
  probe.remove()
  return resolved
}, [property, token])

const computed = (locator, property) => locator.evaluate((node, prop) => getComputedStyle(node)[prop], property)

// Is the element under the centre of `target` the target itself (or a child)? false when an inert layer or a scrim covers it.
const isHittable = target => target.evaluate(node => {
  const rect = node.getBoundingClientRect()
  const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
  return Boolean(hit) && node.contains(hit)
})

const isInert = target => target.evaluate(node => Boolean(node.closest('[inert]')))

for (const [name, viewport] of Object.entries({
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 }
})) {
  test.describe(name, () => {
    let log
    let agentWrites
    let consoleErrors
    let pageErrors

    test.beforeEach(async ({ context, page }) => {
      ;({ log, agentWrites } = await installBatchNetworkBoundary(context))
      await installSyntheticSession(context)
      consoleErrors = []
      pageErrors = []
      // Blocked network (fixtures, and the Vite HMR socket the boundary refuses) logs these two: noise, not a defect.
      page.on('console', message => {
        const text = message.text()
        if (message.type() === 'error' && !text.startsWith('Failed to load resource') && !text.startsWith('[vite] failed to connect to websocket')) consoleErrors.push(text)
      })
      page.on('pageerror', error => pageErrors.push(error.message))
      await page.setViewportSize(viewport)
    })

    test.afterEach(() => {
      expect(pageErrors, 'pageerror').toEqual([])
      expect(consoleErrors, 'console errors').toEqual([])
      expect(log.unknownLocalReads, 'only explicit application documents and local assets may reach Vite').toEqual([])
      expect(log.blockedWrites, 'no write other than POST /ai/agents').toEqual([])
    })

    const openPanel = async page => {
      // the empty list also offers «Add WhatsApp bot»: the header one is the first in the DOM
      await page.getByRole('button', { name: 'Add WhatsApp bot' }).first().click()
      const sheet = page.locator('#whatsapp_bot_create')
      await expect(sheet).toBeVisible()
      await expect(page.getByRole('button', { name: 'Brand' })).toBeVisible()
      // The legacy SideBar settled its width imperatively; the Sheet is a token width, wait until it stops moving.
      const settled = viewport.width <= 767 ? viewport.width : 640
      await expect.poll(async () => (await sheet.boundingBox())?.width).toBeGreaterThan(settled - 10)
      return sheet
    }

    // By mouse (the menu is on top of the Sheet) or, with `keyboard`, focusing the option and pressing Enter.
    const chooseBrand = async (page, brandName, { keyboard = false } = {}) => {
      await page.getByRole('button', { name: 'Brand' }).click()
      const list = page.getByRole('listbox', { name: 'Brand' })
      const option = list.getByRole('option', { name: brandName })
      if (keyboard) {
        await expect(list.getByRole('option').first()).toBeFocused() // the menu's own focus-first frame, before ours
        await option.focus()
        await page.keyboard.press('Enter')
      } else {
        await option.click()
      }
      await expect(list).toBeHidden()
      await expect(page.getByRole('button', { name: 'Brand' })).toHaveText(brandName)
    }

    test('creates a bot with existing brands: panel, payload and tokens', async ({ page }, testInfo) => {
      await page.goto('/connect/whatsapp-bots', { waitUntil: 'domcontentloaded' })
      const sheet = await openPanel(page)

      // Product Sheet: odc-sheet at the right edge (desktop: --od-x-whatsapp-panel) or full width (phone); tokens resolve.
      await expect(sheet).toHaveClass(/odc-sheet/)
      await expect(sheet).toHaveClass(/wabot-sheet/)
      await expect(sheet).toHaveAttribute('role', 'dialog')
      expect(await computed(sheet, 'backgroundColor')).toBe(await resolveToken(sheet, 'background-color', 'var(--od-x-dialog-bg)'))
      expect(await computed(sheet, 'color')).toBe(await resolveToken(sheet, 'color', 'var(--od-text)'))
      expect(await computed(sheet, 'boxShadow')).toBe(await resolveToken(sheet, 'box-shadow', 'var(--od-x-pop-shadow)'))
      expect(await computed(sheet, 'boxShadow')).not.toBe('none')
      const sheetWidth = (await sheet.boundingBox()).width
      if (viewport.width <= 767) expect(sheetWidth).toBeCloseTo(viewport.width, 0)
      else expect(sheetWidth).toBeCloseTo(parseFloat(await resolveToken(sheet, 'inline-size', 'var(--od-x-whatsapp-panel)')), 0)
      const head = sheet.locator('.odc-overlay-head')
      await expect(head).toBeVisible()
      expect(parseFloat(await computed(head, 'paddingInlineStart'))).toBeGreaterThan(0)
      await expect(sheet.getByRole('heading', { name: 'Add WhatsApp bot' })).toBeVisible()

      // Fill: brand, enable, branch, language, colours, manual credentials, welcome message.
      await chooseBrand(page, 'Pizza Hat')
      await page.getByRole('switch', { name: 'Enable Agent' }).click()
      await page.getByRole('combobox', { name: 'Branch selection' }).selectOption('marketplace')
      await page.getByRole('combobox', { name: 'Agent Default Language' }).selectOption('es')
      await page.getByRole('textbox', { name: 'Primary color' }).fill('#c4271b')
      await page.getByRole('textbox', { name: 'Secondary color' }).fill('#112233')
      // the two colour fields stack on a phone: the hex text keeps room to be read (side by side it was left ~30px)
      for (const colour of ['Primary color', 'Secondary color']) {
        expect((await page.getByRole('textbox', { name: colour }).boundingBox()).width, `${colour} hex field width`).toBeGreaterThanOrEqual(120)
      }
      await page.getByRole('radio', { name: /Manual credentials/ }).click()
      await page.getByRole('textbox', { name: 'Phone number ID' }).fill('1077')
      await page.getByRole('textbox', { name: 'Country code' }).fill('1')
      await page.getByRole('textbox', { name: 'Phone number', exact: true }).fill('5551234567')
      await page.getByRole('textbox', { name: 'Access token' }).fill('token-1')
      await page.getByRole('textbox', { name: 'WhatsApp Business Account ID' }).fill('waba-1')
      await page.getByRole('textbox', { name: 'Welcome message' }).fill('Hola')

      const create = sheet.getByRole('button', { name: 'Create', exact: true })
      await expect(create).toBeEnabled()
      const createBox = await create.boundingBox()
      expect(createBox.height).toBeGreaterThanOrEqual(32)
      await expect(create).toHaveClass(/odc-btn/)
      await expectNoHorizontalOverflow(page, sheet)
      await page.screenshot({ path: testInfo.outputPath(`whatsapp-bot-create-a-filled-${name}.png`) })

      expect(agentWrites, 'nothing was written before Create').toEqual([])
      await create.click()
      await expect.poll(() => agentWrites.length).toBe(1)

      // Exactly what createBotPayload builds from the same draft, and the literal body main sends.
      const expected = createBotPayload({
        franchiseId: '11',
        languageCode: 'es',
        enabled: true,
        branchSelectionMode: 'marketplace',
        primaryColor: '#c4271b',
        secondaryColor: '#112233',
        authType: 'manual',
        phoneNumberId: '1077',
        countryCode: '1',
        phoneNumber: '5551234567',
        accessToken: 'token-1',
        wabaId: 'waba-1',
        welcomeMessage: 'Hola'
      })
      expect(agentWrites[0]).toEqual(expected)
      expect(agentWrites[0]).toEqual({
        provider: 'whatsapp',
        provider_type: 'chat_bot',
        franchise_id: 11,
        enabled: true,
        provider_external_id: '1077',
        provider_settings: {
          auth_type: 'manual',
          language_code: 'es',
          welcome_message: 'Hola',
          country_code: '1',
          phone_number: '5551234567',
          access_token: 'token-1',
          waba_id: 'waba-1'
        },
        settings: { branch_selection_mode: 'marketplace', webview_primary_color: '#c4271b', webview_secondary_color: '#112233' }
      })
      // created: the panel closes and nothing else is written
      await expect(sheet).toBeHidden()
      expect(agentWrites).toHaveLength(1)
    })

    // BrandSelect mounts its menu in the dialog host (#app-modals), above the Sheet and outside the inert subtree.
    test('brand picker options are clickable on top of the Sheet; Escape closes only the menu', async ({ page }, testInfo) => {
      await page.goto('/connect/whatsapp-bots', { waitUntil: 'domcontentloaded' })
      const sheet = await openPanel(page)
      const trigger = page.getByRole('button', { name: 'Brand' })
      const list = page.getByRole('listbox', { name: 'Brand' })

      // Escape with the menu open: only the menu closes, the Sheet stays and no «Discard your changes?» appears
      await trigger.click()
      await expect(list).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(list).toBeHidden()
      await expect(sheet).toBeVisible()
      await expect(page.getByRole('alertdialog')).toHaveCount(0)
      await expect(trigger).toBeFocused()

      await trigger.click()
      const option = list.getByRole('option', { name: 'Pizza Hat' })
      await expect(option).toBeVisible()
      const z = await page.evaluate(() => {
        const menu = document.querySelector('[role="listbox"]').parentElement
        return {
          menu: getComputedStyle(menu).zIndex,
          portal: getComputedStyle(document.querySelector('.odc-overlay-portal')).zIndex,
          host: getComputedStyle(document.getElementById('app-modals')).zIndex,
          menuInHost: Boolean(menu.closest('#app-modals')),
          menuInert: Boolean(menu.closest('[inert]'))
        }
      })
      testInfo.annotations.push({ type: 'z-index', description: JSON.stringify(z) })
      expect(z.menuInHost, 'the menu mounts inside the dialog host').toBe(true)
      expect(z.menuInert, 'the menu is not inside an inert subtree').toBe(false)
      expect(await isHittable(option), 'the option is the element under its own centre').toBe(true)
      await option.click({ timeout: 3000 })
      await expect(trigger).toHaveText('Pizza Hat')
      await expect(list).toBeHidden()
      await expect(sheet).toBeVisible()
      expect(agentWrites).toEqual([])
    })

    test('discard confirm: clean close is direct, dirty close asks, Keep editing keeps the draft, Discard closes', async ({ page }, testInfo) => {
      await page.goto('/connect/whatsapp-bots', { waitUntil: 'domcontentloaded' })
      let sheet = await openPanel(page)

      // no changes: the close button and Cancel close at once, with no dialog
      await sheet.getByRole('button', { name: 'Close', exact: true }).click()
      await expect(sheet).toBeHidden()
      await expect(page.getByRole('alertdialog')).toHaveCount(0)
      sheet = await openPanel(page)
      await sheet.getByRole('button', { name: 'Cancel' }).click()
      await expect(sheet).toBeHidden()
      await expect(page.getByRole('alertdialog')).toHaveCount(0)

      // changes: Cancel asks first
      sheet = await openPanel(page)
      await page.getByRole('combobox', { name: 'Agent Default Language' }).selectOption('fr')
      await sheet.getByRole('button', { name: 'Cancel' }).click()
      const confirm = page.getByRole('alertdialog', { name: 'Discard your changes?' })
      await expect(confirm).toBeVisible()
      await expect(confirm).toHaveClass(/odc-dialog/)
      await expect(confirm.getByText('What you changed here is not saved yet.')).toBeVisible()
      expect(await computed(confirm, 'backgroundColor')).toBe(await resolveToken(confirm, 'background-color', 'var(--od-x-dialog-bg)'))
      expect(await computed(confirm, 'borderTopLeftRadius')).toBe(await resolveToken(confirm, 'border-top-left-radius', 'var(--od-radius-panel)'))
      await expectNoHorizontalOverflow(page, confirm)
      expect(await isHittable(confirm.getByRole('button', { name: 'Keep editing' })), 'Keep editing is not covered or inert').toBe(true)
      await page.screenshot({ path: testInfo.outputPath(`whatsapp-bot-create-b-discard-${name}.png`) })

      // Keep editing: dialog gone, panel open, draft intact
      await confirm.getByRole('button', { name: 'Keep editing' }).click()
      await expect(confirm).toBeHidden()
      await expect(sheet).toBeVisible()
      await expect(page.getByRole('combobox', { name: 'Agent Default Language' })).toHaveValue('fr')

      // the close button asks as well; Escape on the confirm answers Keep editing
      await sheet.getByRole('button', { name: 'Close', exact: true }).click()
      await expect(confirm).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(confirm).toBeHidden()
      await expect(sheet).toBeVisible()
      await expect(page.getByRole('combobox', { name: 'Agent Default Language' })).toHaveValue('fr')

      // Discard: both close, and reopening starts from an empty draft
      await sheet.getByRole('button', { name: 'Cancel' }).click()
      await expect(confirm).toBeVisible()
      await confirm.getByRole('button', { name: 'Discard' }).click()
      await expect(confirm).toBeHidden()
      await expect(sheet).toBeHidden()
      sheet = await openPanel(page)
      await expect(page.getByRole('combobox', { name: 'Agent Default Language' })).toHaveValue('')

      expect(agentWrites, 'discarding never writes').toEqual([])
    })

    test('PinMissingConfirm: Change PIN, close and Continue answer from on top of the Sheet', async ({ page }, testInfo) => {
      await page.goto('/connect/whatsapp-bots', { waitUntil: 'domcontentloaded' })
      const sheet = await openPanel(page)
      await chooseBrand(page, 'Burger Barn', { keyboard: true })
      await page.getByRole('combobox', { name: 'Agent Default Language' }).selectOption('en')
      await page.getByRole('radio', { name: /WhatsApp Business Login/ }).click()
      const connect = page.getByRole('button', { name: 'Connect with WhatsApp Business' })
      const pin = page.getByRole('dialog', { name: 'No PIN entered' })

      // no PIN typed: Connect asks first and writes nothing yet
      await connect.click()
      await expect(pin).toBeVisible()
      await expect(pin).toHaveClass(/odc-dialog/)
      await expect(pin).toHaveAttribute('data-size', 'sm')
      await expect(pin.getByText(/one will be generated automatically/)).toBeVisible()
      expect(await computed(pin, 'backgroundColor')).toBe(await resolveToken(pin, 'background-color', 'var(--od-x-dialog-bg)'))
      expect(await computed(pin, 'borderTopLeftRadius')).toBe(await resolveToken(pin, 'border-top-left-radius', 'var(--od-radius-panel)'))
      expect(await computed(pin, 'boxShadow')).toBe(await resolveToken(pin, 'box-shadow', 'var(--od-x-pop-shadow)'))
      await expectNoHorizontalOverflow(page, pin)
      // not inert inside the Sheet: the dialog is the live layer, its buttons are reachable, the Sheet underneath is the inert one
      expect(await isInert(pin), 'the dialog must not be inside an inert subtree').toBe(false)
      expect(await isInert(sheet), 'the Sheet behind a modal dialog is inert').toBe(true)
      for (const label of ['Continue', 'Change PIN']) {
        const button = pin.getByRole('button', { name: label })
        await expect(button).toBeEnabled()
        expect(await isHittable(button), `${label} is not covered or inert`).toBe(true)
        expect(await isInert(button)).toBe(false)
      }
      expect(await isHittable(pin.getByRole('button', { name: 'Close', exact: true }))).toBe(true)
      await page.screenshot({ path: testInfo.outputPath(`whatsapp-bot-create-c-pin-${name}.png`) })
      expect(agentWrites).toEqual([])

      // answer 1, Change PIN: closes, back on the form, the PIN field is there, no write
      await pin.getByRole('button', { name: 'Change PIN' }).click()
      await expect(pin).toBeHidden()
      await expect(sheet).toBeVisible()
      await expect(page.getByRole('textbox', { name: 'Two-step verification PIN' })).toBeVisible()
      expect(agentWrites).toEqual([])

      // answer 2, leaving the dialog (X, and Escape): same as Change PIN, no write
      await connect.click()
      await expect(pin).toBeVisible()
      await pin.getByRole('button', { name: 'Close', exact: true }).click()
      await expect(pin).toBeHidden()
      await expect(sheet).toBeVisible()
      await connect.click()
      await expect(pin).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(pin).toBeHidden()
      await expect(sheet).toBeVisible()
      expect(agentWrites).toEqual([])

      // answer 3, Continue: creates the bot without a PIN
      await connect.click()
      await expect(pin).toBeVisible()
      await pin.getByRole('button', { name: 'Continue' }).click()
      await expect.poll(() => agentWrites.length).toBe(1)
      const expected = createBotPayload({ franchiseId: '12', languageCode: 'en', branchSelectionMode: 'auto', authType: 'business_login' })
      expect(agentWrites[0]).toEqual(expected)
      expect(agentWrites[0]).toEqual({
        provider: 'whatsapp',
        provider_type: 'chat_bot',
        franchise_id: 12,
        enabled: false,
        provider_settings: { auth_type: 'business_login', language_code: 'en' },
        settings: { branch_selection_mode: 'auto' }
      })
      await expect(pin).toBeHidden()
      await expect(sheet).toBeHidden()
      expect(agentWrites).toHaveLength(1)
      // main's business_login path continues into the Meta connection of the new bot (?id=500): that follow-up write is
      // blocked by the boundary, asserted here as the only one, and cleared so afterEach keeps guarding against others.
      const connectInit = `POST ${APP_ORIGIN}/fixture-api/v1/en/brand-fixture/ai/agents/${CREATED_BOT_ID}/auth/business_login/init`
      await expect.poll(() => log.blockedWrites).toEqual([connectInit])
      log.blockedWrites.length = 0
    })
  })
}
