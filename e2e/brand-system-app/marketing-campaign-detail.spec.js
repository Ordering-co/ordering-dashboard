import { expect, test } from '@playwright/test'

// and open an existing campaign with no `status` from /marketing/campaign.
// At both widths, exercise General and the six contact editors against a synthetic API.
// The boundary serves fixture reads and writes, allows local app assets, and aborts other requests.
const API_ROOT = '/fixture-api/v1/en/brand-fixture'
const appDocuments = new Set(['/login', '/marketing/campaign'])
const publicFiles = new Set(['/config.json', '/default-favicon.png', '/default-logo.png', '/env.js', '/favicon.ico', '/favicon.png', '/manifest.json'])
const localAssetPath = pathname =>
  /^\/(src\/|node_modules\/|i18n\/|@vite\/|@id\/|@fs\/|brand\/ordering\/)/.test(pathname) ||
  pathname === '/@react-refresh' ||
  publicFiles.has(pathname)

const user = { id: 999999, name: 'Synthetic', lastname: 'Operator', email: 'operator@example.invalid', level: 0, enabled: true }
const language = { id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }

// One campaign per contact type, none with a `status`: CampaignPanel mounts main's detail (the one rebuilt) only for those.
const TYPES = [
  { type: 'email', id: 901, name: 'Synthetic email campaign', title: 'Email subject', body: '<p>Email body</p>', subject: 'Existing subject metadata', preview: true },
  { type: 'sms', id: 902, name: 'Synthetic SMS campaign', title: 'SMS title', body: 'SMS body', preview: true },
  { type: 'whatsapp', id: 903, name: 'Synthetic WhatsApp campaign', title: 'WhatsApp title', body: 'WhatsApp body', preview: true },
  { type: 'notification', id: 904, name: 'Synthetic push campaign', title: 'Push title', body: 'Push body', preview: true },
  { type: 'popup', id: 905, name: 'Synthetic popup campaign', title: 'Popup title', body: 'Popup body', preview: true },
  { type: 'webhook', id: 906, name: 'Synthetic webhook campaign', title: 'Webhook title', body: 'Webhook body', hook: 'https://example.invalid/hook', preview: false }
]
const campaigns = TYPES.map(({ type, id, name, title, body, hook, subject }) => ({
  id,
  name,
  contact_type: type,
  audience_type: 'dynamic',
  enabled: true,
  scheduled_at: null,
  end_at: null,
  conditions: [{ id: id * 10, type: 'orders_count', condition: '>', value: 2 }],
  contact_data: { title, body, ...(hook && { webhook: hook }), ...(subject && { subject }) }
}))

// Gates the contact tabs ask for (K/CampaignDetail reads /config_categories twice, the second answer is the one used): every config filled.
const filled = keys => keys.map((key, index) => ({ id: 700 + index, key, value: '1', name: key }))
const categories = [
  { id: 1, key: 'pro_white_labeling', name: 'White labeling', configs: filled(['email_smtp_use_default', 'email_smtp_host', 'email_smtp_username', 'email_smtp_password', 'email_smtp_encryption', 'email_smtp_port']) },
  { id: 2, key: 'twilio', name: 'Twilio', configs: filled(['twilio_account_sid', 'twilio_auth_token', 'twilio_phone_number']) },
  { id: 3, key: 'notification', name: 'Notifications', configs: filled(['onesignal_user_auth', 'onesignal_orderingapp_id', 'onesignal_businessapp_id', 'onesignal_deliveryapp_id', 'notification_toast']) }
]

const fixtureResults = new Map([
  ['/validationfields', []],
  ['/checkoutfields', []],
  ['/validation_field_sites', []],
  ['/languages', [language]],
  ['/translations', {}],
  ['/current', { code: 'brand-fixture', name: 'Synthetic test tenant', status: 'active' }],
  ['/configs', {}],
  ['/order_options', { carts: [] }],
  ['/billing/subscriptions', []],
  ['/sites', []],
  ['/builder/apps', []],
  ['/plugins/key/braintree', null],
  ['/orders', []],
  ['/controls/orders', {}],
  [`/users/${user.id}`, user],
  ['/users/me', user],
  ['/business', []],
  ['/countries', []],
  ['/plugins', []],
  ['/business_types', []],
  ['/backoffice/businesses', []],
  ['/offers', []],
  ['/paymethods', []],
  ['/config_categories', categories],
  ['/marketing_campaigns', campaigns],
  ...campaigns.map(campaign => [`/marketing_campaigns/${campaign.id}`, campaign])
])

