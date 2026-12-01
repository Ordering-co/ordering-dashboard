import { expect, test } from '@playwright/test'

// redesign Connect > WhatsApp bots > the settings panel opened by ?id=<bot> (Sheet
// #whatsapp_bot_settings), its connection section and the translations editor (Product Dialog over the Sheet).
// Own network boundary: the only writes allowed are the three the flows below trigger, each intercepted, recorded and
// asserted with its payload. The Facebook SDK (external) stays blocked by the boundary; nothing here starts a Meta login.
const APP_ORIGIN = `http://127.0.0.1:${process.env.BRAND_HARNESS_PORT ?? 5182}`
const appDocuments = new Set(['/login', '/stores/list', '/connect/whatsapp-bots'])
const publicFiles = new Set(['/config.json', '/default-favicon.png', '/default-logo.png', '/env.js', '/favicon.ico', '/favicon.png', '/manifest.json'])
const localAssetPath = pathname =>
  /^\/(src\/|node_modules\/|i18n\/|@vite\/|@id\/|@fs\/|brand\/ordering\/)/.test(pathname) ||
  pathname === '/@react-refresh' ||
  publicFiles.has(pathname)

const user = { id: 999999, name: 'Synthetic', lastname: 'Operator', email: 'operator@example.invalid', level: 0, enabled: true }
const language = { id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }
const emptyList = { error: false, result: [], pagination: { current_page: 1, page_size: 10, total_pages: 1, total: 0 } }

const BOT_ID = 7
const BRAND = { id: 11, name: 'Pizza Hat', logo: null, enabled: true }

const isOnboardingDiscovery = url =>
  url.pathname.endsWith('/business') && url.searchParams.get('params') === 'id' && url.searchParams.get('page_size') === '1'

const entry = (label, group, def, extra = {}) => ({ label, group, default: def, value: def, isCustom: false, placeholders: [], maxLength: null, ...extra })
const translationCatalog = () => ({
  chatbot_welcome_default: entry('Welcome message', 'greeting', 'Welcome to {{businessName}}! What would you like to do?', { placeholders: ['businessName'], maxLength: 1000 }),
  chatbot_greeting_prompt: entry('Greeting prompt', 'greeting', 'How can we help you today?', { maxLength: 300 }),
  chatbot_button_start: entry('Start order button', 'greeting', 'Start order', { maxLength: 20 }),
  chatbot_button_track: entry('Track order button', 'greeting', 'Track order', { maxLength: 20 }),
  chatbot_button_support: entry('Support button', 'greeting', 'Support', { maxLength: 20 }),
  chatbot_order_type_prompt: entry('Order type prompt', 'order', 'Is this for delivery or pickup?', { maxLength: 300 }),
  chatbot_order_type_delivery: entry('Delivery button', 'order', 'Delivery', { maxLength: 20 }),
  chatbot_order_type_pickup: entry('Pickup button', 'order', 'Pickup', { maxLength: 20 })
})

const connectedAgent = () => ({
  id: BOT_ID,
  provider_external_id: '1077',
  configured: true,
  misconfigured_reason: null,
  provider_settings: {
    auth_type: 'business_login',
    language_code: 'en',
    country_code: '1',
    phone_number: '5551234567',
    waba_id: 'waba-1',
    access_token: 'synthetic-not-a-credential',
    pin: '123456',
    pin_downloaded_at: '2026-01-01 10:00:00',
    registration_status: 'CONNECTED',
    connected_at: '2026-01-02 09:00:00'
  }
})
const disconnectedAgent = () => ({
  ...connectedAgent(),
  configured: false,
  provider_settings: { auth_type: 'business_login', language_code: 'en', country_code: '', phone_number: '' }
})
const errorAgent = () => ({ ...disconnectedAgent(), misconfigured_reason: 'invalid_access_token' })

