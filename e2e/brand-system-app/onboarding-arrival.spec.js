// browser verification of the website-onboarding arrival (Home) on the real app with a stateful in-memory
// API. Own port (4333) and own boundary: every request to the fake API root is answered here, anything else that is not
// the Vite server is aborted and recorded, and no write ever leaves the machine.
//   pnpm exec playwright test -c scripts/brand-system/playwright.app-onboarding-arrival.config.mjs
// A different port needs a config with that baseURL/webServer port and ONBOARDING_ARRIVAL_PORT set to it.
// Screenshots are evidence, not product: they are written only when ONBOARDING_ARRIVAL_SHOTS_DIR points outside the repo.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const PORT = process.env.ONBOARDING_ARRIVAL_PORT || '4333'
const APP_ORIGIN = `http://127.0.0.1:${PORT}`
const ROOT = '/fixture-api/v1/en/brand-fixture'
const SHOTS_DIR = process.env.ONBOARDING_ARRIVAL_SHOTS_DIR
const BUILDER = '/dashboard/builder/products'
const WRITE_METHODS = ['POST', 'PUT', 'DELETE', 'PATCH']

const user = { id: 999999, name: 'Synthetic', lastname: 'Operator', email: 'operator@example.invalid', level: 0, enabled: true }
const language = { id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }

const utcNow = () => new Date().toISOString().slice(0, 19).replace('T', ' ')
const themeValues = color => JSON.stringify({ my_products: { components: { theme_settings: { components: { style: { primary_btn_color: color } } } } } })

// Reads that do not depend on what the owner does. Same set the shared harness answers, plus the support read of the project.
const STATIC_READS = {
  '/validationfields': [],
  '/checkoutfields': [],
  '/validation_field_sites': [],
  '/languages': [language],
  '/translations': {},
  '/current': { code: 'brand-fixture', name: 'Synthetic test tenant', status: 'active' },
  '/current/support': { intercom_allowed: false, dashboard_upgrade_required: false },
  '/order_options': { carts: [] },
  '/billing/subscriptions': [],
  '/builder/apps': [],
  '/plugins/key/braintree': null,
  '/controls/orders': {},
  [`/users/${user.id}`]: user,
  '/users/me': user,
  '/countries': [],
  '/plugins': [],
  '/business_types': [],
  '/backoffice/businesses': [],
  '/offers': [],
  '/config_categories': [],
  '/drivergroups': [],
  '/driver_companies': [],
  '/users': [],
  // What Home's own controller and the shell read around the arrival: all empty, so the zero state is what shows.
  '/billing/subscriptions/upgrade-offer': null,
  '/google_actions/status': {},
  '/ai/agents': [],
  '/reports/sales': [],
  '/reports/orders': [],
  '/reports/orders_status': [],
  '/carts/dashboard': []
}

const matchesWhere = (rows, where) => {
  let conditions = []
  try { conditions = JSON.parse(where || '[]') } catch {}
  const simple = ['id', 'slug', 'business_id', 'is_test']
  const checks = (Array.isArray(conditions) ? conditions : []).filter(c => c && simple.includes(c.attribute) && !Array.isArray(c.value))
  return rows.filter(row => checks.every(c => String(row[c.attribute]) === String(c.value)))
}
const statusesOf = where => {
  const found = []
  const walk = node => {
    if (Array.isArray(node)) return node.forEach(walk)
    if (node && typeof node === 'object') {
      if (node.attribute === 'status' && Array.isArray(node.value)) found.push(...node.value)
      Object.values(node).forEach(walk)
    }
  }
  try { walk(JSON.parse(where || '[]')) } catch {}
  return found
}

/** The whole fake API: stateful, in memory, one instance per test. */
// `siteHost`: the temporal domain the Builder gives the new site; `siteInactive`: the Builder never activates it.
// `storePreview`: api-core has the private store's switch (GET/PUT /store_preview, POST /store_preview/revoke); without it those
// calls are the 404 of an api-core that does not have the endpoint yet, which the arrival tolerates and which is not an unknown call.
// `storePreview: { private: true }` starts the store private (a store that came from the onboarding days ago); `sites` seeds the Builder sites.
// `password` is the preview password the owner can read; `unreadable` is one saved as a hash (has_password, password null).
// `noSite`: the project has no website at all (the marketplace shows its stores without a page link).
const createFakeApi = ({ stores = [], categories = [], products = [], siteHost, siteInactive = false, noSite = false, storePreview = false, sites = [] } = {}) => {
  let nextId = 7000
  const db = {
    stores: stores.map(store => ({ ...store })),
    zones: [],
    payments: [],
    categories: categories.map(row => ({ ...row })),
    products: products.map(row => ({ ...row })),
    orders: [],
    configs: [
      { id: 101, key: 'order_types_allowed', value: '1' },
      { id: 102, key: 'default_order_type', value: 'delivery' }
    ],
    themes: [{ id: 1, site_id: 1, theme_id: 7, values: themeValues('#1D4ED8') }],
    // `domain` + ssl ended is how a live site publishes its address; the dashboard builds the store link from it.
    builder: sites.map(site => ({ ...site })),
    sites: noSite ? [] : [{ id: 1, code: 'website', name: 'Demo website', enabled: true, ssl_process_status: 'ended', domain: 'demo.example.invalid' }],
    paymethods: [
      { id: 11, name: 'Cash', gateway: 'cash', enabled: true },
      { id: 12, name: 'Card on delivery', gateway: 'card_delivery', enabled: true }
    ]
  }
  const writes = []
  // Builder (website) writes are kept apart: they are part of every arrival, not of the menu/store writes the tests count.
  const builderWrites = []
  const unknown = []
  // The private store's switch, token and password as api-core answers them; `previewWrites` are the calls that change it.
  const previewWrites = []
  const preview = { private: storePreview?.private === true, tokens: 1, password: storePreview?.password ?? null, unreadable: storePreview?.unreadable === true }
  const previewReply = () => reply({ private: preview.private, token: `fixture-token-${preview.tokens}`, has_password: preview.unreadable || preview.password !== null, password: preview.password }).json
  let nextBuilderId = 300
  const reply = (result, query) => {
    const body = { error: false, result }
    if (Array.isArray(result)) {
      const page = Number(query?.get('page') || 1)
      const size = Number(query?.get('page_size') || 100)
      const rows = result.slice((page - 1) * size, page * size)
      return { status: 200, json: { ...body, result: rows, pagination: { current_page: page, page_size: size, total_pages: Math.max(1, Math.ceil(result.length / size)), total: result.length, from: rows.length ? (page - 1) * size + 1 : 0, to: (page - 1) * size + rows.length } } }
    }
    return { status: 200, json: body }
  }
  const notFound = () => ({ status: 404, json: { error: true, result: ['unknown synthetic fixture endpoint'] } })
  const find = (rows, id) => rows.find(row => Number(row.id) === Number(id))
  const create = (rows, body, extra = {}) => { const row = { id: ++nextId, ...body, ...extra }; rows.push(row); return row }
  const update = (rows, id, body) => { const row = find(rows, id); return row ? Object.assign(row, body) : null }

  const createOrder = body => {
    const store = find(db.stores, body.business_id)
    const lines = (body.products || []).map(line => {
      const product = find(db.products, line.id)
      return { id: product.id, name: product.name, quantity: line.quantity, price: product.price, total: product.price * line.quantity }
    })
    const subtotal = lines.reduce((sum, line) => sum + line.total, 0)
    return create(db.orders, {
      uuid: `fixture-test-order-${nextId}`,
      status: 0,
      is_test: true,
      business_id: store.id,
      business: { id: store.id, name: store.name, slug: store.slug, logo: null, city: { id: 1, name: 'Austin' } },
      customer: { id: 930001, name: 'Test', lastname: 'Customer', email: 'test.customer@example.invalid', cellphone: '+15125550100', orders_count: 0 },
      driver: null,
      delivery_type: 2,
      created_at: utcNow(),
      delivery_datetime: utcNow(),
      delivery_datetime_utc: utcNow(),
      time_status: 'in_time',
      products: lines,
      summary: { subtotal, subtotal_with_discount: subtotal, discount: 0, tax: 0, service_fee: 0, driver_tip: 0, total: subtotal },
      currency: 'USD',
      logistic_status: 0,
      logistic_attemps: 0,
      priority: 0,
      unread_count: 0,
      unread_general_count: 0,
      unread_direct_count: 0,
      payment_events: []
    })
  }

  const read = (path, query, siteCode) => {
    let m
    if (path === '/frontends/first_load') {
      const site = db.builder.find(site => site.code === siteCode && site.product_status === 'active')
      return reply(site ? { site: { id: site.id }, theme: { values: {} } } : null)
    }
    if (path === '/business') return reply(matchesWhere(db.stores, query.get('where')), query)
    if ((m = path.match(/^\/business\/(\d+)$/))) return find(db.stores, m[1]) ? reply(find(db.stores, m[1])) : notFound()
    if ((m = path.match(/^\/business\/(\d+)\/deliveryzones$/))) return reply(db.zones.filter(z => z.business_id === Number(m[1])), query)
    if ((m = path.match(/^\/business\/(\d+)\/paymethods$/))) return reply(db.payments.filter(p => p.business_id === Number(m[1])).map(p => ({ ...p, paymethod: db.paymethods.find(g => g.id === p.paymethod_id), allowed_order_types: JSON.parse(p.allowed_order_types ?? '[]') })), query)
    if ((m = path.match(/^\/business\/(\d+)\/categories$/))) return reply(matchesWhere(db.categories.filter(c => c.business_id === Number(m[1])), query.get('where')), query)
    if ((m = path.match(/^\/business\/(\d+)\/categories\/(\d+)\/products$/))) return reply(matchesWhere(db.products.filter(p => p.category_id === Number(m[2])), query.get('where')), query)
    if (path === '/paymethods') return reply(db.paymethods, query)
    if (path === '/configs') return reply(db.configs, query)
    if (path === '/sites') return reply(db.sites, query)
    if ((m = path.match(/^\/sites\/(\d+)\/themes$/))) return reply(db.themes, query)
    if (path === '/orders') {
      const statuses = statusesOf(query.get('where'))
      return reply(matchesWhere(db.orders, query.get('where')).filter(order => !statuses.length || statuses.includes(order.status)).sort((a, b) => b.id - a.id), query)
    }
    if ((m = path.match(/^\/orders\/(\d+)$/))) return find(db.orders, m[1]) ? reply(find(db.orders, m[1])) : notFound()
    if ((m = path.match(/^\/orders\/(\d+)\/(messages|metafields)$/))) return reply([], query)
    if (Object.hasOwn(STATIC_READS, path)) return reply(STATIC_READS[path], query)
    return null
  }

  const write = (method, path, body) => {
    let m
    if (method === 'POST') {
      if (path === '/business') return reply(create(db.stores, body))
      if ((m = path.match(/^\/business\/(\d+)$/))) return find(db.stores, m[1]) ? reply(update(db.stores, m[1], body)) : notFound()
      if ((m = path.match(/^\/business\/(\d+)\/deliveryzones$/))) return reply(create(db.zones, body, { business_id: Number(m[1]) }))
      if ((m = path.match(/^\/business\/(\d+)\/paymethods$/))) return reply(create(db.payments, body, { business_id: Number(m[1]) }))
      if ((m = path.match(/^\/business\/(\d+)\/categories$/))) return reply(create(db.categories, body, { business_id: Number(m[1]) }))
      if ((m = path.match(/^\/business\/(\d+)\/categories\/(\d+)\/products$/))) return reply(create(db.products, body, { category_id: Number(m[2]), business_id: Number(m[1]) }))
      if ((m = path.match(/^\/sites\/(\d+)\/themes\/(\d+)$/))) {
        const theme = db.themes.find(row => row.theme_id === Number(m[2]))
        return theme ? reply(Object.assign(theme, body)) : notFound()
      }
      if (path === '/orders/test') {
        if (self.orderFailure) return self.orderFailure
        if (!find(db.stores, body.business_id)) return notFound()
        // api-core takes the test order as cash pickup: refused unless an enabled cash credential allows type 2.
        const cash = db.payments.find(p => p.business_id === body.business_id && p.enabled && db.paymethods.find(g => g.id === p.paymethod_id)?.gateway === 'cash')
        if (!JSON.parse(cash?.allowed_order_types ?? '[]').includes(2)) return { status: 400, json: { error: true, result: ['Enable cash payments in this business to place a test order.'], error_codes: ['orders.test.cash_not_enabled'] } }
        return reply(createOrder(body))
      }
    }
    if (method === 'PUT') {
      const tables = [[/^\/business\/\d+\/deliveryzones\/(\d+)$/, db.zones], [/^\/business\/\d+\/paymethods\/(\d+)$/, db.payments], [/^\/business\/\d+\/categories\/(\d+)$/, db.categories], [/^\/business\/\d+\/categories\/\d+\/products\/(\d+)$/, db.products], [/^\/configs\/(\d+)$/, db.configs], [/^\/orders\/(\d+)$/, db.orders]]
      for (const [pattern, rows] of tables) {
        if ((m = path.match(pattern))) return find(rows, m[1]) ? reply(update(rows, m[1], body)) : notFound()
      }
    }
    return null
  }

  // The Builder "One store" site: in memory, same envelope as the rest.
  const builder = (method, path, query, body) => {
    let m
    if (path === BUILDER && method === 'GET') return reply(db.builder, query)
    if (path === BUILDER && method === 'POST') {
      const id = ++nextBuilderId
      const code = `onestore${id}`
      const site = { id, code, name: body.name, product_type: body.product_type, product_status: 'draft', business_id: null, temporal_domain: siteHost ?? `${code}-market.sites.example.test`, domain: null, settings: {} }
      db.builder.push(site)
      return reply(site)
    }
    if (!(m = path.slice(BUILDER.length).match(/^\/(\d+)(\/.*)?$/))) return null
    const site = find(db.builder, m[1])
    if (!site) return notFound()
    const sub = m[2] ?? ''
    if (!sub && method === 'GET') return reply(site)
    if (!sub && method === 'PUT') return reply(Object.assign(site, body, { settings: { ...site.settings, ...body.settings } }))
    if (sub === '/themes' && method === 'GET') return reply([{ id: 1, theme_id: 1, active: true, values: {} }], query)
    if (/^\/themes\/\d+\/(draft|publish)$/.test(sub)) return reply({})
    if (sub === '/status' && method === 'PUT') return reply(siteInactive ? site : Object.assign(site, { product_status: body.product_status }))
    if (sub === '/domain' && method === 'GET') return reply({ domain: { temporal_domain: site.temporal_domain, own: null } })
    if (sub === '/theme/schema' && method === 'GET') return reply(null)
    return null
  }

  const previewHandle = (method, path, body) => {
    if (!storePreview) return notFound()
    if (method !== 'GET') previewWrites.push({ method, path, body })
    if (self.previewFailure && method !== 'GET') return self.previewFailure
    if (path === '/store_preview/revoke' && method === 'POST') preview.tokens++
    else if (path === '/store_preview' && method === 'PUT') {
      if ('password' in body && body.password !== null && (body.password.length < 8 || body.password.length > 64)) return { status: 400, json: { error: true, result: ['password'], error_codes: ['STORE_PREVIEW_INVALID_PASSWORD'] } }
      if ('private' in body) preview.private = body.private
      if ('password' in body) Object.assign(preview, { password: body.password === '' ? null : body.password, unreadable: false })
    } else if (!(path === '/store_preview' && method === 'GET')) return notFound()
    return { status: 200, json: previewReply() }
  }

  const handle = (method, path, query, body, siteCode) => {
    if (path === '/store_preview' || path === '/store_preview/revoke') return previewHandle(method, path, body)
    const isBuilder = path === BUILDER || path.startsWith(`${BUILDER}/`)
    const response = isBuilder ? builder(method, path, query, body) : method === 'GET' ? read(path, query, siteCode) : write(method, path, body)
    if (method !== 'GET') (isBuilder ? builderWrites : writes).push({ method, path, body })
    if (response) return response
    unknown.push(`${method} ${path}`)
    return notFound()
  }
  // `gate` is set by a test: `{ after, promise, seen }` (see the boundary).
  // `orderFailure` is set by a test: a `{ status, json }` that /orders/test answers instead of taking the order.
  // `previewFailure` is set by a test: a `{ status, json }` that every change of the store's privacy answers instead of being applied.
  // `applied`: what the fixture's markApplied told "Convex" (see the spy in `open`), with the state of the stores at that moment.
  const self = { db, writes, builderWrites, previewWrites, preview, unknown, handle, gate: null, orderFailure: null, previewFailure: null, applied: [] }
  return self
}