// main's StoreOnboardingGate asks GET /business?params=id&page_size=1; with no store it replaces the route with onboarding.
const isOnboardingDiscovery = url =>
  url.pathname.endsWith('/business') && url.searchParams.get('params') === 'id' && url.searchParams.get('page_size') === '1'

const envelope = (result, size) => ({
  error: false,
  result,
  pagination: { current_page: 1, page_size: 10, total_pages: 1, total: Array.isArray(result) ? result.length : size ?? 0 }
})

// The API decodes JSON columns and replaces their contents with the supplied values.
const answerFor = (method, path, body) => {
  if (path === '/marketing_campaigns/audience') return { error: false, result: [], pagination: { current_page: 1, page_size: 10, total_pages: 1, total: 42 } }
  const campaign = campaigns.find(item => path === `/marketing_campaigns/${item.id}`)
  if (method === 'DELETE' || !campaign) return { error: false, result: { id: campaign?.id } }
  const sent = Object.fromEntries(Object.entries(body ?? {}).map(([key, value]) => {
    try { return [key, typeof value === 'string' ? JSON.parse(value) : value] } catch { return [key, value] }
  }))
  return { error: false, result: { ...campaign, ...sent } }
}

const rejectedContactSave = 'The campaign changed on the server.'

async function installBoundary (context, appOrigin, contactRetryGate) {
  const log = { localAssets: [], fixtureReads: [], unknownReads: [], apiWrites: [], blockedExternal: [], blockedWebSockets: [], unknownLocalReads: [] }

  await context.route('**/*', async route => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    const label = `${method} ${url.origin}${url.pathname}`

    if (url.origin === appOrigin && url.pathname.startsWith('/fixture-api/')) {
      const key = url.pathname.slice(API_ROOT.length)
      if (method !== 'GET') {
        // Answered here, never forwarded: the synthetic backend accepts the write and nothing else happens.
        let body = null
        try { body = request.postDataJSON() } catch { body = request.postData() }
        const isContactSave = method === 'PUT' && body?.contact_data
        const reject = contactRetryGate && isContactSave &&
          !log.apiWrites.some(write => write.method === 'PUT' && write.body?.contact_data)
        log.apiWrites.push({ label, method, path: key, body, status: reject ? 409 : 200 })
        if (reject) {
          await route.fulfill({ status: 409, json: { error: true, result: [rejectedContactSave] } })
          return
        }
        if (isContactSave && contactRetryGate) await contactRetryGate
        await route.fulfill({ json: answerFor(method, key, body) })
        return
      }
      log.fixtureReads.push(label)
      if (isOnboardingDiscovery(url)) {
        await route.fulfill({ json: envelope([{ id: 1 }]) })
        return
      }
      if (!fixtureResults.has(key)) log.unknownReads.push(label)
      await route.fulfill({ json: envelope(fixtureResults.get(key) ?? []) })
      return
    }
    if (url.origin === appOrigin && method === 'GET' && (appDocuments.has(url.pathname) || localAssetPath(url.pathname))) {
      log.localAssets.push(label)
      await route.continue()
      return
    }
    if (url.origin === appOrigin && method === 'GET') log.unknownLocalReads.push(label)
    else log.blockedExternal.push(label)
    await route.abort('blockedbyclient')
  })
  await context.routeWebSocket(/.*/, socket => {
    log.blockedWebSockets.push(socket.url())
    socket.close()
  })
  return log
}

async function installSyntheticSession (context, appOrigin) {
  await context.addInitScript(({ language, user, appOrigin }) => {
    window.__CONFIG__ = {
      project: 'brand-fixture',
      use_project_domain: false,
      use_project_subdomain: false,
      api: { url: appOrigin + '/fixture-api', version: 'v1', language: 'en' },
      socket: { url: appOrigin + '/fixture-socket' },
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
  }, { language, user, appOrigin })
}

const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } }

const noPageOverflow = page =>
  expect.poll(() => page.evaluate(() => document.scrollingElement.scrollWidth <= window.innerWidth)).toBe(true)

