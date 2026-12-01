import { expect, test } from '@playwright/test'

// (/connect/whatsapp-bots on tokens and Product) and (/connect/delivery-services, DoorDash setup guide
// frame height on --od-x-setup-guide-height). Same network boundary as l4-c2-whatsapp-brand-create.spec.js: fixtures only, the
// writes of each flow intercepted and asserted, everything else blocked. The origin comes from BRAND_HARNESS_PORT.
const APP_ORIGIN = `http://127.0.0.1:${process.env.BRAND_HARNESS_PORT ?? 5182}`
// A synthetic https origin for the setup-guide iframe (DoordashContent only draws https on the plugin root's origin).
const GUIDE_ORIGIN = 'https://guide.example.invalid'
const appDocuments = new Set(['/login', '/stores/list', '/connect/whatsapp-bots', '/connect/delivery-services'])
const publicFiles = new Set(['/config.json', '/default-favicon.png', '/default-logo.png', '/env.js', '/favicon.ico', '/favicon.png', '/manifest.json'])
const localAssetPath = pathname =>
  /^\/(src\/|node_modules\/|i18n\/|@vite\/|@id\/|@fs\/|brand\/ordering\/)/.test(pathname) ||
  pathname === '/@react-refresh' ||
  publicFiles.has(pathname)

const user = { id: 999999, name: 'Synthetic', lastname: 'Operator', email: 'operator@example.invalid', level: 0, enabled: true }
const language = { id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }

const page1 = (total, pageSize, current) => ({ current_page: current, page_size: pageSize, total_pages: Math.max(1, Math.ceil(total / pageSize)), total })
const emptyList = { error: false, result: [], pagination: page1(0, 10, 1) }
const agent = (id, enabled, phone, franchiseId) => ({
  id,
  provider: 'whatsapp',
  provider_type: 'chat_bot',
  franchise_id: franchiseId,
  enabled,
  provider_settings: phone ? { country_code: '1', phone_number: phone } : {}
})
const brands = [
  { id: 11, name: 'Pizza Hat', logo: null },
  { id: 12, name: 'Burger Palace', logo: null },
  { id: 13, name: 'Taco Stand', logo: null }
]
// 12 bots in two pages (page size 10) for the pagination scenario; the first three are the ones a short list shows.
const firstPage = [agent(101, true, '5551234567', 11), agent(102, false, '5557654321', 12), agent(103, true, null, 13)]
const doordash = {
  id: 1,
  name: 'DoorDash',
  logo: null,
  enabled: true,
  plugin_id: 10,
  plugin_root: GUIDE_ORIGIN,
  driver_groups: [{ id: 5 }],
  plugin: {
    id: 10,
    key: 'doordash',
    root: GUIDE_ORIGIN,
    links: JSON.stringify({ info_setup: '/guides/setup/@{project_code}' })
  }
}
const pluginConfigs = [{ id: 71, key: 'doordash_client_id', value: 'synthetic', type: 'text', name: 'Client ID', description: 'Client ID' }]

const isOnboardingDiscovery = url =>
  url.pathname.endsWith('/business') && url.searchParams.get('params') === 'id' && url.searchParams.get('page_size') === '1'