/** Boundary: the fake API root and the Vite server are served, everything else is aborted and recorded. */
const installBoundary = async (context, api) => {
  const log = { local: [], apiReads: [], blockedExternal: [], blockedWrites: [], blockedSockets: [], blockedUrls: new Set() }
  await context.route('**/*', async route => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    const label = `${method} ${url.origin}${url.pathname}`
    if (url.origin === APP_ORIGIN && url.pathname.startsWith(`${ROOT}/`)) {
      const path = url.pathname.slice(ROOT.length)
      let body
      if (method !== 'GET') { try { body = request.postDataJSON() } catch { body = null } } else log.apiReads.push(`${url.pathname}${url.search}`)
      // A test can hold the menu writes after `after` of them, to look at the screen in the middle of a long apply.
      if (method === 'POST' && api.gate && /\/categories(\/\d+\/products)?$/.test(path) && api.gate.seen++ >= api.gate.after) await api.gate.promise
      const { status, json } = api.handle(method, path, url.searchParams, body, request.headers()['x-app-x'])
      await route.fulfill({ status, json })
      return
    }
    if (url.origin === APP_ORIGIN && method === 'GET' && !url.pathname.startsWith('/fixture-')) {
      log.local.push(label)
      await route.continue()
      return
    }
    log.blockedUrls.add(request.url())
    if (WRITE_METHODS.includes(method)) log.blockedWrites.push(label)
    else if (url.origin === APP_ORIGIN) log.blockedSockets.push(label)
    else log.blockedExternal.push(label)
    await route.abort('blockedbyclient')
  })
  await context.routeWebSocket(/.*/, socket => {
    log.blockedSockets.push(socket.url())
    socket.close()
  })
  return log
}

const installSession = context => context.addInitScript(({ language, user, port }) => {
  window.__CONFIG__ = {
    project: 'brand-fixture',
    use_project_domain: false,
    use_project_subdomain: false,
    api: { url: `http://127.0.0.1:${port}/fixture-api`, version: 'v1', language: 'en' },
    socket: { url: `http://127.0.0.1:${port}/fixture-socket` },
    billing_url: '',
    google_maps_key: '',
    google_tag_manager: '',
    posthog_api_key: '',
    posthog_analytics_enabled: false
  }
  // A reload inside one tab keeps the walkthrough draft and the chosen fixture: the session is seeded once per tab.
  if (!sessionStorage.getItem('__arrival_seeded')) {
    localStorage.clear()
    sessionStorage.setItem('__arrival_seeded', '1')
  }
  localStorage.setItem('project', 'brand-fixture')
  localStorage.setItem('language', JSON.stringify(language))
  localStorage.setItem('token', 'synthetic-not-a-credential')
  localStorage.setItem('user', JSON.stringify(user))
  // Records whether the arrival (or its skeleton) was ever painted, even for a single frame.
  window.__arrivalSeen = false
  new MutationObserver(() => {
    if (document.querySelector('[data-slot="home-onboarding-arrival"], [data-slot="home-onboarding-pending"], .odc-arrival, .odc-arrival-pending')) window.__arrivalSeen = true
  }).observe(document, { childList: true, subtree: true })
}, { language, user, port: PORT })

const collectConsole = page => {
  const issues = []
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) issues.push({ type: message.type(), text: message.text(), url: message.location().url })
  })
  page.on('pageerror', error => issues.push({ type: 'pageerror', text: error.message, url: '' }))
  return issues
}

// Console lines of the harness itself, proven on plain /home without the feature (see the baseline test): Vite's HMR socket is
// closed by the boundary on purpose, and the synthetic config has no PostHog key.
const HARNESS_NOISE = [
  { text: /^\[vite\] failed to connect to websocket/, url: /\/@vite\/client$/ },
  { text: /No `apiKey` or `client` were provided to `PostHogProvider`/, url: /posthog-js_react\.js/ }
]
const isHarnessNoise = issue => HARNESS_NOISE.some(noise => noise.text.test(issue.text) && noise.url.test(issue.url))
// Also tolerated: Chromium reporting a request this boundary aborted on purpose (the URL is one it blocked).
// Anything else, 404s from the fake API and React warnings included, fails the test.
const unexpectedConsole = (issues, log) => issues.filter(issue => !isHarnessNoise(issue) && !(/ERR_BLOCKED_BY_CLIENT/.test(issue.text) && log.blockedUrls.has(issue.url)))

// The app shell scrolls inside its own container, so fullPage alone would cut the picture at the window: grow the window to the content first.
const shot = async (page, name) => {
  if (!SHOTS_DIR) return
  mkdirSync(SHOTS_DIR, { recursive: true })
  const original = page.viewportSize()
  const extra = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll('*')]
    .filter(node => node.scrollHeight > node.clientHeight + 1 && ['auto', 'scroll'].includes(getComputedStyle(node).overflowY))
    .map(node => node.scrollHeight - node.clientHeight)))
  await page.setViewportSize({ width: original.width, height: original.height + extra })
  await page.waitForTimeout(200)
  await page.screenshot({ path: join(SHOTS_DIR, `${name}.png`), fullPage: true })
  await page.setViewportSize(original)
}

const noHorizontalScroll = async page => {
  const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }))
  expect(scroll, 'the page never scrolls sideways').toBeLessThanOrEqual(width)
}

/**
 * The grid of the arrival: wide, Your demo sits right under Live orders and the checklist right under the test order, with no gap
 * beyond the grid gap; on a phone the visual order is test order, Live orders, checklist, Your demo (the DOM order).
 */