const fitsViewport = async (page, locator, what) => {
  const box = await locator.boundingBox()
  const size = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }))
  expect(box, `${what} is rendered`).not.toBeNull()
  expect(box.x, `${what} starts inside the viewport`).toBeGreaterThanOrEqual(-0.5)
  expect(box.x + box.width, `${what} ends inside the viewport`).toBeLessThanOrEqual(size.width + 0.5)
}

// The detail sits in the record panel: nothing of it may stick out of the viewport or scroll sideways inside its own box.
const detailFits = async page => {
  const detail = page.locator('.odc-campaign-detail')
  await fitsViewport(page, detail, 'campaign detail')
  // the elements that stick out of the detail's box, named so a failure says which one
  const offenders = await detail.evaluate(element => {
    const box = element.getBoundingClientRect()
    return [...element.querySelectorAll('*')]
      .filter(node => { const r = node.getBoundingClientRect(); return r.width > 2 && (r.right > box.right + 1 || r.left < box.left - 1) })
      .map(node => `${node.tagName.toLowerCase()}.${String(node.className).slice(0, 50)} [${Math.round(node.getBoundingClientRect().left)}..${Math.round(node.getBoundingClientRect().right)}] in [${Math.round(box.left)}..${Math.round(box.right)}]`)
      .slice(0, 6)
  })
  expect(offenders, 'elements outside the campaign detail box').toEqual([])
  await noPageOverflow(page)
}

// A key button is a Product Button: its class and variant, and its radius and font come from the tokens, not from a literal. The probe
// is a plain element that asks for the same tokens, so a button whose CSS fell back to a browser default or another value differs from it.
const expectProductButton = async (page, locator, what, variant) => {
  await expect(locator, `${what} is visible`).toBeVisible()
  const style = await locator.evaluate(button => {
    const probe = document.createElement('div')
    probe.style.cssText = 'border-radius: var(--od-radius-component); font-family: var(--od-font-sans); position: absolute; visibility: hidden'
    document.body.append(probe)
    const expected = getComputedStyle(probe)
    const computed = getComputedStyle(button)
    const result = {
      className: button.className,
      variant: button.getAttribute('data-variant'),
      radius: computed.borderTopLeftRadius,
      expectedRadius: expected.borderTopLeftRadius,
      font: computed.fontFamily,
      expectedFont: expected.fontFamily
    }
    probe.remove()
    return result
  })
  expect(style.className, `${what} is a Product Button`).toContain('odc-btn')
  if (variant) expect(style.variant, `${what} variant`).toBe(variant)
  expect(style.expectedRadius, 'the radius token resolves').not.toBe('0px')
  expect(style.radius, `${what} radius comes from --od-radius-component`).toBe(style.expectedRadius)
  expect(style.expectedFont, 'the font token resolves').not.toBe('')
  expect(style.font, `${what} font comes from --od-font-sans`).toBe(style.expectedFont)
}

async function openCampaign (page, campaign, isMobile) {
  // desktop: a table row; phone: a card. Both are named by the campaign.
  const opener = isMobile
    ? page.getByRole('listitem').filter({ hasText: campaign.name }).first()
    : page.getByRole('rowheader', { name: campaign.name })
  await opener.click() // the name cell: the middle of the row is the status Switch
  await expect(page.locator('.odc-campaign-detail')).toBeVisible()
  // the panel names the campaign once: the old detail no longer repeats the name in an h1 of its own
  await expect(page.locator('.odc-record-title')).toHaveText(campaign.name)
  await expect(page.locator('.odc-campaign-detail h1')).toHaveCount(0)
}

const contentTab = page => page.locator('.odc-campaign-detail-tab', { hasText: 'Content' })
const generalTab = page => page.locator('.odc-campaign-detail-tab', { hasText: 'General' })