async function installBoundary (context, scenario) {
  const log = { unknownLocalReads: [], blockedWrites: [], blockedExternal: [], agentPages: [] }
  const writes = []

  await context.route('**/*', async route => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    const label = `${method} ${url.origin}${url.pathname}`

    if (url.origin === GUIDE_ORIGIN && method === 'GET') {
      await route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>guide</title><p>Synthetic guide</p>' })
      return
    }
    if (url.origin === APP_ORIGIN && url.pathname.startsWith('/fixture-api/')) {
      const path = url.pathname
      if (method === 'PUT' && /\/ai\/agents\/\d+$/.test(path)) {
        const body = request.postDataJSON()
        writes.push({ method, path: path.replace(/^.*\/ai\//, '/ai/'), body })
        await route.fulfill({ json: { error: false, result: { id: Number(path.split('/').pop()), ...body } } })
        return
      }
      if (method !== 'GET') {
        log.blockedWrites.push(label)
        await route.abort('blockedbyclient')
        return
      }
      if (isOnboardingDiscovery(url)) {
        await route.fulfill({ json: { error: false, result: [{ id: 1 }], pagination: page1(1, 1, 1) } })
        return
      }
      if (path.endsWith('/ai/agents')) {
        const requested = Number(url.searchParams.get('page') ?? 1)
        log.agentPages.push(requested)
        await route.fulfill({ json: scenario.agents(requested) })
        return
      }
      if (path.endsWith('/franchises')) {
        await route.fulfill({ json: { error: false, result: brands, pagination: page1(brands.length, 10, 1) } })
        return
      }
      if (path.endsWith('/driver_companies')) {
        await route.fulfill({ json: { error: false, result: scenario.companies ?? [] } })
        return
      }
      if (path.endsWith('/drivergroups')) {
        await route.fulfill({ json: { error: false, result: (scenario.companies ?? []).length ? [{ id: 5, business: [], enabled: true }] : [] } })
        return
      }
      if (/\/drivergroups\/5$/.test(path)) {
        await route.fulfill({ json: { error: false, result: { id: 5, name: 'DoorDash group', enabled: true, business: [], autoassign_amount_drivers: 0, orders_group_max_orders: 0, autoassign_autoreject_time: 0 } } })
        return
      }
      if (path.endsWith('/configs') && scenario.companies?.length && /ilike/.test(url.searchParams.get('where') ?? '')) {
        await route.fulfill({ json: { error: false, result: pluginConfigs } })
        return
      }
      await route.fulfill({ json: emptyList })
      return
    }
    if (url.origin === APP_ORIGIN && method === 'GET' && (appDocuments.has(url.pathname) || localAssetPath(url.pathname))) {
      await route.continue()
      return
    }
    if (url.origin === APP_ORIGIN && method === 'GET') log.unknownLocalReads.push(label)
    else if (method !== 'GET') log.blockedWrites.push(label)
    else log.blockedExternal.push(label)
    await route.abort('blockedbyclient')
  })
  await context.routeWebSocket(/.*/, socket => socket.close())
  return { log, writes }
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

// What the browser reports on its own for a request this boundary blocks on purpose is not a product error.
// The websocket is blocked too (routeWebSocket), so Vite's HMR client says it cannot connect.
const isBlockedNoise = text => /ERR_BLOCKED_BY_CLIENT|\[vite\] failed to connect to websocket/.test(text)

function watchConsole (page) {
  const errors = []
  page.on('console', message => { if (message.type() === 'error' && !isBlockedNoise(message.text())) errors.push(`console: ${message.text()}`) })
  page.on('pageerror', error => errors.push(`pageerror: ${error.message}`))
  return errors
}

// A token's value as the browser resolves it for the property that uses it (a length for the page gutter).
const resolveToken = (page, token, property = 'padding-inline-start') => page.evaluate(({ name, property }) => {
  const probe = document.createElement('div')
  probe.style.cssText = `position:absolute;visibility:hidden;${property}:var(${name})`
  document.body.appendChild(probe)
  const value = getComputedStyle(probe).getPropertyValue(property)
  probe.remove()
  return value
}, { name: token, property })

const overflow = (page, selector) => page.evaluate(sel => {
  const root = document.documentElement
  const node = sel ? document.querySelector(sel) : null
  return { document: root.scrollWidth - root.clientWidth, node: node ? node.scrollWidth - node.clientWidth : null }
}, selector)

async function expectNoOverflow (page, selector) {
  const result = await overflow(page, selector)
  expect(result.document, 'document has no horizontal overflow').toBeLessThanOrEqual(0)
  if (selector) expect(result.node, `${selector} has no horizontal overflow`).toBeLessThanOrEqual(0)
}

async function expectProductList (page, viewport, frameSelector, options = {}) {
  const frame = page.locator(frameSelector)
  await expect(frame).toHaveClass(/odc-root/)
  const gutter = await resolveToken(page, viewport.width <= 767 ? '--od-x-page-gutter-mobile' : '--od-x-page-gutter')
  expect(gutter).not.toBe('0px')
  const frameStyle = await frame.evaluate(node => {
    const style = getComputedStyle(node)
    return { start: style.paddingInlineStart, end: style.paddingInlineEnd, top: style.paddingTop }
  })
  expect(frameStyle.start).toBe(gutter)
  expect(frameStyle.end).toBe(gutter)
  const table = frame.locator('table.odc-table')
  if (options.cards) return // a phone gets RecordCards, not a table
  await expect(table).toBeVisible()
  // body rows: height from --od-x-row-comfortable; first cell (the row header) and last cell start/end on the page gutter
  const rowHeight = await resolveToken(page, '--od-x-row-comfortable', 'block-size')
  expect(rowHeight).not.toBe('0px')
  const row = table.locator('tbody tr').first()
  const cells = await row.evaluate(node => {
    const all = [...node.children].map(cell => getComputedStyle(cell))
    const first = all[0]
    const last = all[all.length - 1]
    return { height: node.firstElementChild.getBoundingClientRect().height, start: first.paddingInlineStart, end: last.paddingInlineEnd, fontSize: first.fontSize, color: first.color }
  })
  expect(cells.height).toBeGreaterThanOrEqual(parseFloat(rowHeight))
  // data-table.css puts the desktop page gutter on the first/last cell at every width (the frame has the mobile one)
  const cellGutter = await resolveToken(page, '--od-x-page-gutter')
  expect(cells.start).toBe(cellGutter)
  expect(cells.end).toBe(cellGutter)
  expect(cells.fontSize).not.toBe('0px')
}

const viewports = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } }

async function openPage (context, page, viewport, scenario, path) {
  const boundary = await installBoundary(context, scenario)
  await installSyntheticSession(context)
  const errors = watchConsole(page)
  await page.setViewportSize(viewport)
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  return { ...boundary, errors }
}

function expectCleanBoundary ({ log, errors }) {
  expect(errors, 'no console errors or page errors').toEqual([])
  expect(log.unknownLocalReads, 'only explicit application documents and local assets may reach Vite').toEqual([])
  expect(log.blockedWrites, 'no write outside the ones the flow intercepts').toEqual([])
}

// A phone gets RecordCards (nothing sideways, the switch and the test button in reach); a wider screen gets the table.
const botRows = (page, viewport) => viewport.width <= 767
  ? page.locator('.odc-wab-frame .odc-wab-cards .odc-order-card')
  : page.locator('.odc-wab-frame table.odc-table tbody tr')

// Visible, fully inside the viewport horizontally, and the element under its own centre (not clipped by a scroller or covered)
async function expectReachable (locator, page, what) {
  await expect(locator, `${what} visible`).toBeVisible()
  const box = await locator.boundingBox()
  expect(box.x, `${what} left edge`).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width, `${what} right edge`).toBeLessThanOrEqual(page.viewportSize().width)
  expect(await locator.evaluate(node => {
    const rect = node.getBoundingClientRect()
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
    return Boolean(hit) && node.contains(hit)
  }), `${what} is the element under its own centre`).toBe(true)
}