async function installBoundary (context, initialConnection = connectedAgent) {
  const log = { localAssets: [], fixtureReads: [], blockedExternal: [], blockedWrites: [], blockedWebSockets: [], unknownLocalReads: [] }
  const writes = []
  const state = {
    connection: initialConnection(),
    enabled: true,
    settings: { branch_selection_mode: 'auto', webview_primary_color: '#c4271b', webview_secondary_color: '' },
    catalog: translationCatalog()
  }

  await context.route('**/*', async route => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    const path = url.pathname
    const label = `${method} ${url.origin}${path}`

    if (url.origin === APP_ORIGIN && path.startsWith('/fixture-api/')) {
      log.fixtureReads.push(label)
      const agent = path.match(/\/ai\/agents\/(\d+)(\/.*)?$/)
      const record = body => writes.push({ method, path: path.replace(/^.*?(?=\/ai\/)/, ''), query: Object.fromEntries(url.searchParams), body })
      if (method === 'GET') {
        if (isOnboardingDiscovery(url)) {
          await route.fulfill({ json: { error: false, result: [{ id: 1 }], pagination: { current_page: 1, page_size: 1, total_pages: 1, total: 1 } } })
          return
        }
        if (/\/ai\/agents$/.test(path)) {
          await route.fulfill({ json: { error: false, result: [{ id: BOT_ID, provider: 'whatsapp', provider_type: 'chat_bot', franchise_id: BRAND.id, enabled: state.enabled, provider_settings: { country_code: '1', phone_number: '5551234567' } }], pagination: { current_page: 1, page_size: 10, total_pages: 1, total: 1 } } })
          return
        }
        if (/\/franchises$/.test(path)) {
          await route.fulfill({ json: { error: false, result: [BRAND], pagination: { current_page: 1, page_size: 10, total_pages: 1, total: 1 } } })
          return
        }
        if (agent && agent[2] === '/translations') {
          await route.fulfill({ json: { error: false, result: state.catalog } })
          return
        }
        if (agent && !agent[2]) {
          const params = url.searchParams.get('params') || ''
          const result = params.includes('provider_external_id') ? state.connection : { id: BOT_ID, settings: state.settings }
          await route.fulfill({ json: { error: false, result } })
          return
        }
        await route.fulfill({ json: emptyList })
        return
      }
      // The only writes this boundary allows, each one recorded for the test to assert.
      if (method === 'PUT' && agent && !agent[2]) {
        const body = request.postDataJSON()
        record(body)
        if (body.settings) state.settings = { ...state.settings, ...body.settings }
        if (typeof body.enabled === 'boolean') state.enabled = body.enabled
        await route.fulfill({ json: { error: false, result: { id: BOT_ID, enabled: state.enabled, ...(body.settings ? { settings: state.settings } : {}) } } })
        return
      }
      if (method === 'POST' && agent && agent[2] === '/auth/business_login/logout') {
        record(request.postDataJSON?.() ?? null)
        state.connection = disconnectedAgent()
        await route.fulfill({ json: { error: false, result: {} } })
        return
      }
      if (method === 'PATCH' && agent && agent[2] === '/translations') {
        const body = request.postDataJSON()
        record(body)
        await route.fulfill({ json: { error: false, result: {} } })
        return
      }
      log.blockedWrites.push(label)
      await route.abort('blockedbyclient')
      return
    }
    if (url.origin === APP_ORIGIN && method === 'GET' && (appDocuments.has(path) || localAssetPath(path))) {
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
  return { log, writes, state }
}

async function installSyntheticSession (context) {
  await context.addInitScript(({ language, user, origin }) => {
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
  }, { language, user, origin: APP_ORIGIN })
}

// The boundary aborts what is not local with `blockedbyclient`; Vite's HMR socket is blocked too: both are harness noise.
const harnessNoise = text => /Failed to load resource: net::ERR_BLOCKED_BY_CLIENT/.test(text) || /^\[vite\] failed to connect to websocket/.test(text)

async function setUp ({ context, page }, viewport, initialConnection) {
  const boundary = await installBoundary(context, initialConnection)
  await installSyntheticSession(context)
  const problems = []
  page.on('pageerror', error => problems.push(`pageerror: ${error.message}`))
  page.on('console', message => {
    if (message.type() !== 'error' || harnessNoise(message.text())) return
    problems.push(`console.error: ${message.text().slice(0, 240)}`)
  })
  await page.setViewportSize(viewport)
  return { ...boundary, problems }
}

const shot = (page, testInfo, name) => page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true })