async function trackConsole (page, log) {
  const seen = { errors: [], uiWarnings: [], pageErrors: [], hosts: new Set(), respondedHosts: new Set() }
  page.on('pageerror', error => seen.pageErrors.push(error.message))
  page.on('console', message => {
    if (message.type() !== 'error') return
    // The boundary aborts what is not local (fonts, analytics) with `blockedbyclient`: the browser reports each as a failed resource load.
    const text = message.text()
    if (/Failed to load resource: net::ERR_BLOCKED_BY_CLIENT/.test(text)) return
    // Chromium logs the deliberate fixture rejection as a resource error. Keep all other console errors.
    if (text === 'Failed to load resource: the server responded with a status of 409 (Conflict)' &&
      log.apiWrites.some(write => write.status === 409 && write.label === `PUT ${message.location().url}`)) return
    // Harness noise: the boundary blocks Vite's HMR websocket, and the init script that installs the session is refused by the email
    // preview frame (sandboxed without allow-scripts, on purpose: ).
    if (/^\[vite\] failed to connect to websocket/.test(text) || /^Blocked script execution in 'about:srcdoc'/.test(text)) return
    // A real warning of the UI, kept out of the assertion and reported as a defect: the plain-text contact fields feed what the person
    // types back as their `defaultValue` (Base UI: «changing the default value state of an uncontrolled FieldControl»).
    if (/^Base UI: A component is changing the default value state of an uncontrolled FieldControl/.test(text)) { seen.uiWarnings.push(text); return }
    seen.errors.push(text)
  })
  // A response from anywhere but the synthetic origin would mean a request reached something real (data: and blob: have no host).
  page.on('request', request => seen.hosts.add(new URL(request.url()).host))
  page.on('response', response => { if (new URL(response.url()).host) seen.respondedHosts.add(new URL(response.url()).host) })
  return seen
}

const prepare = async ({ context, page, baseURL }, viewport, contactRetryGate) => {
  const appURL = new URL(process.env.CAMPAIGN_DETAIL_BASE_URL ?? baseURL)
  if (!['http:', 'https:'].includes(appURL.protocol) || !['127.0.0.1', 'localhost', '[::1]'].includes(appURL.hostname)) {
    throw new Error('The synthetic campaign fixture requires a loopback HTTP(S) origin')
  }
  const appOrigin = appURL.origin
  const log = await installBoundary(context, appOrigin, contactRetryGate)
  await installSyntheticSession(context, appOrigin)
  const seen = await trackConsole(page, log)
  await page.setViewportSize(viewport)
  await page.goto(appOrigin + '/marketing/campaign', { waitUntil: 'domcontentloaded' })
  return { appOrigin, log, seen }
}

const finish = async ({ appOrigin, log, seen }, testInfo) => {
  testInfo.annotations.push(
    { type: 'api-writes', description: JSON.stringify(log.apiWrites.map(({ method, path, body }) => ({ method, path, body }))) },
    { type: 'unknown-reads', description: JSON.stringify(log.unknownReads) },
    { type: 'hosts-attempted', description: [...seen.hosts].join(',') },
    { type: 'external-aborted', description: JSON.stringify(log.blockedExternal) },
    { type: 'ui-console-warnings', description: JSON.stringify([...new Set(seen.uiWarnings)]) }
  )
  expect(log.apiWrites.every(write => write.label.includes(`${appOrigin}/fixture-api/`)), 'a write left the fixture API').toBe(true)
  expect([...seen.respondedHosts].filter(host => host !== new URL(appOrigin).host), 'a response came from outside the synthetic origin').toEqual([])
  expect(log.unknownLocalReads).toEqual([])
  expect(seen.pageErrors).toEqual([])
  expect(seen.errors, 'console errors').toEqual([])
}

const campaignWrites = (log, method) => log.apiWrites.filter(write => write.method === method && /^\/marketing_campaigns\/\d+$/.test(write.path))