for (const [name, viewport] of Object.entries(viewports)) {
  const phone = viewport.width <= 767
  test(`${name} bots list: Product ${phone ? 'cards' : 'table'}, toggle PUT and pagination`, async ({ context, page }, testInfo) => {
    const requested = []
    const scenario = {
      agents: pageNumber => {
        requested.push(pageNumber)
        return pageNumber === 1
          ? { error: false, result: firstPage, pagination: page1(12, 10, 1) }
          : { error: false, result: [agent(111, true, '5550001111', 11), agent(112, true, '5550002222', 12)], pagination: page1(12, 10, 2) }
      }
    }
    const run = await openPage(context, page, viewport, scenario, '/connect/whatsapp-bots')

    const frame = page.locator('.odc-wab-frame')
    const rows = botRows(page, viewport)
    await expect(rows).toHaveCount(3, { timeout: 90000 })
    await expect(page.getByRole('heading', { name: 'WhatsApp bots' })).toBeVisible()
    await expect(frame.getByText('Pizza Hat', { exact: true })).toBeVisible()
    await expect(frame.getByText('WhatsApp bot #101')).toBeVisible()
    await expect(frame.locator('.odc-wab-phone').first()).toBeVisible()
    await expect(frame.getByText('No number yet')).toBeVisible()
    await expect(frame.locator('.odc-switch')).toHaveCount(3)
    await expectProductList(page, viewport, '.odc-wab-frame', { cards: phone })
    await expectNoOverflow(page, '.odc-wab-frame')
    if (phone) {
      // cards: no table, no sideways scroller, and the switch and the test button of every card are in reach
      await expect(frame.locator('table.odc-table')).toHaveCount(0)
      for (const card of await rows.all()) await expectReachable(card.getByRole('switch'), page, 'card switch')
      const tests = frame.getByRole('button', { name: 'Test WhatsApp Agent' })
      await expect(tests).toHaveCount(2) // only the bots with a number (101 and 102)
      for (const button of await tests.all()) await expectReachable(button, page, 'card test button')
    } else {
      // the table scrolls inside its own container (not a page overflow); how much is out of view is reported, not asserted
      const scroll = await frame.locator('.odc-table-scroll').evaluate(node => ({ scroll: node.scrollWidth, client: node.clientWidth }))
      testInfo.annotations.push({ type: 'table-scroll-width', description: `${scroll.scroll} of ${scroll.client}` })
    }
    await page.screenshot({ path: testInfo.outputPath(`whatsapp-bots-list-${name}.png`), fullPage: true })

    // toggle bot 101 (enabled) off: PUT /ai/agents/101 with { enabled: false } and nothing else
    const toggle = rows.filter({ hasText: 'WhatsApp bot #101' }).getByRole('switch')
    await expect(toggle).toHaveAttribute('aria-checked', 'true')
    await toggle.click()
    await expect.poll(() => run.writes.length).toBe(1)
    expect(run.writes[0]).toEqual({ method: 'PUT', path: '/ai/agents/101', body: { enabled: false } })
    await expect(toggle).toHaveAttribute('aria-checked', 'false')

    // pagination: Next page asks for page 2 and shows its rows
    const next = page.getByRole('button', { name: 'Next page' })
    await expect(next).toBeEnabled()
    await next.click()
    await expect.poll(() => run.log.agentPages).toContain(2)
    await expect(frame.getByText('WhatsApp bot #111')).toBeVisible()
    await expect(rows).toHaveCount(2)
    await expectNoOverflow(page, '.odc-wab-frame')
    expect(run.writes).toHaveLength(1)
    expectCleanBoundary(run)
  })

  test(`${name} bots list: empty state`, async ({ context, page }, testInfo) => {
    const run = await openPage(context, page, viewport, { agents: () => emptyList }, '/connect/whatsapp-bots')
    const empty = page.locator('.odc-state')
    await expect(empty).toBeVisible({ timeout: 90000 })
    await expect(empty.getByText('There are no WhatsApp bots yet.')).toBeVisible()
    await expect(page.locator('table.odc-table')).toHaveCount(0)
    // the page header offers «Add WhatsApp bot» and so does the empty state, with the same handler
    await expect(page.getByRole('button', { name: 'Add WhatsApp bot' })).toHaveCount(2)
    const emptyAdd = empty.getByRole('button', { name: 'Add WhatsApp bot' })
    await expect(emptyAdd).toBeVisible()
    const style = await empty.evaluate(node => { const s = getComputedStyle(node); return { color: s.color, paddingBlock: s.paddingBlockStart } })
    expect(style.color).not.toBe('')
    await expectNoOverflow(page, '.odc-wab-frame')
    await page.screenshot({ path: testInfo.outputPath(`whatsapp-bots-empty-${name}.png`), fullPage: true })
    // the empty state's action opens the add panel
    await emptyAdd.click()
    await expect(page.locator('#whatsapp_bot_create')).toBeVisible()
    await expect(page.locator('#whatsapp_bot_create').getByRole('heading', { name: 'Add WhatsApp bot' })).toBeVisible()
    expectCleanBoundary(run)
    expect(run.writes).toEqual([])
  })

  test(`${name} bots list: test dialog (QR) opens and closes`, async ({ context, page }, testInfo) => {
    const scenario = { agents: () => ({ error: false, result: firstPage, pagination: page1(3, 10, 1) }) }
    const run = await openPage(context, page, viewport, scenario, '/connect/whatsapp-bots')
    await expect(botRows(page, viewport)).toHaveCount(3, { timeout: 90000 })
    // only the bots with a number get the button (101 and 102)
    await expect(page.getByRole('button', { name: 'Test WhatsApp Agent' })).toHaveCount(2)
    await page.getByRole('button', { name: 'Test WhatsApp Agent' }).first().click()

    const dialog = page.getByRole('dialog', { name: 'Test WhatsApp Agent' })
    await expect(dialog).toBeVisible()
    await expect(dialog.locator('svg[title], svg').filter({ has: page.locator('path') }).first()).toBeVisible()
    const link = dialog.getByRole('link', { name: 'Open WhatsApp Link' })
    await expect(link).toHaveAttribute('href', 'https://wa.me/15551234567')
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link).toHaveAttribute('rel', /noopener/)
    await expect(link).toHaveClass(/odc-btn/)
    const box = await dialog.boundingBox()
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width)
    await expectNoOverflow(page, null)
    await expect.poll(() => dialog.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0)
    await page.screenshot({ path: testInfo.outputPath(`whatsapp-bots-test-dialog-${name}.png`), fullPage: true })

    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(dialog).toBeHidden()
    expectCleanBoundary(run)
    expect(run.writes).toEqual([])
  })

  test(`${name} delivery services: loads and the setup guide frame is 400px`, async ({ context, page }, testInfo) => {
    const run = await openPage(context, page, viewport, { agents: () => emptyList, companies: [doordash] }, '/connect/delivery-services')

    const frame = page.locator('.odc-dsl-frame')
    const cards = viewport.width <= 767
    if (cards) await expect(frame.locator('.odc-ds-cards .odc-order-card')).toHaveCount(1, { timeout: 90000 })
    else await expect(frame.locator('table.odc-table tbody tr')).toHaveCount(1, { timeout: 90000 })
    await expect(frame.getByText('DoorDash').first()).toBeVisible()
    await expectProductList(page, viewport, '.odc-dsl-frame', { cards })
    await expectNoOverflow(page, '.odc-dsl-frame')
    await page.screenshot({ path: testInfo.outputPath(`delivery-services-list-${name}.png`), fullPage: true })

    // open the DoorDash record (Credentials) and its Setup guide dialog: the iframe is as tall as --od-x-setup-guide-height
    if (cards) await frame.locator('.odc-order-card-link').click()
    else await frame.locator('tbody tr').filter({ hasText: 'DoorDash' }).click()
    const guideButton = page.getByRole('button', { name: 'Setup guide' })
    await expect(guideButton).toBeVisible({ timeout: 90000 })
    await guideButton.click()
    const dialog = page.getByRole('dialog', { name: 'Setup guide' })
    await expect(dialog).toBeVisible()
    const iframe = dialog.locator('iframe')
    await expect(iframe).toHaveAttribute('src', new RegExp(`^${GUIDE_ORIGIN}/guides/setup/brand-fixture$`))
    const token = await resolveToken(page, '--od-x-setup-guide-height')
    expect(token).toBe('400px')
    await expect.poll(async () => (await iframe.boundingBox())?.height).toBe(400)
    expect(await iframe.evaluate(node => getComputedStyle(node).height)).toBe('400px')
    await expect.poll(() => dialog.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0)
    await expectNoOverflow(page, null)
    await page.screenshot({ path: testInfo.outputPath(`delivery-services-guide-${name}.png`), fullPage: true })
    expectCleanBoundary(run)
    expect(run.writes).toEqual([])
  })
}