const arrivalLayout = async (page, name) => {
  const { gap, boxes } = await page.evaluate(() => {
    const grid = document.querySelector('.odc-arrival-grid')
    const box = slot => {
      const rect = grid.querySelector(`[data-slot="${slot}"]`).getBoundingClientRect()
      return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right }
    }
    return {
      gap: parseFloat(getComputedStyle(grid).rowGap),
      boxes: { test: box('arrival-test-order'), live: box('arrival-live-orders'), demo: box('arrival-demo'), checklist: box('arrival-checklist'), grid: grid.getBoundingClientRect().toJSON() }
    }
  })
  const { test: testOrder, live, demo, checklist, grid } = boxes
  if (name === 'desktop') {
    expect(Math.abs(demo.top - (live.bottom + gap)), 'Your demo sits right under Live orders').toBeLessThanOrEqual(2)
    expect(Math.abs(checklist.top - (testOrder.bottom + gap)), 'the checklist sits right under the test order').toBeLessThanOrEqual(2)
    expect(demo.left, 'Your demo shares the column of Live orders').toBeGreaterThan(testOrder.right - 1)
    expect(checklist.right, 'the checklist stays in its column').toBeLessThanOrEqual(testOrder.right + 1)
    expect(demo.right).toBeLessThanOrEqual(grid.right + 1)
  } else {
    expect([testOrder, live, checklist, demo].map(item => item.top), 'one column: test order, Live orders, checklist, Your demo').toEqual([testOrder, live, checklist, demo].map(item => item.top).sort((a, b) => a - b))
    expect(Math.max(...[testOrder, live, checklist, demo].map(item => item.right))).toBeLessThanOrEqual(grid.right + 1)
  }
}