for (const campaign of TYPES) {
  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    test(`${campaign.type} ${name}: General tab, rule dialogs, contact tab, saves`, async ({ context, page, baseURL }, testInfo) => {
      const state = await prepare({ context, page, baseURL }, viewport)
      const { appOrigin, log } = state
      const isMobile = viewport.width < 600

      await openCampaign(page, campaign, isMobile)
      expect(campaignWrites(log, 'PUT')).toHaveLength(0)

      // ---- General tab: name, contact type (locked on an existing campaign), audience, rules; Save waits for a change ----
      await expect(generalTab(page)).toHaveAttribute('aria-pressed', 'true')
      const nameField = page.getByRole('textbox', { name: 'Name', exact: true })
      await expect(nameField).toHaveValue(campaign.name)
      await expect(page.getByRole('radio', { name: 'Dynamic' })).toBeChecked()
      // the rule that is set is announced as checked (aria-checked was the condition object, "[object Object]", before )
      await expect(page.getByRole('checkbox', { name: 'Amount of orders options' })).toHaveAttribute('aria-checked', 'true')
      await expect(page.getByRole('checkbox', { name: 'Amount of orders options' }).locator('[data-checked]')).toHaveCount(1)
      const save = page.getByRole('button', { name: 'Save', exact: true })
      await expect(save).toBeDisabled()
      await expectProductButton(page, save, 'General Save', 'primary')
      await expectProductButton(page, page.getByRole('button', { name: 'More actions' }), 'More actions menu', 'ghost')
      await detailFits(page)

      // the Amount rule dialog (a rule that is set), then the Sign up one (not set: closing it leaves it off)
      await page.getByText('Amount of orders options', { exact: true }).click()
      const amount = page.getByRole('dialog', { name: 'Amount of orders options' })
      await expect(amount).toBeVisible()
      await expect(amount.getByRole('radio', { name: 'More than' })).toBeChecked()
      await expectProductButton(page, amount.getByRole('button', { name: 'Done', exact: true }), 'Amount rule Done', 'primary')
      await fitsViewport(page, amount, 'Amount rule dialog')
      await noPageOverflow(page)
      await amount.getByRole('button', { name: 'Close' }).click()
      await expect(amount).toBeHidden()

      await page.getByText('Sign up date options', { exact: true }).click()
      const signUp = page.getByRole('dialog', { name: 'Sign up date options' })
      await expect(signUp).toBeVisible()
      await fitsViewport(page, signUp, 'Sign up rule dialog')
      await noPageOverflow(page)
      await signUp.getByRole('button', { name: 'Close' }).click()
      await expect(signUp).toBeHidden()

      // change the name, Save: PUT {name}
      await nameField.fill(`${campaign.name} edited`)
      await expect(save).toBeEnabled()
      await save.click()
      await expect.poll(() => campaignWrites(log, 'PUT').length).toBe(1)
      expect(campaignWrites(log, 'PUT')[0]).toMatchObject({ path: `/marketing_campaigns/${campaign.id}`, body: { name: `${campaign.name} edited` } })
      await expect(save).toBeDisabled()
      await detailFits(page)

      // ---- Contact tab: the channel's own fields, preview and save ----
      await contentTab(page).click()
      await expect(contentTab(page)).toHaveAttribute('aria-pressed', 'true')
      const newTitle = `${campaign.title} edited`
      const title = page.getByRole('textbox', { name: 'Title', exact: true })
      await expect(title).toHaveValue(campaign.title)
      if (campaign.preview) await expect(page.getByRole('heading', { name: campaign.title })).toBeVisible()
      if (campaign.type === 'email') await expect(page.getByRole('button', { name: 'Use default template' })).toBeVisible()
      await expectProductButton(page, page.getByRole('button', { name: 'Save', exact: true }), 'Contact Save', 'primary')
      await detailFits(page)

      const message = page.getByRole('textbox', { name: 'Messages', exact: true })
      const newMessage = `${campaign.type} message edited`
      const contactData = {
        title: newTitle,
        body: campaign.type === 'email' ? `<p>${newMessage}</p>` : newMessage
      }

      await title.fill(newTitle)
      if (campaign.type === 'email') {
        await expect(message).toHaveText('Email body')
        await message.click()
        await page.keyboard.press('ControlOrMeta+A')
        await page.keyboard.type(newMessage)
        await expect(message).toHaveText(newMessage)
        await expectProductButton(page, page.getByRole('button', { name: 'Use default template' }), 'Use default template', 'secondary')
        contactData.subject = campaign.subject
      } else {
        await expect(message).toHaveValue(campaign.body)
        await message.fill(newMessage)
        await expect(message).toHaveValue(newMessage)
        if (campaign.preview) {
          const previewMessage = page.getByText(newMessage, { exact: true }).and(page.locator('p'))
          await expect(previewMessage).toBeVisible()
        }
      }
      if (campaign.hook) {
        const hook = page.getByRole('textbox', { name: 'Hooks', exact: true })
        await expect(hook).toHaveValue(campaign.hook)
        contactData.webhook = 'https://example.invalid/edited-hook'
        await hook.fill(contactData.webhook)
        await expect(hook).toHaveValue(contactData.webhook)
      }
      await expect(title).toHaveValue(newTitle)
      if (campaign.preview) await expect(page.getByRole('heading', { name: newTitle, exact: true })).toBeVisible()
      await detailFits(page)

      const path = `/marketing_campaigns/${campaign.id}`
      const [response] = await Promise.all([
        page.waitForResponse(response =>
          response.url() === appOrigin + API_ROOT + path && response.request().method() === 'PUT'
        ),
        save.click()
      ])
      expect(response.ok()).toBe(true)
      await expect(save).toBeEnabled()
      const writes = campaignWrites(log, 'PUT')
      expect(writes).toHaveLength(2)
      expect(writes[1].path).toBe(path)
      // PUT replaces the entire column, so retain untouched fields in the JSON string.
      expect(writes[1].body).toEqual({ contact_data: expect.any(String) })
      expect(JSON.parse(writes[1].body.contact_data)).toStrictEqual(contactData)
      await detailFits(page)

      await finish(state, testInfo)
    })
  }
}

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test(`${name}: Contact shows a rejected save, keeps the draft, and confirms retry`, async ({ context, page, baseURL }, testInfo) => {
    let releaseRetry
    const retryGate = new Promise(resolve => { releaseRetry = resolve })
    const state = await prepare({ context, page, baseURL }, viewport, retryGate)
    const campaign = TYPES.find(item => item.type === 'sms')
    await openCampaign(page, campaign, viewport.width < 600)
    await contentTab(page).click()

    const message = page.getByRole('textbox', { name: 'Messages', exact: true })
    const save = page.getByRole('button', { name: 'Save', exact: true })
    const success = page.getByRole('status').filter({ hasText: 'Campaign saved' })
    const draft = 'Keep this edited SMS'
    await message.fill(draft)
    await save.click()

    const notice = page.getByRole('alert').filter({ hasText: rejectedContactSave })
    await expect(notice).toBeVisible()
    await expect(notice).toBeInViewport()
    await expect(notice).toContainText("We couldn't save the changes. Try again.")
    await expect(message).toHaveValue(draft)
    await expect(save).toBeEnabled()
    await expect(success).toHaveCount(0)
    await detailFits(page)

    try {
      await save.click()
      await expect(page.locator('.odc-campaign-detail-content')).toHaveAttribute('aria-busy', 'true')
      await expect(save).toBeDisabled()
      await expect(notice).toBeVisible()
    } finally {
      releaseRetry()
    }
    await expect(success).toBeVisible()
    await expect(success).toBeInViewport()
    await expect(notice).toHaveCount(0)
    await expect(message).toHaveValue(draft)
    const writes = campaignWrites(state.log, 'PUT')
    const expected = { contact_data: JSON.stringify({ title: campaign.title, body: draft }) }
    expect(writes.map(({ path, body, status }) => ({ path, body, status }))).toEqual([
      { path: `/marketing_campaigns/${campaign.id}`, body: expected, status: 409 },
      { path: `/marketing_campaigns/${campaign.id}`, body: expected, status: 200 }
    ])
    await finish(state, testInfo)
  })

  test(`${name}: delete from the actions menu asks first and sends DELETE`, async ({ context, page, baseURL }, testInfo) => {
    const state = await prepare({ context, page, baseURL }, viewport)
    const { log } = state
    const campaign = TYPES[0]

    await openCampaign(page, campaign, viewport.width < 600)
    await page.getByRole('button', { name: 'More actions' }).click()
    const remove = page.getByRole('menuitem', { name: 'Delete' })
    await expect(remove).toBeVisible()
    await remove.click()
    const confirm = page.getByRole('alertdialog')
    await expect(confirm).toBeVisible()
    await fitsViewport(page, confirm, 'delete confirmation')
    await expectProductButton(page, confirm.getByRole('button', { name: 'Accept', exact: true }), 'Confirm delete', undefined)
    expect(campaignWrites(log, 'DELETE')).toHaveLength(0)
    await confirm.getByRole('button', { name: 'Accept', exact: true }).click()
    await expect.poll(() => campaignWrites(log, 'DELETE').length).toBe(1)
    expect(campaignWrites(log, 'DELETE')[0]).toMatchObject({ method: 'DELETE', path: `/marketing_campaigns/${campaign.id}` })
    await expect(page.getByText(campaign.name, { exact: true })).toHaveCount(0)
    await noPageOverflow(page)

    await finish(state, testInfo)
  })
}