// Overlays slide in: measured once they rest. The document and the given elements must not scroll sideways.
const expectNoSidewaysScroll = (page, selectors, what) => expect.poll(
  () => page.evaluate(sels => {
    const root = document.scrollingElement
    return Math.max(root.scrollWidth - root.clientWidth, ...sels.map(sel => {
      const node = document.querySelector(sel)
      return node ? node.scrollWidth - node.clientWidth : 0
    }))
  }, selectors),
  { message: `${what}: no sideways scroll in the document or ${selectors.join(', ')}`, timeout: 8000 }
).toBeLessThanOrEqual(0)

const expectInsideViewport = async (locator, page, what) => {
  const box = await locator.boundingBox()
  const viewport = page.viewportSize()
  expect(box, what).not.toBeNull()
  expect(box.x, `${what} left edge`).toBeGreaterThanOrEqual(-1)
  expect(box.x + box.width, `${what} right edge`).toBeLessThanOrEqual(viewport.width + 1)
}

const expectCleanRun = ({ problems, log, writes }, expectedWrites) => {
  expect(problems, 'no console errors or page errors').toEqual([])
  expect(log.unknownLocalReads, 'only explicit application documents and local assets may reach Vite').toEqual([])
  expect(log.blockedWrites, 'no write outside the three intercepted ones').toEqual([])
  expect(log.blockedExternal.filter(label => /facebook|fbcdn/.test(label)), 'the Facebook SDK was never requested').toEqual([])
  expect(writes, 'intercepted writes, in order, with their payload').toEqual(expectedWrites)
}

const viewports = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 }
}