/** Opens `path` on a fresh fake project and returns the handles of the run. */
// `onboarding`: extra keys for the `onboarding` block of config.json (e.g. `website_preview_hosts`).
// `spyApplied`: the dev fixture keeps markApplied in memory; it is served with one extra POST to the fake root so the test can see when it is called.
const open = async (context, page, path, { stores = [], onboarding, spyApplied = false, ...apiOptions } = {}) => {
  const api = createFakeApi({ stores, ...apiOptions })
  const log = await installBoundary(context, api)
  // src/config.js pins `onboarding` to config.json (window.__CONFIG__ cannot set it), so the file itself is served with the extra keys.
  if (onboarding) {
    await page.route(/\/src\/config\.json(\?.*)?$/, async route => {
      const response = await route.fetch()
      const extra = JSON.stringify(onboarding).slice(1, -1)
      await route.fulfill({ response, body: (await response.text()).replaceAll('"convex_site_url"', `${extra},"convex_site_url"`) })
    })
  }
  if (spyApplied) {
    await page.route(/\/onboardingSessionFixtures\.js(\?.*)?$/, async route => {
      const response = await route.fetch()
      const source = await response.text()
      const hook = /markApplied:\s*async\s*\(\{\s*sessionId,\s*businessId,\s*businessIds\s*\}\)\s*=>\s*\{/
      if (!hook.test(source)) throw new Error('markApplied of the onboarding fixtures changed: update the spy')
      await route.fulfill({ response, body: source.replace(hook, match => `${match} await fetch('${ROOT}/applied-spy', { method: 'POST', body: JSON.stringify({ sessionId, businessId, businessIds }) });`) })
    })
    await page.route(`**${ROOT}/applied-spy`, async route => {
      api.applied.push({ ...route.request().postDataJSON(), businessPosts: api.writes.filter(w => w.method === 'POST' && w.path === '/business').length, enabledStores: api.db.stores.filter(store => store.enabled === true).length })
      await route.fulfill({ json: { ok: true } })
    })
  }
  await installSession(context)
  const issues = collectConsole(page)
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  return { api, log, issues }
}

// `allowConsole`: console lines a test provokes on purpose (Chromium logs every 4xx/5xx the fake API answers), by text and URL.
// Without `storePreview` the fake answers 404 to store_preview, as an api-core without the endpoint does: the publisher says so once, and Chromium logs the 404.
const NO_STORE_PREVIEW = [{ text: /store_preview not available, publishing without it/, url: /storeOnboardingApi/ }, { text: /status of 404/, url: /\/store_preview(\?.*)?$/ }]
const finish = ({ api, log, issues }, { allowUnknown = [], allowConsole = [] } = {}) => {
  expect(api.unknown.filter(entry => !allowUnknown.includes(entry)), 'every API call has an explicit fixture').toEqual([])
  expect(log.blockedWrites, 'no write left the boundary').toEqual([])
  expect(unexpectedConsole(issues, log).filter(issue => ![...NO_STORE_PREVIEW, ...allowConsole].some(allowed => allowed.text.test(issue.text) && allowed.url.test(issue.url))), 'no console error or warning').toEqual([])
  console.log(JSON.stringify({ blockedExternalGets: [...new Set(log.blockedExternal)], blockedSockets: [...new Set(log.blockedSockets)], consoleLines: issues.length }))
}

const existingStore = { id: 5, name: 'Existing Burgers', slug: 'existing-burgers', enabled: true, external_id: 'crm-store-1' }
// A store the website onboarding created without a menu (contract v1.1): the late menu is added to it.
const lateStore = { id: 5, name: 'Sample Kitchen Example', slug: 'sample-kitchen-example', enabled: true, external_id: 'onboarding-a:fixture-pending' }
// the same store when its owner already built a menu by hand (a category and a product of their own, not the import's).
const ownerMenu = {
  stores: [lateStore],
  categories: [{ id: 6001, business_id: 5, name: 'House specials', slug: 'house-specials_owner001', enabled: true }],
  products: [{ id: 6101, business_id: 5, category_id: 6001, name: 'Owner burger', slug: 'owner-burger_owner001', price: 9, enabled: true }]
}
const menuWrites = api => api.writes.filter(write => /\/categories(\/\d+\/products)?$/.test(write.path))

for (const [name, viewport, extra] of [
  ['desktop', { width: 1440, height: 900 }, {}],
  ['mobile', { width: 390, height: 844 }, { isMobile: true, hasTouch: true }]
]) {
  // The two named evidence pictures are the desktop ones; the phone gets its own file name.
  const suffix = name === 'desktop' ? '' : `-${name}`
  test.describe(`${name} onboarding arrival`, () => {
    test.use({ viewport, ...extra })

    test(`${name}: imported menu publishes the store, takes a test order through its whole flow and shows it in /orders`, async ({ context, page }) => {
      const run = await open(context, page, '/home?onboarding_fixture=imported')
      const { api } = run
      const arrival = page.locator('[data-slot="home-onboarding-arrival"]')

      await expect(arrival).toBeVisible()
      await expect(arrival.getByRole('heading', { level: 2, name: 'Sample Kitchen Example is ready to try' })).toBeVisible()
      await expect(arrival.getByText('Trial · your store is live')).toBeVisible()
      await expect(arrival.getByText('Demo · not public')).toHaveCount(0)
      // The store and its menu came from the session through the real publisher.
      const store = api.db.stores[0]
      expect(store.external_id).toBe('onboarding-a:fixture-session')
      expect(store.enabled).toBe(true)
      expect(api.db.categories.map(c => c.name).sort()).toEqual(['Drinks', 'Noodle soups', 'Starters'])
      expect(api.db.products.map(p => p.name)).toHaveLength(9)
      // A sold-out product is created switched off, not dropped.
      expect(api.db.products.find(p => p.name === 'Retired soda')?.enabled).toBe(false)
      expect(api.db.zones, 'delivery asked for a zone').toHaveLength(1)
      expect(api.db.themes[0].values).toContain('#C2410C')

      const checklist = arrival.locator('[data-slot="arrival-checklist"]')
      await expect(checklist.getByText('Set delivery zones and fees')).toBeVisible()
      await expect(checklist.getByText('Connect Square')).toBeVisible()
      await expect(checklist.getByText('Menu imported')).toBeVisible()
      await expect(checklist.locator('li[data-step="test_order"]')).not.toHaveAttribute('data-done', /.*/)
      const demo = arrival.locator('[data-slot="arrival-demo"]')
      // the link is the Builder "One store" site, no longer the v26 /store/<slug> page.
      await expect.poll(() => api.db.builder.length).toBe(1)
      const site = api.db.builder[0]
      const siteUrl = `https://${site.code}-market.sites.example.test`
      await expect(demo.locator('.odc-arrival-url')).toHaveText(siteUrl)
      await expect(demo.getByRole('link', { name: 'Open Website' })).toHaveAttribute('href', siteUrl)
      expect(api.builderWrites.filter(w => w.method === 'POST' && w.path === BUILDER), 'one Builder site created').toEqual([{ method: 'POST', path: BUILDER, body: { product_type: 'marketplace_website', name: store.name } }])
      expect(api.builderWrites.filter(w => w.method === 'PUT' && w.path === `${BUILDER}/${site.id}`).map(w => w.body)).toEqual([expect.objectContaining({ business_id: store.id, settings: expect.objectContaining({ name: store.name }) })])
      expect(api.builderWrites.filter(w => w.path === `${BUILDER}/${site.id}/status`).map(w => w.body)).toEqual([{ product_status: 'active' }])
      expect(site).toMatchObject({ business_id: store.id, product_status: 'active' })
      // the store is published with cash taking pickup too.
      expect(api.db.payments.find(p => p.paymethod_id === 11).allowed_order_types).toBe(JSON.stringify([1, 2]))
      const test = arrival.locator('[data-slot="arrival-test-order"]')
      await expect(test.getByRole('heading', { name: 'Try a demo order' })).toBeVisible()
      await expect(test.getByText('A quick demo of how an order works. This is not your website:')).toBeVisible()
      await noHorizontalScroll(page)
      await arrivalLayout(page, name)
      await shot(page, `imported-${name}-1-ready`)
      await shot(page, `arrival-ready${suffix}`)

      // Place a test order with two products.
      await arrival.getByRole('button', { name: 'Add Spring rolls' }).click()
      await arrival.getByRole('button', { name: 'Add Pho bo' }).click()
      await expect(arrival.getByRole('button', { name: /2 items/ })).toBeEnabled()
      await arrival.getByRole('button', { name: /2 items/ }).click()
      const live = arrival.locator('[data-slot="arrival-live-orders"]')
      const order = live.locator('li[data-order-id]').first()
      await expect(order).toBeVisible()
      const orderId = api.db.orders[0].id
      expect(api.db.orders[0]).toMatchObject({ is_test: true, status: 0, business_id: store.id })
      expect(api.writes.find(w => w.path === '/orders/test').body).toEqual({ business_id: store.id, products: [{ id: api.db.products.find(p => p.name === 'Spring rolls').id, quantity: 1 }, { id: api.db.products.find(p => p.name === 'Pho bo').id, quantity: 1 }] })
      await expect(order.locator('.odc-test-tag')).toHaveText('Test')
      await expect(order).toContainText(`#${orderId}`)
      await expect(order).toContainText('Spring rolls, Pho bo')
      await expect(arrival.getByText(`Demo order #${orderId} placed.`)).toBeVisible()
      await expect(checklist.locator('li[data-step="test_order"]')).toHaveAttribute('data-done', '')
      await shot(page, `imported-${name}-2-test-order-placed`)

      // Accept -> ready -> complete, as staff would.
      await order.getByRole('button', { name: 'Accept order' }).click()
      await order.getByRole('button', { name: 'Mark as ready for pickup' }).click()
      await order.getByRole('button', { name: 'Complete pickup' }).click()
      await expect(order.getByRole('button')).toHaveCount(0)
      expect(api.writes.filter(w => w.path === `/orders/${orderId}`).map(w => w.body.status)).toEqual([7, 4, 15])
      expect(api.db.orders[0].status).toBe(15)
      await shot(page, `imported-${name}-3-order-completed`)

      // A second order stays pending so the default tab of /orders has a row.
      await arrival.getByRole('button', { name: 'Add Summer rolls' }).click()
      await arrival.getByRole('button', { name: /1 item/ }).click()
      await expect(live.locator('li[data-order-id]')).toHaveCount(2)
      const pendingId = api.db.orders[1].id

      // /orders: reached through the card's link (client-side), the Test tag is on the row.
      await arrival.getByRole('link', { name: 'Open Live orders' }).click()
      await expect(page).toHaveURL(/\/orders/)
      const row = page.locator(`[data-row-id="${pendingId}"]`)
      await expect(row).toBeVisible()
      await expect(row.locator('.odc-test-tag')).toHaveText('Test')
      await shot(page, `imported-${name}-4-orders-pending`)
      await page.getByRole('tab', { name: /completed/i }).click()
      const doneRow = page.locator(`[data-row-id="${orderId}"]`)
      await expect(doneRow).toBeVisible()
      await expect(doneRow.locator('.odc-test-tag')).toHaveText('Test')
      await shot(page, `imported-${name}-5-orders-completed`)
      await noHorizontalScroll(page)

      finish(run)
    })

    test(`${name}: a reload does not create a second Builder site`, async ({ context, page }) => {
      const run = await open(context, page, '/home?onboarding_fixture=imported')
      const { api } = run
      const demo = page.locator('[data-slot="home-onboarding-arrival"] [data-slot="arrival-demo"]')

      await expect(demo.locator('.odc-arrival-url')).toHaveText(/^https:\/\/onestore\d+-market\.sites\.example\.test$/)
      const url = await demo.locator('.odc-arrival-url').textContent()
      const writesBefore = api.builderWrites.length
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(demo.locator('.odc-arrival-url')).toHaveText(url)
      expect(api.db.builder, 'still one site').toHaveLength(1)
      expect(api.builderWrites, 'the reload wrote nothing to the Builder').toHaveLength(writesBefore)
      expect(api.builderWrites.filter(w => w.method === 'POST' && w.path === BUILDER)).toHaveLength(1)

      finish(run)
    })

    test(`${name}: a store published before the fix gets cash pickup allowed and the test order is retried once`, async ({ context, page }) => {
      const run = await open(context, page, '/home?onboarding_fixture=imported')
      const { api } = run
      const arrival = page.locator('[data-slot="home-onboarding-arrival"]')
      const test = arrival.locator('[data-slot="arrival-test-order"]')

      await expect(test.getByRole('button', { name: 'Add Spring rolls' })).toBeVisible()
      // The old publish: cash allowed for delivery only.
      const cash = api.db.payments.find(p => p.paymethod_id === 11)
      cash.allowed_order_types = JSON.stringify([1])
      const before = api.writes.length
      await test.getByRole('button', { name: 'Add Spring rolls' }).click()
      await test.getByRole('button', { name: /1 item/ }).click()

      const order = arrival.locator('[data-slot="arrival-live-orders"] li[data-order-id]').first()
      await expect(order).toBeVisible()
      await expect(order).toContainText('Spring rolls')
      const sent = api.writes.slice(before)
      expect(sent.map(w => `${w.method} ${w.path}`), 'refused, repaired, retried').toEqual(['POST /orders/test', `PUT /business/${api.db.stores[0].id}/paymethods/${cash.id}`, 'POST /orders/test'])
      expect(sent[1].body).toEqual({ allowed_order_types: '[1,2]' })
      expect(api.db.orders).toHaveLength(1)
      await expect(test.getByRole('alert')).toHaveCount(0)

      finish(run, { allowConsole: [{ text: /status of 400/, url: /\/orders\/test$/ }] })
    })

    test(`${name}: a failed test order shows the API message and its error code, and keeps the cart`, async ({ context, page }) => {
      const run = await open(context, page, '/home?onboarding_fixture=imported')
      const { api } = run
      const arrival = page.locator('[data-slot="home-onboarding-arrival"]')
      const test = arrival.locator('[data-slot="arrival-test-order"]')

      await expect(test.getByRole('button', { name: 'Add Spring rolls' })).toBeVisible()
      api.orderFailure = { status: 500, json: { error: true, result: ['The order could not be created.'] } }
      await test.getByRole('button', { name: 'Add Spring rolls' }).click()
      await test.getByRole('button', { name: /1 item/ }).click()

      const notice = test.getByRole('alert')
      await expect(notice).toContainText('The order could not be created.')
      await expect(notice).toContainText('Error code: HTTP 500')
      await expect(test.getByRole('button', { name: /1 item/ }), 'the cart is kept').toBeEnabled()
      expect(api.db.orders).toEqual([])
      await noHorizontalScroll(page)
      await shot(page, `test-order-error${suffix}`)

      finish(run, { allowConsole: [{ text: /status of 500/, url: /\/orders\/test$/ }] })
    })

    test(`${name}: pending menu explains the wait, locks test orders and marks the checklist`, async ({ context, page }) => {
      const run = await open(context, page, '/home?onboarding_fixture=pending')
      const arrival = page.locator('[data-slot="home-onboarding-arrival"]')

      await expect(arrival.getByRole('heading', { level: 2, name: 'Sample Kitchen Example is ready to try' })).toBeVisible()
      const notice = arrival.locator('[data-slot="arrival-menu-pending"]')
      await expect(notice).toContainText('Our agent is waiting for your menu.')
      await expect(notice).toContainText('owner@example.invalid')
      const test = arrival.locator('[data-slot="arrival-test-order"]')
      await expect(test.getByText('Demo orders unlock as soon as your menu is imported.')).toBeVisible()
      await expect(test.getByRole('button', { name: /Cart is empty/ })).toBeDisabled()
      await expect(test.getByRole('button', { name: /^Add / })).toHaveCount(0)
      const checklist = arrival.locator('[data-slot="arrival-checklist"]')
      // the menu row and the locked test order row both say why they wait
      await expect(checklist.locator('li[data-step="menu"]').getByText('Waiting for menu')).toBeVisible()
      await expect(checklist.locator('li[data-step="test_order"]').getByText('Waiting for menu')).toBeVisible()
      await expect(checklist.getByText('Menu import in progress (our agent)')).toBeVisible()
      await expect(checklist.locator('li[data-step="zones"]'), 'pickup only: no delivery zones row').toHaveCount(0)
      await expect(checklist.locator('li[data-step="pos"]'), 'no POS answered: no POS row').toHaveCount(0)
      // The store is live without a menu and no zone was made.
      expect(run.api.db.stores[0].enabled).toBe(true)
      expect(run.api.db.products).toEqual([])
      expect(run.api.db.zones).toEqual([])
      expect(run.api.writes.some(w => w.path === '/orders/test')).toBe(false)
      await noHorizontalScroll(page)
      await shot(page, `pending-${name}`)

      finish(run)
    })

    test(`${name}: a late menu is added to the existing store, disabled products stay disabled, and the notice counts the flagged ones`, async ({ context, page }) => {
      const run = await open(context, page, '/home?onboarding_fixture=pending', { stores: [lateStore] })
      const { api } = run
      const arrival = page.locator('[data-slot="home-onboarding-arrival"]')

      // Before: the menu is pending, the store has no products.
      await expect(arrival.locator('[data-slot="arrival-menu-pending"]')).toContainText('Our agent is waiting for your menu.')
      expect(api.db.products).toEqual([])
      await shot(page, `late-${name}-1-pending`)

      // The menu arrives: the same store, the late session. Hold the writes after five to see the screen in the middle of the apply.
      let release
      api.gate = { after: 5, seen: 0, promise: new Promise(resolve => { release = resolve }) }
      await page.goto('/home?onboarding_fixture=late', { waitUntil: 'domcontentloaded' })
      await expect(arrival.getByRole('heading', { level: 2, name: 'Sample Kitchen Example is ready to try' })).toBeVisible()
      const applying = arrival.locator('[data-slot="arrival-menu-applying"]')
      await expect(applying).toHaveText('Adding your menu… 5 of 12')
      await expect(applying).toHaveAttribute('aria-live', 'polite')
      await expect(arrival.locator('[data-slot="arrival-menu-pending"]')).toHaveCount(0)
      await expect(arrival.locator('[data-slot="arrival-test-order"]').getByText('Demo orders unlock as soon as your menu is imported.')).toBeVisible()
      await noHorizontalScroll(page)
      await shot(page, `late-${name}-2-applying`)

      release()
      const ready = arrival.locator('[data-slot="arrival-menu-ready"]')
      await expect(ready).toContainText('Your menu is ready: review 2 flagged products.')
      await expect(applying).toHaveCount(0)
      await expect(ready.getByRole('link', { name: 'Review products' })).toHaveAttribute('href', '/stores/products')

      // Only categories and products went into the existing store; the disabled ones were created disabled and nothing was switched on.
      expect(api.db.stores).toHaveLength(1)
      expect(api.db.categories.map(category => category.name).sort()).toEqual(['Drinks', 'Noodle soups', 'Starters'])
      expect(api.db.products).toHaveLength(9)
      expect(api.db.products.filter(product => product.enabled === false).map(product => product.name).sort()).toEqual(['Bun bo hue', 'Retired soda'])
      expect(api.db.products.filter(product => product.enabled === true)).toHaveLength(7)
      expect(api.writes.every(write => write.method === 'POST' && /^\/business\/5\/categories(\/\d+\/products)?$/.test(write.path))).toBe(true)
      expect(menuWrites(api)).toHaveLength(12)

      const checklist = arrival.locator('[data-slot="arrival-checklist"]')
      await expect(checklist.getByText('Menu imported')).toBeVisible()
      await expect(checklist.locator('li[data-step="menu"]')).toHaveAttribute('data-done', '')
      // The test order is open, and the disabled products are not on offer.
      const test = arrival.locator('[data-slot="arrival-test-order"]')
      await expect(test.getByRole('button', { name: 'Add Spring rolls' })).toBeEnabled()
      await expect(test.getByRole('button', { name: /^Add (Bun bo hue|Retired soda)$/ })).toHaveCount(0)
      await expect(test.getByText('Demo orders unlock as soon as your menu is imported.')).toHaveCount(0)
      await noHorizontalScroll(page)
      await shot(page, `late-${name}-3-ready`)

      // Close it: it stays closed after a reload, and nothing is added a second time.
      await ready.getByRole('button', { name: 'Close' }).click()
      await expect(ready).toHaveCount(0)
      const writesBefore = api.writes.length
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(arrival.getByRole('heading', { level: 2, name: 'Sample Kitchen Example is ready to try' })).toBeVisible()
      await expect(checklist.locator('li[data-step="menu"]')).toHaveAttribute('data-done', '')
      await expect(arrival.locator('[data-slot="arrival-menu-ready"], [data-slot="arrival-menu-applying"], [data-slot="arrival-menu-error"]')).toHaveCount(0)
      expect(api.writes, 'a reload adds nothing').toHaveLength(writesBefore)
      expect(api.db.products).toHaveLength(9)
      await noHorizontalScroll(page)

      finish(run)
    })

    test(`${name}: an emailed pending menu offers to import it instead, without duplicating it`, async ({ context, page }) => {
      const run = await open(context, page, '/home?onboarding_fixture=pending')
      const arrival = page.locator('[data-slot="home-onboarding-arrival"]')

      const notice = arrival.locator('[data-slot="arrival-menu-pending"]')
      await expect(notice).toContainText('Our agent is waiting for your menu.')
      await expect(notice).toContainText('Prefer not to wait? Import it yourself. If you do, we will not add the emailed menu, so nothing is duplicated.')
      await expect(notice.getByRole('link', { name: 'Import your menu' })).toHaveAttribute('href', '/connect/importers')
      await noHorizontalScroll(page)
      await shot(page, `import-instead-${name}`)

      finish(run)
    })

    test(`${name}: a menu the owner imported meanwhile hides the pending notice, completes the row and unlocks the test order`, async ({ context, page }) => {
      const run = await open(context, page, '/home?onboarding_fixture=pending', ownerMenu)
      const { api } = run
      const arrival = page.locator('[data-slot="home-onboarding-arrival"]')

      const test = arrival.locator('[data-slot="arrival-test-order"]')
      await expect(test.getByRole('button', { name: 'Add Owner burger' })).toBeEnabled()
      await expect(arrival.locator('[data-slot="arrival-menu-pending"]')).toHaveCount(0)
      await expect(test.getByText('Demo orders unlock as soon as your menu is imported.')).toHaveCount(0)
      const checklist = arrival.locator('[data-slot="arrival-checklist"]')
      await expect(checklist.locator('li[data-step="menu"]')).toHaveAttribute('data-done', '')
      await expect(checklist.getByText('Waiting for menu')).toHaveCount(0)
      expect(menuWrites(api), 'the pending menu is not applied over the owner menu').toEqual([])
      await noHorizontalScroll(page)
      await shot(page, `own-menu-${name}`)

      finish(run)
    })

    test(`${name}: a late menu is skipped when the store already has a menu, and Convex is still told`, async ({ context, page }) => {
      const run = await open(context, page, '/home?onboarding_fixture=late', ownerMenu)
      const { api } = run
      const arrival = page.locator('[data-slot="home-onboarding-arrival"]')

      const skipped = arrival.locator('[data-slot="arrival-menu-skipped"]')
      await expect(skipped).toContainText('Your emailed menu arrived, but your store already had a menu.')
      await expect(skipped).toContainText('nothing is duplicated')
      await expect(skipped).toHaveAttribute('data-tone', 'info')
      await expect(arrival.locator('[data-slot="arrival-menu-ready"], [data-slot="arrival-menu-applying"], [data-slot="arrival-menu-error"]')).toHaveCount(0)
      // Convex was told (the fixture source records it in sessionStorage), and nothing of the import reached the store.
      await expect.poll(() => page.evaluate(() => sessionStorage.getItem('ordering:onboarding-fixture-late-applied'))).toContain('fixture-import-1')
      expect(menuWrites(api)).toEqual([])
      expect(api.db.categories.map(category => category.name)).toEqual(['House specials'])
      expect(api.db.products.map(product => product.name)).toEqual(['Owner burger'])
      await expect(arrival.locator('[data-slot="arrival-checklist"] li[data-step="menu"]')).toHaveAttribute('data-done', '')
      await expect(arrival.locator('[data-slot="arrival-test-order"]').getByRole('button', { name: 'Add Owner burger' })).toBeEnabled()
      await noHorizontalScroll(page)
      await shot(page, `late-skipped-${name}`)

      finish(run)
    })

    test(`${name}: a late menu brings the dismissed arrival back`, async ({ context, page }) => {
      const run = await open(context, page, '/home?onboarding_fixture=pending', { stores: [lateStore] })
      const { api } = run
      const arrival = page.locator('[data-slot="home-onboarding-arrival"]')

      await arrival.getByRole('button', { name: 'Show full Home' }).click()
      await expect(page.locator('[data-slot^="home-onboarding"]')).toHaveCount(0)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

      await page.goto('/home?onboarding_fixture=late', { waitUntil: 'domcontentloaded' })
      await expect(arrival.locator('[data-slot="arrival-menu-ready"]')).toContainText('Your menu is ready: review 2 flagged products.')
      expect(api.db.products).toHaveLength(9)
      expect(api.db.products.filter(product => product.enabled === false)).toHaveLength(2)
      // The dismissal is gone: the arrival stays after a reload.
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(arrival.getByRole('heading', { level: 2, name: 'Sample Kitchen Example is ready to try' })).toBeVisible()
      expect(api.db.products).toHaveLength(9)
      await noHorizontalScroll(page)

      finish(run)
    })

    test(`${name}: «Show full Home» returns the normal Home and keeps it after a reload`, async ({ context, page }) => {
      const run = await open(context, page, '/home?onboarding_fixture=imported')
      const arrival = page.locator('[data-slot="home-onboarding-arrival"]')

      await expect(arrival).toBeVisible()
      await arrival.getByRole('button', { name: 'Show full Home' }).click()
      await expect(arrival).toHaveCount(0)
      await expect(page.locator('[data-slot^="home-onboarding"]')).toHaveCount(0)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await page.waitForTimeout(2000)
      await expect(page.locator('[data-slot^="home-onboarding"]')).toHaveCount(0)
      expect(run.api.db.stores, 'the store the demo created is still there').toHaveLength(1)
      await noHorizontalScroll(page)

      finish(run)
    })

    test(`${name}: an incomplete session opens the walkthrough prefilled`, async ({ context, page }) => {
      const run = await open(context, page, '/home?onboarding_fixture=invalid')

      await expect(page).toHaveURL(/\/onboarding\/store/)
      // First step (the session has no phone), with the name and email of the session already in.
      await expect(page.getByLabel('Store name')).toHaveValue('Sample Kitchen Example')
      await expect(page.getByLabel('Email')).toHaveValue('owner@example.invalid')
      await expect(page.locator('.project strong')).toHaveText('Sample Kitchen Example')
      await expect(page.locator('[data-slot="home-onboarding-arrival"]')).toHaveCount(0)
      // The walkthrough takes over before anything is created.
      expect(run.api.db.stores).toEqual([])
      expect(run.api.writes).toEqual([])
      await noHorizontalScroll(page)
      await shot(page, `invalid-${name}`)

      finish(run)
    })

    test(`${name}: a project with a store of its own sees the normal Home and never the arrival`, async ({ context, page }) => {
      const run = await open(context, page, '/home?onboarding_fixture=imported', { stores: [existingStore] })

      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // The hook is on (the fixture is selected) and asked for the stores, so "no skeleton" is a real answer and not an off switch.
      await expect.poll(() => run.log.apiReads.some(read => read.includes('/business?') && read.includes('page_size=4'))).toBe(true)
      await page.waitForTimeout(3000)
      expect(await page.evaluate(() => window.__arrivalSeen), 'the arrival, its skeleton or its error never painted').toBe(false)
      await expect(page.locator('[data-slot^="home-onboarding"]')).toHaveCount(0)
      expect(run.api.writes, 'nothing was created for a project that already has a store').toEqual([])
      expect(run.api.db.stores).toHaveLength(1)
      await noHorizontalScroll(page)
      await shot(page, `existing-store-${name}`)

      finish(run)
    })
  })
}

// «Your website» block above the demo order. The store website is answered here (page.route over the boundary, which
// would abort it), so nothing leaves the machine and every request to the host is counted.
const LONG_HOST = 'sample-storefront-preview-extra-long-subdomain.sites.example.test'
const LONG_NAME = 'Maison de la Cuisine Traditionnelle Vietnamienne et Spécialités Régionales du Grand Nord de la Vallée Dorée, Sucursal Centro Histórico y Terraza del Mercado Municipal'
const SITE_HOST_PATTERN = /^https:\/\/[^/]*\.sites\.example\.test\//
const STORE_HTML = '<!doctype html><html lang="en"><title>Sample Kitchen Example</title><body style="margin:0;font-family:sans-serif;background:#fff7ed"><main><h1 style="margin:0;padding:64px;color:#c2410c;font-size:64px">Sample Kitchen Example</h1><p style="padding:0 64px;font-size:32px">Order online</p></main></body></html>'
const WEBSITE = '[data-slot="arrival-website"]'
const STORE_PREVIEW = '[data-slot="arrival-store-site"]'
const PREVIEW_MEDIA_ORIGIN = 'https://onboarding-media.example.invalid'
const COVER = `${PREVIEW_MEDIA_ORIGIN}/cover.webp`
const PRODUCT_PHOTO = `${PREVIEW_MEDIA_ORIGIN}/noodles.webp`
const PREVIEW_MEDIA_DIR = process.env.ONBOARDING_ARRIVAL_PREVIEW_MEDIA_DIR
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aEOkAAAAASUVORK5CYII=', 'base64')

async function servePreviewMedia (page) {
  for (const url of [COVER, PRODUCT_PHOTO]) {
    const response = PREVIEW_MEDIA_DIR
      ? { path: join(PREVIEW_MEDIA_DIR, new URL(url).pathname.slice(1)) }
      : { contentType: 'image/png', body: PIXEL }
    await page.route(url, route => route.fulfill(response))
  }
}

/** Answers the store website and returns the URLs it was asked for; `headers` is what the host says about framing. */
const serveWebsite = async (page, headers = {}) => {
  const hits = []
  await page.route(SITE_HOST_PATTERN, route => {
    hits.push(route.request().url())
    return route.fulfill({ status: 200, contentType: 'text/html', headers, body: STORE_HTML })
  })
  return hits
}

const shotBlock = async (block, name) => {
  if (!SHOTS_DIR) return
  mkdirSync(SHOTS_DIR, { recursive: true })
  await block.screenshot({ path: join(SHOTS_DIR, `${name}.png`) })
}

/** What every state of the block shares: before the demo order, nothing sideways, the frame and the domain inside the block, axe clean. */
const checkWebsiteBlock = async (page, host) => {
  const block = page.locator(WEBSITE)
  await expect(block).toBeVisible()
  const { before, scroll, client, boxes } = await page.evaluate(() => {
    const box = selector => document.querySelector(selector).getBoundingClientRect().toJSON()
    return {
      before: Boolean(document.querySelector('[data-slot="arrival-website"]').compareDocumentPosition(document.querySelector('[data-slot="arrival-test-order"]')) & Node.DOCUMENT_POSITION_FOLLOWING),
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
      boxes: { block: box('[data-slot="arrival-website"]'), browser: box('.odc-arrival-browser'), url: box('.odc-arrival-browser-url'), window: { right: window.innerWidth } }
    }
  })
  expect(before, 'the website block comes before the demo order in the DOM').toBe(true)
  expect(scroll, 'no horizontal scroll').toBeLessThanOrEqual(client)
  expect(boxes.block.right, 'the block stays inside the window').toBeLessThanOrEqual(boxes.window.right + 1)
  expect(boxes.browser.right, 'the browser frame stays inside the block').toBeLessThanOrEqual(boxes.block.right + 1)
  expect(boxes.url.right, 'the domain bar stays inside the browser frame').toBeLessThanOrEqual(boxes.browser.right + 1)
  expect(boxes.url.left).toBeGreaterThanOrEqual(boxes.browser.left - 1)
  if (host) await expect(block.locator('.odc-arrival-browser-url')).toHaveText(host)
  const axe = await new AxeBuilder({ page }).include(WEBSITE).analyze()
  expect(axe.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`), 'no axe violation in the block').toEqual([])
  return block
}

for (const [name, viewport, extra] of [
  ['desktop', { width: 1440, height: 900 }, {}],
  ['mobile', { width: 390, height: 844 }, { isMobile: true, hasTouch: true }]
]) {
  test.describe(`${name} «Your website» block`, () => {
    test.use({ viewport, ...extra })

    // Desktop declares a suffix, the phone declares the exact host: both forms of `onboarding.website_preview_hosts`.
    const exactHost = 'sample-kitchen-example.sites.example.test'
    const declared = name === 'desktop' ? ['.sites.example.test'] : [exactHost]

    test(`${name}: a site on a declared host is framed as a scaled thumbnail and Open website links to it`, async ({ context, page }) => {
      const hits = await serveWebsite(page)
      const run = await open(context, page, '/home?onboarding_fixture=imported', { onboarding: { website_preview_hosts: declared }, ...(name === 'mobile' && { siteHost: exactHost }) })
      const block = page.locator(WEBSITE)
      const link = block.getByRole('link', { name: 'Open website' })
      await expect.poll(() => run.api.db.builder.length).toBe(1)
      const url = `https://${run.api.db.builder[0].temporal_domain}`
      await expect(link).toHaveAttribute('href', url)
      await expect(link).toHaveAttribute('target', '_blank')
      await expect(link).toHaveAttribute('rel', /noopener/)
      const iframe = block.locator('iframe')
      await expect(iframe).toHaveAttribute('src', url)
      await expect(block.locator(STORE_PREVIEW)).toHaveCount(0)
      // The page really rendered inside the thumbnail.
      await expect(block.frameLocator('iframe').getByRole('heading', { name: 'Sample Kitchen Example' })).toBeVisible()
      expect(hits.length, 'the host was asked for').toBeGreaterThan(0)
      expect(hits.every(hit => hit.startsWith(url)), 'only for the site itself').toBe(true)
      // Scaled: its box (after the transform) fits the frame of the browser, and it is a picture, not a place to click.
      const frame = await block.locator('.odc-arrival-browser-page').boundingBox()
      const thumb = await iframe.boundingBox()
      expect(thumb.width, 'the thumbnail is smaller than the 1280 px page').toBeLessThan(1280)
      expect(thumb.x).toBeGreaterThanOrEqual(frame.x - 1)
      expect(thumb.y).toBeGreaterThanOrEqual(frame.y - 1)
      expect(thumb.x + thumb.width).toBeLessThanOrEqual(frame.x + frame.width + 1)
      expect(thumb.y + thumb.height).toBeLessThanOrEqual(frame.y + frame.height + 1)
      await expect(iframe).toHaveCSS('pointer-events', 'none')
      await checkWebsiteBlock(page, new URL(url).hostname)
      await shotBlock(block, `website-1-framed-${name}`)
      finish(run)
    })

    test(`${name}: the website is not requested until the block is on screen`, async ({ context, page }) => {
      // A window shorter than the header of the arrival: the block starts below the fold.
      await page.setViewportSize({ width: viewport.width, height: 260 })
      const hits = await serveWebsite(page)
      const run = await open(context, page, '/home?onboarding_fixture=imported', { onboarding: { website_preview_hosts: ['.sites.example.test'] } })
      const block = page.locator(WEBSITE)
      await expect(block.getByRole('link', { name: 'Open website' })).toBeVisible()
      expect(await block.evaluate(node => node.getBoundingClientRect().top > window.innerHeight), 'the block starts below the fold').toBe(true)
      await page.waitForTimeout(1500)
      expect(hits, 'nothing asked for the host while the block is off screen').toEqual([])
      await expect(block.locator('iframe')).toHaveCount(0)
      await block.scrollIntoViewIfNeeded()
      await expect.poll(() => hits.length, 'scrolling to the block asks for the host').toBeGreaterThan(0)
      await expect(block.locator('iframe')).toHaveAttribute('src', /^https:\/\/.+\.sites\.example\.test$/)
      finish(run)
    })

    test(`${name}: the storefront fallback shows its cover and category photos, with the products in the demo card`, async ({ context, page }) => {
      const hits = await serveWebsite(page, { 'X-Frame-Options': 'SAMEORIGIN' })
      await servePreviewMedia(page)
      const store = { ...lateStore, external_id: 'onboarding-a:fixture-session', logo: null, header: COVER, address: '123 Example Street, Sample City' }
      const run = await open(context, page, '/home?onboarding_fixture=imported', {
        stores: [store],
        siteHost: LONG_HOST,
        categories: [
          { id: 11, business_id: store.id, name: 'Noodle soups', enabled: true },
          { id: 12, business_id: store.id, name: 'Drinks', enabled: true }
        ],
        products: [
          { id: 21, category_id: 11, name: 'Pho bo', price: 14.5, images: PRODUCT_PHOTO, enabled: true },
          { id: 22, category_id: 11, name: 'Pho ga', price: 13.5, enabled: true },
          { id: 23, category_id: 12, name: 'Iced tea', price: 3.5, enabled: true }
        ]
      })
      const block = page.locator(WEBSITE)
      const link = block.getByRole('link', { name: 'Open website' })
      await expect(link).toHaveAttribute('href', `https://${LONG_HOST}`)
      await expect(link).toHaveAttribute('target', '_blank')
      await block.scrollIntoViewIfNeeded()
      const preview = block.locator(STORE_PREVIEW)
      const demo = page.locator('[data-slot="arrival-test-order"]')
      await expect(preview.locator('.odc-arrival-browser-name')).toHaveText('Sample Kitchen Example')
      await expect(preview.getByText(store.address)).toBeVisible()
      await expect(preview.locator('[data-logo], .odc-arrival-logo, button, a, [tabindex]')).toHaveCount(0)
      await expect(preview.getByText('Noodle soups')).toBeVisible()
      await expect(preview.getByText('Drinks')).toBeVisible()
      await expect(preview.getByText('Pho bo')).toHaveCount(0)
      await expect(demo.getByRole('button', { name: 'Add Pho bo' })).toBeEnabled()
      for (const [selector, url] of [['[data-cover] img', COVER], ['[data-category-id="11"] img', PRODUCT_PHOTO]]) {
        const image = preview.locator(selector)
        await expect(image).toHaveAttribute('src', url)
        await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true)
      }
      const fontStatus = await preview.evaluate(async node => {
        await document.fonts.ready
        return {
          loaded: [...document.fonts].filter(font => font.family.startsWith('OD Preview') && font.status === 'loaded').map(font => font.family).sort(),
          clipped: node.scrollWidth - node.clientWidth
        }
      })
      expect(fontStatus).toEqual({ loaded: ['OD Preview Archivo', 'OD Preview Montserrat'], clipped: 0 })
      await expect(block.locator('.odc-arrival-browser-url')).toHaveText(LONG_HOST)
      await expect(block.locator('iframe')).toHaveCount(0)
      expect(hits, 'the host is never asked for').toEqual([])
      expect(run.log.blockedExternal.filter(label => label.includes('sites.example.test')), 'nor was it tried through the boundary').toEqual([])
      await checkWebsiteBlock(page, LONG_HOST)
      await shot(page, `arrival-b-${name}`)
      finish(run)
    })

    // the arrival may be gone (dismissed, or 30 days), so Settings keeps the control of who can see the store.
    const settingsStore = { id: 5, name: 'Sample Kitchen Example', slug: 'sample-kitchen-example', enabled: true, external_id: 'onboarding-a:fixture-session' }
    const settingsSite = { id: 301, code: 'onestore301', name: 'Sample Kitchen Example', product_type: 'marketplace_website', product_status: 'active', business_id: 5, temporal_domain: 'onestore301-market.sites.example.test', domain: null, settings: {} }
    test(`${name}: Home and Settings stop a private preview at an HTTP address`, async ({ context, page }) => {
      const site = { ...settingsSite, temporal_domain: 'http://private-shop.example.invalid' }
      const run = await open(context, page, '/home', { stores: [settingsStore], sites: [site], storePreview: { private: true } })
      const mySites = page.getByRole('region', { name: 'My sites' })
      const card = mySites.getByRole('listitem').filter({ has: page.getByRole('heading', { name: site.name }) })
      const openWebsite = card.getByRole('button', { name: 'Open website' })
      const message = 'Enable HTTPS on this website to use its private preview link.'

      await expect(openWebsite).toBeDisabled()
      await expect(openWebsite).toHaveAccessibleDescription(message)
      await expect(card.getByRole('link', { name: 'Open website' })).toHaveCount(0)
      await expect(mySites.getByRole('link', { name: 'Manage in Builder' })).toBeVisible()
      await expect(page.locator('a[href*="private-shop.example.invalid"]')).toHaveCount(0)
      await noHorizontalScroll(page)
      await shotBlock(card, `private-preview-http-home-${name}`)

      await page.goto('/settings?group=website&category=store_visibility', { waitUntil: 'domcontentloaded' })
      const visibility = page.locator('[data-slot="settings-store-visibility"]')
      await expect(visibility.getByText(message)).toBeVisible()
      await expect(visibility.getByRole('button', { name: 'Copy link' })).toHaveCount(0)
      await expect(visibility.getByRole('button', { name: 'Make public' })).toBeVisible()
      await noHorizontalScroll(page)
      await shotBlock(visibility, `private-preview-http-settings-${name}`)
      expect(run.api.previewWrites).toEqual([])
      expect(run.log.blockedExternal.filter(url => url.includes('private-shop.example.invalid'))).toEqual([])
      finish(run)
    })

    test(`${name}: Settings › Website & channels › Who can see your store makes a private store public, revokes its link and sets a password`, async ({ context, page }) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: APP_ORIGIN })
      const run = await open(context, page, '/settings?group=website&category=store_visibility', { stores: [settingsStore], sites: [settingsSite], storePreview: { private: true } })
      const { api } = run
      const content = page.locator('[data-slot="settings-store-visibility"]')

      await expect(page.getByRole('heading', { level: 2, name: 'Who can see your store' })).toBeVisible()
      await expect(content.getByText('Private preview')).toBeVisible()
      await expect(content.getByText('Only you and people with the demo link or the password can see your store and order.')).toBeVisible()
      await expect(page.locator('[data-slot="home-onboarding-arrival"]')).toHaveCount(0)
      const links = content.locator('[data-slot="store-visibility-links"]')
      await expect(links.getByText('Demo link:')).toBeVisible()
      await expect(links.getByRole('button', { name: 'Revoke and create a new one' })).toBeVisible()
      await expect(links.getByRole('button', { name: 'Add a password' })).toBeVisible()
      await noHorizontalScroll(page)
      const box = await content.getByRole('button', { name: 'Make public' }).boundingBox()
      expect(box.x + box.width, 'Make public stays inside the screen').toBeLessThanOrEqual(page.viewportSize().width)
      // the site url is read, never written: the Builder was not touched
      await expect(links.getByRole('button', { name: 'Copy link' })).toBeVisible()
      expect(api.builderWrites, 'Settings only reads the Builder').toEqual([])
      await shot(page, `settings-visibility-${name}`)

      await links.getByRole('button', { name: 'Copy link' }).click()
      await expect(content.getByText('Demo link copied')).toBeVisible()
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('https://onestore301-market.sites.example.test/?preview=fixture-token-1')

      await links.getByRole('button', { name: 'Revoke and create a new one' }).click()
      const revokeDialog = page.getByRole('alertdialog', { name: 'Create a new demo link?' })
      await revokeDialog.getByRole('button', { name: 'Create new link' }).click()
      await expect(revokeDialog).toHaveCount(0)
      expect(api.previewWrites.at(-1)).toEqual({ method: 'POST', path: '/store_preview/revoke', body: null })
      await links.getByRole('button', { name: 'Copy link' }).click()
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('https://onestore301-market.sites.example.test/?preview=fixture-token-2')

      await links.getByRole('button', { name: 'Add a password' }).click()
      const passwordDialog = page.getByRole('dialog', { name: 'Add a password' })
      await expect(passwordDialog.getByText('People who already entered keep access until you create a new demo link.')).toBeVisible()
      await passwordDialog.getByRole('textbox', { name: 'Password' }).fill('correct horse battery')
      await passwordDialog.getByRole('button', { name: 'Save' }).click()
      await expect(passwordDialog).toHaveCount(0)
      expect(api.previewWrites.at(-1)).toEqual({ method: 'PUT', path: '/store_preview', body: { password: 'correct horse battery' } })
      await expect(links.getByRole('button', { name: 'Change password' })).toBeVisible()

      await content.getByRole('button', { name: 'Make public' }).click()
      const publicDialog = page.getByRole('alertdialog', { name: 'Make your store public?' })
      await publicDialog.getByRole('button', { name: 'Make public' }).click()
      await expect(publicDialog).toHaveCount(0)
      expect(api.previewWrites.at(-1)).toEqual({ method: 'PUT', path: '/store_preview', body: { private: false } })
      await expect(content.getByText('Public', { exact: true })).toBeVisible()
      await expect(content.getByText('Anyone with the link can see your store and order.')).toBeVisible()
      await expect(content.getByRole('button')).toHaveCount(0)
      finish(run)
    })

    // the owner reads the preview password back, in Settings and in Home's own block (when the arrival does not apply).
    for (const [where, path, slot] of [
      ['Settings', '/settings?group=website&category=store_visibility', '[data-slot="settings-store-visibility"]'],
      ['Home', '/home', '[data-slot="home-store-visibility"]']
    ]) {
      const seed = where === 'Settings' ? { stores: [settingsStore], sites: [settingsSite] } : { stores: [existingStore] }

      test(`${name}: ${where} shows the preview password only after Show and copies it`, async ({ context, page }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: APP_ORIGIN })
        const run = await open(context, page, path, { ...seed, storePreview: { private: true, password: 'synthetic preview words' } })
        const content = page.locator(slot)
        const input = content.getByRole('textbox', { name: 'Preview password' })
        await expect(input).toHaveAttribute('type', 'password')
        await expect(input).toHaveValue('synthetic preview words')
        await expect(content).not.toContainText('ords')
        await shot(page, `password-hidden-${where}-${name}`)
        await content.getByRole('button', { name: 'Show Preview password' }).click()
        await expect(input).toHaveAttribute('type', 'text')
        await content.getByRole('button', { name: 'Copy password' }).click()
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('synthetic preview words')
        await noHorizontalScroll(page)
        expect((await new AxeBuilder({ page }).include(slot).analyze()).violations).toEqual([])
        await shot(page, `password-shown-${where}-${name}`)
        await content.getByRole('button', { name: 'Hide Preview password' }).click()
        await expect(input).toHaveAttribute('type', 'password')
        expect(run.api.previewWrites, 'reading the password writes nothing').toEqual([])
        finish(run)
      })

      test(`${name}: ${where} asks to change once a password that cannot be shown`, async ({ context, page }) => {
        const run = await open(context, page, path, { ...seed, storePreview: { private: true, unreadable: true } })
        const content = page.locator(slot)
        const notice = content.getByText('This password was saved before it could be shown. Change it once to be able to see it here.')
        await expect(notice).toBeVisible()
        await expect(content.getByRole('textbox', { name: 'Preview password' })).toHaveCount(0)
        await noHorizontalScroll(page)
        await shot(page, `password-unreadable-${where}-${name}`)
        await content.getByRole('button', { name: 'Change password' }).click()
        const dialog = page.getByRole('dialog', { name: 'Change password' })
        await dialog.getByRole('textbox', { name: 'Password' }).fill('synthetic new words')
        await dialog.getByRole('button', { name: 'Save' }).click()
        await expect(dialog).toHaveCount(0)
        await expect(content.getByRole('textbox', { name: 'Preview password' })).toHaveValue('synthetic new words')
        await expect(notice).toHaveCount(0)
        finish(run)
      })
    }

    test(`${name}: Settings › Who can see your store says it is not available while api-core has no store_preview`, async ({ context, page }) => {
      const run = await open(context, page, '/settings?group=website&category=store_visibility', { stores: [settingsStore], sites: [settingsSite] })
      await expect(page.getByRole('heading', { level: 2, name: 'Who can see your store' })).toBeVisible()
      await expect(page.locator('[data-slot="settings-store-visibility"]').getByText('Not available for this project')).toBeVisible()
      await expect(page.locator('[data-slot="settings-store-visibility"]').getByText('Public', { exact: true })).toHaveCount(0)
      finish(run)
    })

    // the store is created private; the header says so, shares the link with its token and offers the privacy actions.
    test(`${name}: a private store shows the private header, and Make public, Revoke and the password work from their dialogs`, async ({ context, page }) => {
      const run = await open(context, page, '/home?onboarding_fixture=imported', { storePreview: true })
      const { api } = run
      const arrival = page.locator('[data-slot="home-onboarding-arrival"]')
      const head = arrival.locator('[data-slot="arrival-head"]')
      const demoLink = head.locator('[data-slot="arrival-demo-link"]')
      const openWebsite = arrival.locator('[data-slot="arrival-demo"]').getByRole('link', { name: 'Open Website' })

      await expect(head.getByText('Trial · private preview')).toBeVisible()
      // the publisher made the store private before it went live
      expect(api.previewWrites[0]).toEqual({ method: 'PUT', path: '/store_preview', body: { private: true } })
      await expect(head.getByText('Only you and people with the demo link or the password can see your store and order. Make it public when you are ready for real customers.')).toBeVisible()
      await expect(head.getByText('Anyone with the link can see your store')).toHaveCount(0)
      for (const label of ['Share demo', 'Make public', 'Show full Home']) await expect(head.getByRole('button', { name: label })).toBeVisible()
      await expect(head.getByRole('link', { name: 'Talk to a launch specialist' })).toHaveCount(0)
      await expect(demoLink.getByText('Demo link:')).toBeVisible()
      await expect(demoLink.getByRole('button', { name: 'Revoke and create a new one' })).toBeVisible()
      await expect(demoLink.getByRole('button', { name: 'Add a password' })).toBeVisible()
      await expect.poll(() => api.db.builder.length).toBe(1)
      const siteUrl = `https://${api.db.builder[0].code}-market.sites.example.test`
      await expect(openWebsite).toHaveAttribute('href', `${siteUrl}/?preview=fixture-token-1`)
      await expect(arrival.locator('[data-slot="arrival-checklist"]').getByRole('link', { name: 'Plan launch' })).toBeVisible()
      const pill = await head.locator('[data-slot="arrival-pill-private"]').evaluate(node => ({ icon: Boolean(node.querySelector('svg.odc-icon')), background: getComputedStyle(node).backgroundColor }))
      expect(pill.icon, 'the pill carries the lock').toBe(true)
      expect(pill.background, 'the pill is filled (soft yellow), not transparent').not.toBe('rgba(0, 0, 0, 0)')
      await noHorizontalScroll(page)
      const box = await head.getByRole('button', { name: 'Make public' }).boundingBox()
      expect(box.x + box.width, 'Make public stays inside the screen').toBeLessThanOrEqual(page.viewportSize().width)
      await shot(page, `dashboard-${name}`)

      // Password: 8 to 64 characters, in a dialog with a trapped focus; whoever has it enters from the store.
      await demoLink.getByRole('button', { name: 'Add a password' }).click()
      const passwordDialog = page.getByRole('dialog', { name: 'Add a password' })
      await expect(passwordDialog).toBeVisible()
      const input = passwordDialog.getByRole('textbox', { name: 'Password' })
      await expect(input).toBeFocused()
      await expect(input).toHaveAttribute('type', 'password')
      await expect(input).toHaveAttribute('autocomplete', 'new-password')
      await expect(passwordDialog.getByText('with «I have a password»')).toBeVisible()
      for (let step = 0; step < 8; step++) {
        await page.keyboard.press('Tab')
        expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]'))), 'Tab never leaves the dialog').toBe(true)
      }
      await input.fill('short')
      await passwordDialog.getByRole('button', { name: 'Save' }).click()
      await expect(passwordDialog.getByText('Use between 8 and 64 characters.')).toBeVisible()
      expect(api.previewWrites.filter(write => write.body && 'password' in write.body), 'a short password is never sent').toEqual([])
      await input.fill('correct horse battery')
      await passwordDialog.getByRole('button', { name: 'Save' }).click()
      await expect(passwordDialog).toHaveCount(0)
      expect(api.previewWrites.at(-1)).toEqual({ method: 'PUT', path: '/store_preview', body: { password: 'correct horse battery' } })
      await expect(demoLink.getByRole('button', { name: 'Change password' })).toBeVisible()
      await demoLink.getByRole('button', { name: 'Change password' }).click()
      const changeDialog = page.getByRole('dialog', { name: 'Change password' })
      await changeDialog.getByRole('button', { name: 'Remove password' }).click()
      await expect(changeDialog).toHaveCount(0)
      expect(api.previewWrites.at(-1)).toEqual({ method: 'PUT', path: '/store_preview', body: { password: null } })
      await expect(demoLink.getByRole('button', { name: 'Add a password' })).toBeVisible()

      // Revoke: asks first, then every link in the screen carries the new token.
      await demoLink.getByRole('button', { name: 'Revoke and create a new one' }).click()
      const revokeDialog = page.getByRole('alertdialog', { name: 'Create a new demo link?' })
      await expect(revokeDialog.getByText(/will stop working/)).toBeVisible()
      await revokeDialog.getByRole('button', { name: 'Create new link' }).click()
      await expect(revokeDialog).toHaveCount(0)
      expect(api.previewWrites.at(-1)).toEqual({ method: 'POST', path: '/store_preview/revoke', body: null })
      await expect(openWebsite).toHaveAttribute('href', `${siteUrl}/?preview=fixture-token-2`)

      // Make public: Cancel changes nothing; a refusal keeps the dialog open with its message; then it goes public.
      const writes = api.previewWrites.length
      await head.getByRole('button', { name: 'Make public' }).click()
      const publicDialog = page.getByRole('alertdialog', { name: 'Make your store public?' })
      await expect(publicDialog.getByText(/Anyone will be able to see your store and place orders/)).toBeVisible()
      await publicDialog.getByRole('button', { name: 'Cancel' }).click()
      await expect(publicDialog).toHaveCount(0)
      expect(api.previewWrites).toHaveLength(writes)
      await head.getByRole('button', { name: 'Make public' }).click()
      api.previewFailure = { status: 400, json: { error: true, result: ['refused'], error_codes: ['STORE_PREVIEW_REFUSED'] } }
      await publicDialog.getByRole('button', { name: 'Make public' }).click()
      await expect(publicDialog.getByRole('alert')).toHaveText('We could not make your store public. Try again.')
      await expect(head.getByText('Trial · private preview')).toBeVisible()
      expect(api.preview.private).toBe(true)
      api.previewFailure = null
      await publicDialog.getByRole('button', { name: 'Make public' }).click()
      await expect(publicDialog).toHaveCount(0)
      expect(api.previewWrites.at(-1)).toEqual({ method: 'PUT', path: '/store_preview', body: { private: false } })
      expect(api.preview.private).toBe(false)
      await expect(head.getByText('Trial · your store is live')).toBeVisible()
      await expect(head.getByText('Trial · private preview')).toHaveCount(0)
      await expect(head.getByText('Anyone with the link can see your store and place real orders. Only the demo order below is a test.')).toBeVisible()
      await expect(head.getByRole('status').filter({ hasText: 'Your store is public. Anyone can see it and place orders.' })).toBeVisible()
      await expect(head.getByRole('button', { name: 'Make public' })).toHaveCount(0)
      await expect(demoLink).toHaveCount(0)
      await expect(head.getByRole('link', { name: 'Talk to a launch specialist' })).toBeVisible()
      await expect(openWebsite).toHaveAttribute('href', siteUrl)
      await noHorizontalScroll(page)
      finish(run, { allowConsole: [{ text: /status of 400/, url: /\/store_preview$/ }] })
    })

    test(`${name}: without a website yet the block says so, with no link and no frame`, async ({ context, page }) => {
      const hits = await serveWebsite(page)
      // A long name and the pending message both need to fit while the site is still inactive.
      const longStore = { ...lateStore, name: LONG_NAME, external_id: 'onboarding-a:fixture-session' }
      const run = await open(context, page, '/home?onboarding_fixture=imported', { stores: [longStore], onboarding: { website_preview_hosts: ['.sites.example.test'] }, siteInactive: true })
      const block = page.locator(WEBSITE)
      await expect(block.getByText('The link appears here when your website is ready.')).toBeVisible()
      // The Builder answered and the site exists but is not active: the arrival is settled, not still loading.
      await expect.poll(() => run.api.builderWrites.some(write => write.path.endsWith('/status'))).toBe(true)
      await page.waitForTimeout(1500)
      await expect(block.getByText('The link appears here when your website is ready.')).toBeVisible()
      await expect(block.locator('a')).toHaveCount(0)
      await expect(block.locator('iframe')).toHaveCount(0)
      expect(hits, 'no website, no request').toEqual([])
      await expect(block.locator('.odc-arrival-browser-name')).toHaveText(LONG_NAME)
      await expect(block.locator(STORE_PREVIEW)).toBeVisible()
      expect(await block.locator(STORE_PREVIEW).evaluate(node => node.scrollWidth - node.clientWidth), 'the long name stays within the preview').toBeLessThanOrEqual(0)
      await checkWebsiteBlock(page, '')
      await shotBlock(block, `website-3-pending-${name}`)
      finish(run)
    })
  })
}

test('baseline: plain /home of a project with a store, no onboarding source, shows the harness console lines and nothing else', async ({ context, page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const run = await open(context, page, '/home', { stores: [existingStore] })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.waitForTimeout(3000)
  await expect(page.locator('[data-slot^="home-onboarding"]')).toHaveCount(0)
  // These are the lines the other tests tolerate: they exist without the feature.
  const seen = HARNESS_NOISE.map(noise => run.issues.some(issue => noise.text.test(issue.text) && noise.url.test(issue.url)))
  console.log(JSON.stringify({ harnessNoiseSeenOnPlainHome: seen, allLines: run.issues.map(issue => `${issue.type}: ${issue.text.slice(0, 90)}`) }))
  expect(seen, 'both tolerated console lines come from the harness, not from the arrival').toEqual([true, true])
  finish(run)
})

test.describe('dark scheme', () => {
  test.use({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' })

  test('imported at 1440 with the system scheme set to dark', async ({ context, page }) => {
    const run = await open(context, page, '/home?onboarding_fixture=imported')
    const arrival = page.locator('[data-slot="home-onboarding-arrival"]')
    await expect(arrival.getByRole('heading', { level: 2, name: 'Sample Kitchen Example is ready to try' })).toBeVisible()
    await expect(arrival.locator('[data-slot="arrival-demo"] .odc-arrival-url')).toBeVisible()
    // dashboard_dark_mode is off in src/config.json and /home is not a dark route, so the page must stay light; say what really rendered.
    console.log(JSON.stringify({ htmlDataOdTheme: await page.evaluate(() => document.documentElement.getAttribute('data-od-theme')), prefersDark: await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches) }))
    await shot(page, 'imported-desktop-dark')
    finish(run)
  })
})

// F2: the arrival of a marketplace (contract v1.3): three sample stores created from one session, the ready screen with their
// card, and Convex told about them once, at the end. Own boundary as above: every POST goes to the fake API, nothing real leaves.
const businessPosts = api => api.writes.filter(write => write.method === 'POST' && write.path === '/business')
const SITE = 'https://demo.example.invalid'

for (const [name, viewport, extra] of [
  ['desktop', { width: 1440, height: 900 }, {}],
  ['mobile', { width: 390, height: 844 }, { isMobile: true, hasTouch: true }]
]) {
  test.describe(`${name} marketplace arrival`, () => {
    test.use({ viewport, ...extra })

    test(`${name}: marketplace creates three sample stores once, lists them on the ready screen and tells Convex at the end`, async ({ context, page }) => {
      const run = await open(context, page, '/home?onboarding_fixture=marketplace', { spyApplied: true })
      const { api } = run
      const arrival = page.locator('[data-slot="home-onboarding-arrival"]')
      await expect(arrival.getByRole('heading', { level: 2 })).toContainText('City Eats Market')
      const card = arrival.locator('[data-slot="arrival-marketplace-stores"]')
      await expect(card.getByRole('heading', { name: 'Your sample stores' })).toBeVisible()
      const rows = card.locator('[data-slot="arrival-marketplace-store"]')
      await expect(rows).toHaveCount(3)

      // Three stores, each a sample of a real place: no phone, the sample description, the external_id of its slot.
      const posts = businessPosts(api)
      expect(posts, 'exactly three POST /business').toHaveLength(3)
      const names = ['Sample Kitchen Example', 'Taco Sample', 'Corner Cafe Sample']
      expect(posts.map(post => post.body.name)).toEqual(names)
      for (const [index, post] of posts.entries()) {
        expect(post.body.description).toBe(`Sample store for your demo — not affiliated with ${names[index]}`)
        expect(post.body.phone ?? null, 'the real phone never reaches the store').toBeNull()
        expect(post.body.external_id).toBe(`onboarding-a:fixture-marketplace:${['0', '3', '7'][index]}`)
      }
      await expect(rows.locator('.odc-arrival-demo-name')).toHaveText(names)
      await expect(rows.nth(2)).toContainText('No menu yet')
      await expect(rows.nth(0)).not.toContainText('No menu yet')

      // «View store» goes to the marketplace website, one link per store; nothing is created in the Builder.
      expect(api.db.stores.map(store => store.slug)).toEqual(api.db.stores.map(store => expect.stringMatching(/\S/)))
      for (const store of api.db.stores) {
        await expect(card.getByRole('link', { name: `View store: ${store.name}` })).toHaveAttribute('href', `${SITE}/store/${encodeURIComponent(store.slug)}`)
      }
      await expect(card.getByRole('link', { name: /^View store/ })).toHaveCount(3)
      expect(api.builderWrites, 'no Builder site per store').toEqual([])
      // More stores come from /stores/add.
      const more = card.locator('[data-slot="arrival-marketplace-more"]')
      await expect(more).toContainText('You can create more stores from your dashboard.')
      await expect(more.getByRole('link', { name: 'Add a store' })).toHaveAttribute('href', '/stores/add')
      // The test order, and none of the restaurant's «menu not received» notice.
      await expect(arrival.locator('[data-slot="arrival-test-order"]').getByRole('heading', { name: 'Try a demo order' })).toBeVisible()
      await expect(arrival.locator('[data-slot="arrival-menu-pending"]')).toHaveCount(0)
      await expect(arrival.getByText('We have not received your menu yet.')).toHaveCount(0)
      await noHorizontalScroll(page)

      // Convex hears of the stores once, after the three are live, with their ids.
      await expect.poll(() => api.applied.length).toBe(1)
      expect(api.applied[0]).toMatchObject({ sessionId: 'fixture-marketplace', businessPosts: 3, enabledStores: 3 })
      expect(api.applied[0].businessIds).toEqual(api.db.stores.map(store => store.id))
      expect(api.applied[0].businessIds).toHaveLength(3)
      await shot(page, `marketplace-ready${name === 'desktop' ? '' : `-${name}`}`)

      // A reload resumes on the stores that exist: no new store.
      const writesBefore = api.writes.length
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(arrival.locator('[data-slot="arrival-marketplace-store"]')).toHaveCount(3)
      await expect(arrival.locator('[data-slot="arrival-marketplace-store"] .odc-arrival-demo-name')).toHaveText(names)
      expect(businessPosts(api), 'a reload creates no store').toHaveLength(3)
      expect(api.db.stores).toHaveLength(3)
      expect(api.writes.length, 'a reload writes nothing else to the API').toBe(writesBefore)
      expect(api.applied.every(call => call.businessIds.join() === api.db.stores.map(store => store.id).join())).toBe(true)
      await noHorizontalScroll(page)
      finish(run)
    })

    test(`${name}: marketplace without a website lists the stores with no «View store» link`, async ({ context, page }) => {
      const run = await open(context, page, '/home?onboarding_fixture=marketplace', { noSite: true })
      const card = page.locator('[data-slot="home-onboarding-arrival"] [data-slot="arrival-marketplace-stores"]')
      await expect(card.locator('[data-slot="arrival-marketplace-store"]')).toHaveCount(3)
      await expect(card.getByRole('link', { name: /^View store/ })).toHaveCount(0)
      await expect(card.getByRole('link', { name: 'Add a store' })).toHaveAttribute('href', '/stores/add')
      expect(businessPosts(run.api)).toHaveLength(3)
      await noHorizontalScroll(page)
      finish(run)
    })
  })
}