for (const [name, viewport] of Object.entries(viewports)) {
  const settledSheetWidth = viewport.width <= 768 ? viewport.width : 640

  test.describe(`${name}`, () => {
    test('settings panel: fields, Enable Agent switch and settings save', async ({ context, page }, testInfo) => {
      test.setTimeout(180000)
      const run = await setUp({ context, page }, viewport)
      await page.goto(`/connect/whatsapp-bots?id=${BOT_ID}`, { waitUntil: 'domcontentloaded' })

      const sheet = page.locator('#whatsapp_bot_settings')
      await expect(sheet).toBeVisible({ timeout: 90000 })
      await expect(sheet).toHaveClass(/odc-sheet/)
      await expect(sheet.getByRole('heading', { name: BRAND.name })).toBeVisible()
      // The legacy-free Sheet slides in: wait for the settled width (100vw on a phone, 640px on desktop) before measuring.
      await expect.poll(async () => (await sheet.boundingBox())?.width).toBeGreaterThan(settledSheetWidth - 10)

      const brand = sheet.getByRole('button', { name: 'Brand' })
      const enable = sheet.getByRole('switch', { name: 'Enable Agent' })
      const branch = sheet.getByRole('combobox', { name: 'Branch selection' })
      const primary = sheet.getByRole('textbox', { name: 'Primary color' })
      const secondary = sheet.getByRole('textbox', { name: 'Secondary color' })
      // two Save buttons live in the sheet (settings card, then the connection's welcome/fallback form); the first is the settings one
      const save = sheet.getByRole('button', { name: 'Save', exact: true }).first()
      await expect(brand).toHaveText(BRAND.name)
      await expect(enable).toBeChecked()
      await expect(branch).toHaveValue('auto')
      await expect(primary).toHaveValue('#c4271b')
      await expect(secondary).toHaveValue('')
      await expect(save).toBeDisabled()

      // Computed styles: Product classes present, token-resolved values, nothing collapsed to 0px.
      const styles = await page.evaluate(() => {
        const q = sel => document.querySelector(sel)
        const sheetNode = q('#whatsapp_bot_settings')
        const switchNode = sheetNode.querySelector('[role="switch"]')
        const sheetStyle = getComputedStyle(sheetNode)
        const body = sheetNode.querySelector('.odc-overlay-body')
        const bodyStyle = getComputedStyle(body)
        const primaryInput = sheetNode.querySelector('input[aria-label="Primary color"]')
        const inputStyle = getComputedStyle(primaryInput)
        const saveButton = [...sheetNode.querySelectorAll('button')].find(button => button.textContent.trim() === 'Save')
        const switchStyle = getComputedStyle(switchNode)
        return {
          sheetClass: sheetNode.className,
          sheetBackground: sheetStyle.backgroundColor,
          sheetWidth: sheetNode.getBoundingClientRect().width,
          bodyPadding: bodyStyle.paddingLeft,
          panelPadding: getComputedStyle(body.firstElementChild).paddingLeft,
          panelGap: getComputedStyle(body.firstElementChild).rowGap,
          bodyOverflowY: bodyStyle.overflowY,
          inputHeight: inputStyle.height,
          inputRadius: inputStyle.borderTopLeftRadius,
          inputPaddingLeft: inputStyle.paddingLeft,
          saveClass: saveButton.className,
          saveRadius: getComputedStyle(saveButton).borderTopLeftRadius,
          switchClass: switchNode.className,
          switchWidth: switchStyle.width,
          switchHeight: switchStyle.height,
          controlHeightLg: getComputedStyle(document.documentElement).getPropertyValue('--od-x-control-height-lg').trim()
        }
      })
      expect(styles.sheetClass).toMatch(/odc-sheet/)
      expect(styles.sheetBackground, 'sheet has a real surface colour').not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/)
      expect(Math.round(styles.sheetWidth)).toBeGreaterThanOrEqual(settledSheetWidth - 1)
      expect(Math.round(styles.sheetWidth)).toBeLessThanOrEqual(Math.max(settledSheetWidth, viewport.width))
      // whatsapp-bot-panels.css: the Sheet body adds no padding because PanelBody (its only child) pads the content.
      expect(parseFloat(styles.bodyPadding), 'sheet body adds no padding of its own').toBe(0)
      expect(parseFloat(styles.panelPadding), 'panel padding resolves').toBeGreaterThan(0)
      expect(parseFloat(styles.panelGap), 'panel gap resolves').toBeGreaterThan(0)
      expect(styles.bodyOverflowY, 'sheet body scrolls on its own').toMatch(/auto|scroll/)
      expect(parseFloat(styles.inputHeight), 'text field height resolves').toBeGreaterThan(24)
      expect(parseFloat(styles.inputRadius), 'text field radius resolves').toBeGreaterThan(0)
      expect(parseFloat(styles.inputPaddingLeft), 'text field padding resolves').toBeGreaterThan(0)
      expect(styles.saveClass).toMatch(/odc-/)
      expect(styles.switchClass).toMatch(/odc-/)
      expect(parseFloat(styles.switchWidth)).toBeGreaterThan(0)
      expect(parseFloat(styles.switchHeight)).toBeGreaterThan(0)
      expect(styles.controlHeightLg, '--od-x-control-height-lg is defined').not.toBe('')

      await expectNoSidewaysScroll(page, ['#whatsapp_bot_settings', '#whatsapp_bot_settings .odc-overlay-body'], `${name} settings panel`)
      // The two colour fields stack on a phone: the hex text keeps room to be read (side by side it was left ~30px).
      for (const field of [primary, secondary]) expect((await field.boundingBox()).width, `${name} colour hex field width`).toBeGreaterThanOrEqual(120)
      await shot(page, testInfo, `whatsapp-bot-settings-panel-${name}`)

      // Enable Agent: an immediate write with only `enabled`.
      await enable.click()
      await expect.poll(() => run.writes.length).toBe(1)
      await expect(enable).not.toBeChecked()

      // Settings save: only the keys that changed, as settingsPatch builds them.
      await branch.selectOption('marketplace')
      await primary.fill('#112233')
      await expect(save).toBeEnabled()
      await save.click()
      await expect(sheet.getByText('Saved', { exact: true })).toBeVisible()
      await expect(save).toBeDisabled()

      expectCleanRun(run, [
        { method: 'PUT', path: `/ai/agents/${BOT_ID}`, query: {}, body: { enabled: false } },
        { method: 'PUT', path: `/ai/agents/${BOT_ID}`, query: {}, body: { settings: { branch_selection_mode: 'marketplace', webview_primary_color: '#112233' } } }
      ])
    })

    test('connection section: connected, disconnect confirmation, then not connected and error states', async ({ context, page }, testInfo) => {
      test.setTimeout(180000)
      const run = await setUp({ context, page }, viewport)
      await page.goto(`/connect/whatsapp-bots?id=${BOT_ID}`, { waitUntil: 'domcontentloaded' })

      const sheet = page.locator('#whatsapp_bot_settings')
      const section = sheet.getByRole('region', { name: 'WhatsApp Bot channel settings' })
      await expect(section).toBeVisible({ timeout: 90000 })
      await expect(section.getByText('Connected', { exact: true })).toBeVisible()
      await expect(section.getByText('+1 555 123 4567')).toBeVisible()
      await expect(section.getByRole('button', { name: 'Diagnose' })).toBeVisible()
      const disconnect = section.getByRole('button', { name: 'Disconnect' })
      await expect(disconnect).toBeVisible()
      await expect.poll(async () => (await sheet.boundingBox())?.width).toBeGreaterThan((viewport.width <= 768 ? viewport.width : 640) - 10)

      const badge = await section.getByText('Connected', { exact: true }).evaluate(node => {
        const style = getComputedStyle(node)
        return { color: style.color, background: style.backgroundColor, paddingLeft: style.paddingLeft, radius: style.borderTopLeftRadius }
      })
      expect(badge.background, 'connected badge has its own surface').not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/)
      expect(parseFloat(badge.paddingLeft), 'badge padding resolves').toBeGreaterThan(0)
      expect(parseFloat(badge.radius), 'badge radius resolves').toBeGreaterThan(0)
      await expectNoSidewaysScroll(page, ['#whatsapp_bot_settings', '#whatsapp_bot_settings .odc-overlay-body'], `${name} connection (connected)`)
      await disconnect.scrollIntoViewIfNeeded()
      await shot(page, testInfo, `whatsapp-bot-connection-connected-${name}`)

      // Cancelling the confirmation writes nothing.
      await disconnect.click()
      const dialog = page.getByRole('alertdialog', { name: 'Disconnect this WhatsApp number?' })
      await expect(dialog).toBeVisible()
      await expectInsideViewport(dialog, page, 'disconnect confirmation')
      await dialog.getByRole('button', { name: 'Cancel' }).click()
      await expect(dialog).toBeHidden()
      expect(run.writes, 'cancel writes nothing').toEqual([])

      // Confirming sends the logout of the saved auth type, then the connection reloads as not connected.
      await disconnect.click()
      await expect(dialog).toBeVisible()
      await shot(page, testInfo, `whatsapp-bot-connection-disconnect-confirm-${name}`)
      await dialog.getByRole('button', { name: 'Disconnect' }).click()
      await expect(dialog).toBeHidden()
      await expect(section.getByText('Not connected', { exact: true })).toBeVisible()
      await expect(section.getByRole('button', { name: 'Connect with WhatsApp Business' })).toBeVisible()
      await expect(section.getByRole('button', { name: 'Disconnect' })).toHaveCount(0)
      await expect(sheet.getByText('WhatsApp is disconnected.')).toBeVisible()

      await expectNoSidewaysScroll(page, ['#whatsapp_bot_settings', '#whatsapp_bot_settings .odc-overlay-body'], `${name} connection (not connected)`)
      await section.getByRole('button', { name: 'Connect with WhatsApp Business' }).scrollIntoViewIfNeeded()
      await shot(page, testInfo, `whatsapp-bot-connection-not-connected-${name}`)

      // Error state: the saved reason is explained and the repair action is offered; nothing is clicked (that would call Meta).
      run.state.connection = errorAgent()
      await page.goto(`/connect/whatsapp-bots?id=${BOT_ID}`, { waitUntil: 'domcontentloaded' })
      const errorSection = page.locator('#whatsapp_bot_settings').getByRole('region', { name: 'WhatsApp Bot channel settings' })
      await expect(errorSection.getByText('Configuration error', { exact: true })).toBeVisible({ timeout: 90000 })
      await expect(errorSection.getByText('The access token expired or is not valid. Connect again.')).toBeVisible()
      await expect(errorSection.getByRole('button', { name: 'Reconnect' })).toBeVisible()
      await expectNoSidewaysScroll(page, ['#whatsapp_bot_settings', '#whatsapp_bot_settings .odc-overlay-body'], `${name} connection (error)`)

      expectCleanRun(run, [
        { method: 'POST', path: `/ai/agents/${BOT_ID}/auth/business_login/logout`, query: {}, body: null }
      ])
    })

    test('translations editor: Dialog over the Sheet, chat facsimile, edit and save', async ({ context, page }, testInfo) => {
      test.setTimeout(180000)
      const run = await setUp({ context, page }, viewport)
      await page.goto(`/connect/whatsapp-bots?id=${BOT_ID}`, { waitUntil: 'domcontentloaded' })

      const sheet = page.locator('#whatsapp_bot_settings')
      const configure = sheet.getByRole('button', { name: 'Configure messages & translations' })
      await expect(configure).toBeVisible({ timeout: 90000 })
      await expect(configure).toBeEnabled()
      await expect(sheet.getByText('0 of 8 customized')).toBeVisible()
      await configure.scrollIntoViewIfNeeded()
      await configure.click()

      const dialog = page.getByRole('dialog', { name: 'WhatsApp Bot Translations' })
      await expect(dialog).toBeVisible()
      await expect(dialog).toHaveClass(/odc-wat-dialog/)
      await expect(dialog).toHaveClass(/odc-dialog/)
      await expect(dialog.getByRole('tab', { name: 'Greeting' })).toHaveAttribute('aria-selected', 'true')
      const greeting = dialog.locator('#translation-chatbot_greeting_prompt')
      await expect(greeting).toBeVisible()
      await expect(dialog.getByRole('tab', { name: 'Order' })).toBeVisible()

      // The Sheet is behind the dialog and neither the dialog nor its portal is inert.
      await expect(sheet).toBeAttached()
      expect(await dialog.evaluate(node => ({
        inertAncestor: Boolean(node.closest('[inert]')),
        pointerEvents: getComputedStyle(node).pointerEvents,
        ariaHiddenAncestor: Boolean(node.closest('[aria-hidden="true"]'))
      }))).toEqual({ inertAncestor: false, pointerEvents: 'auto', ariaHiddenAncestor: false })

      // Chat facsimile: the WhatsApp wallpaper resolves from --od-x-whatsapp-wallpaper to a colour, not to nothing.
      const chat = await page.evaluate(() => {
        const token = getComputedStyle(document.documentElement).getPropertyValue('--od-x-whatsapp-wallpaper').trim()
        const dialogNode = document.querySelector('.odc-wat-dialog')
        const bubble = [...dialogNode.querySelectorAll('button')].find(button => /^Preview /.test(button.getAttribute('aria-label') || ''))
        // ChatBody is the scrolling parent of the bubbles; PhoneFrame is its parent's parent.
        const body = bubble.parentElement.parentElement
        const frame = body.parentElement
        const bodyStyle = getComputedStyle(body)
        const frameStyle = getComputedStyle(frame)
        const bubbleStyle = getComputedStyle(bubble)
        return {
          token,
          bodyBackground: bodyStyle.backgroundColor,
          bodyPadding: bodyStyle.paddingLeft,
          panelPadding: getComputedStyle(body.firstElementChild).paddingLeft,
          panelGap: getComputedStyle(body.firstElementChild).rowGap,
          bodyOverflowY: bodyStyle.overflowY,
          frameBorder: frameStyle.borderTopWidth,
          frameRadius: frameStyle.borderTopLeftRadius,
          frameWidth: frame.getBoundingClientRect().width,
          bubbleBackground: bubbleStyle.backgroundColor,
          bubbleRadius: bubbleStyle.borderTopLeftRadius,
          bubblePadding: bubbleStyle.paddingLeft
        }
      })
      expect(chat.token, 'the wallpaper token is defined').not.toBe('')
      expect(chat.bodyBackground, 'chat wallpaper resolves to the token colour').toBe('rgb(234, 225, 216)')
      expect(parseFloat(chat.bodyPadding)).toBeGreaterThan(0)
      expect(chat.bodyOverflowY).toMatch(/auto|scroll/)
      expect(parseFloat(chat.frameBorder), 'phone frame border').toBeGreaterThan(0)
      expect(parseFloat(chat.frameRadius), 'phone frame radius').toBeGreaterThan(0)
      expect(chat.frameWidth, 'phone frame fits the viewport').toBeLessThanOrEqual(viewport.width)
      expect(chat.bubbleBackground, 'incoming bubble has its own colour').not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/)
      expect(chat.bubbleBackground).not.toBe(chat.bodyBackground)
      expect(parseFloat(chat.bubbleRadius)).toBeGreaterThan(0)
      expect(parseFloat(chat.bubblePadding)).toBeGreaterThan(0)

      // The brand name in the phone header takes the header's own text colour (not the dark `.odc-overlay-body strong` of the dialog).
      const header = await dialog.locator('strong', { hasText: BRAND.name }).last().evaluate(node => {
        const bar = node.closest('div').parentElement
        return { name: getComputedStyle(node).color, text: getComputedStyle(bar).color, background: getComputedStyle(bar).backgroundColor }
      })
      expect(header.name, 'brand name colour is the header text colour').toBe(header.text)
      expect(header.name, 'header text is the WhatsApp white, not the dark body ink').toBe('rgb(255, 255, 255)')
      expect(header.background, 'header bar is the WhatsApp green').toBe('rgb(7, 94, 84)')
      const dialogBox = await dialog.boundingBox()
      expect(dialogBox.width, 'dialog fits the viewport width').toBeLessThanOrEqual(viewport.width)
      await expectInsideViewport(dialog, page, 'translations dialog')
      await expectNoSidewaysScroll(page, ['.odc-wat-dialog', '.odc-wat-dialog .odc-overlay-body', '.odc-wat'], `${name} translations dialog`)
      await shot(page, testInfo, `whatsapp-translations-dialog-${name}`)

      // Clicks inside the dialog land while it is open over the Sheet: switch phase, then focus, type and save.
      await dialog.getByRole('tab', { name: 'Order' }).click()
      await expect(dialog.getByRole('tab', { name: 'Order' })).toHaveAttribute('aria-selected', 'true')
      await expect(dialog.locator('#translation-chatbot_order_type_prompt')).toBeVisible()
      await dialog.getByRole('tab', { name: 'Greeting' }).click()
      await expect(dialog.getByRole('tab', { name: 'Greeting' })).toHaveAttribute('aria-selected', 'true')

      const save = dialog.getByRole('button', { name: 'Save translations' })
      await expect(save).toBeDisabled()
      await greeting.click()
      await expect(greeting).toBeFocused()
      await greeting.fill('Hi there, how can we help?')
      await expect(save).toBeEnabled()
      // The facsimile follows the field: the edited text is in the chat.
      await expect(dialog.getByRole('button', { name: 'Preview Greeting prompt' })).toContainText('Hi there, how can we help?')
      await expect(dialog.getByText('Custom', { exact: true })).toBeVisible()
      await save.scrollIntoViewIfNeeded()
      await save.click()
      await expect(dialog.getByText('Translations saved')).toBeVisible()
      await expect(save).toBeDisabled()
      await expectNoSidewaysScroll(page, ['.odc-wat-dialog', '.odc-wat-dialog .odc-overlay-body', '.odc-wat'], `${name} translations dialog after save`)

      // Closing returns to a live Sheet: its controls still take clicks, and nothing was left inert.
      await dialog.getByRole('button', { name: 'Close' }).click()
      await expect(dialog).toBeHidden()
      await expect(sheet).toBeVisible()
      expect(await sheet.evaluate(node => Boolean(node.closest('[inert]')))).toBe(false)
      await sheet.getByRole('combobox', { name: 'Branch selection' }).selectOption('marketplace')
      await expect(sheet.getByRole('combobox', { name: 'Branch selection' })).toHaveValue('marketplace')

      expectCleanRun(run, [
        {
          method: 'PATCH',
          path: `/ai/agents/${BOT_ID}/translations`,
          query: { catalog: 'chatbot', locale: 'en' },
          body: { translations: { en: { chatbot_greeting_prompt: 'Hi there, how can we help?' } } }
        }
      ])
    })
  })
}
